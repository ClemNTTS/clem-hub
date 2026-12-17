/**
 * Détection de stack par analyse statique des manifestes.
 * Rien n'est exécuté : les fichiers sont lus comme du texte (JSON, TOML, YAML) et confrontés
 * à la table `STACK_RULES`. Une dépendance inconnue de la table n'apparaît jamais.
 */
import { parse as parseToml } from 'smol-toml';
import { parse as parseYaml } from 'yaml';
import type { StackItem, StackKind } from '../../src/lib/projects/schema';
import { LIMITS } from './config';
import { isForbiddenPath } from './github-client';
import {
  IGNORED_DIRS,
  MANIFEST_BASENAMES,
  MAX_MANIFEST_DEPTH,
  PYPROJECT_TOOL_SECTIONS,
  STACK_RULES,
  type StackRule,
} from './stack-rules';
import type { ManifestFile, TreeEntry } from './types';

type Ecosystem = 'npm' | 'python' | 'cargo' | 'go' | 'image';

const KIND_ORDER: Record<StackKind, number> = { core: 0, infra: 1, tooling: 2 };

const basename = (path: string) => path.slice(path.lastIndexOf('/') + 1);
const depthOf = (path: string) => path.split('/').length - 1;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const matchesFileRule = (path: string, rule: StackRule) =>
  rule.files?.some((re) => re.test(path) || re.test(basename(path))) ?? false;

/**
 * Parmi les fichiers de l'arbre, retient ceux qui servent à la détection :
 * `fetch: true` pour les manifestes à lire, `false` quand la présence suffit.
 */
export function selectManifests(entries: readonly TreeEntry[]): { path: string; fetch: boolean }[] {
  const candidates = entries
    .filter((entry) => {
      const segments = entry.path.split('/');
      if (segments.length - 1 > MAX_MANIFEST_DEPTH) return false;
      if (segments.slice(0, -1).some((dir) => IGNORED_DIRS.has(dir))) return false;
      return !isForbiddenPath(entry.path);
    })
    .sort((a, b) => depthOf(a.path) - depthOf(b.path) || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));

  const selected: { path: string; fetch: boolean }[] = [];
  let fetched = 0;
  for (const entry of candidates) {
    const name = basename(entry.path);
    const readable = MANIFEST_BASENAMES.some((re) => re.test(name));
    if (readable && fetched < LIMITS.maxManifests && entry.size <= LIMITS.textBytes) {
      selected.push({ path: entry.path, fetch: true });
      fetched++;
    } else if (readable || STACK_RULES.some((rule) => matchesFileRule(entry.path, rule))) {
      selected.push({ path: entry.path, fetch: false });
    }
  }
  return selected;
}

/** Nom de distribution Python normalisé (PEP 503) extrait d'une exigence PEP 508. */
function pythonName(requirement: string): string | null {
  const match = /^\s*([A-Za-z0-9][A-Za-z0-9._-]*)/.exec(requirement);
  return match?.[1] ? match[1].toLowerCase().replace(/[-_.]+/g, '-') : null;
}

/** Nom d'image Docker sans registre, sans tag ni digest, sans préfixe `library/`. */
function imageName(image: string): string | null {
  let name = image.trim().toLowerCase();
  if (name === '' || name.includes('$')) return null;
  name = name.split('@')[0] ?? name;
  const segments = name.split('/');
  const first = segments[0] ?? '';
  if (segments.length > 1 && (first.includes('.') || first.includes(':') || first === 'localhost')) segments.shift();
  name = segments.join('/').replace(/:[^/]*$/, '');
  return name.replace(/^library\//, '') || null;
}

class Findings {
  readonly found = new Map<string, { rule: StackRule; rank: number; kind: StackKind }>();

  add(rule: StackRule, dev: boolean): void {
    const kind: StackKind = dev ? 'tooling' : rule.kind;
    const key = rule.name.toLowerCase();
    const existing = this.found.get(key);
    if (!existing) {
      this.found.set(key, { rule, rank: STACK_RULES.indexOf(rule), kind });
    } else if (KIND_ORDER[kind] < KIND_ORDER[existing.kind]) {
      existing.kind = kind;
    }
  }

  dependency(ecosystem: Ecosystem, name: string, dev: boolean): void {
    for (const rule of STACK_RULES) {
      const names = rule[ecosystem];
      if (!names) continue;
      const hit =
        ecosystem === 'go' ? names.some((p) => name === p || name.startsWith(`${p}/`)) : names.includes(name);
      if (hit) this.add(rule, dev);
    }
  }

  file(path: string): void {
    for (const rule of STACK_RULES) if (matchesFileRule(path, rule)) this.add(rule, false);
  }
}

function readPackageJson(content: string, findings: Findings): void {
  const pkg: unknown = JSON.parse(content);
  if (!isRecord(pkg)) return;
  for (const [field, dev] of [
    ['dependencies', false],
    ['optionalDependencies', false],
    ['devDependencies', true],
  ] as const) {
    const deps = pkg[field];
    if (!isRecord(deps)) continue;
    for (const name of Object.keys(deps)) findings.dependency('npm', name, dev);
  }
}

function addPythonList(list: unknown, dev: boolean, findings: Findings): void {
  if (!Array.isArray(list)) return;
  for (const item of list) {
    if (typeof item !== 'string') continue;
    const name = pythonName(item);
    if (name) findings.dependency('python', name, dev);
  }
}

function addPythonTable(table: unknown, dev: boolean, findings: Findings): void {
  if (!isRecord(table)) return;
  for (const key of Object.keys(table)) {
    const name = pythonName(key);
    if (name && name !== 'python') findings.dependency('python', name, dev);
  }
}

const DEV_GROUP = /^(dev|test|tests|testing|lint|linting|docs?|typing|types|ci|qa)$/i;

function readPyproject(content: string, findings: Findings): void {
  const doc: unknown = parseToml(content);
  if (!isRecord(doc)) return;

  const project = doc.project;
  if (isRecord(project)) {
    addPythonList(project.dependencies, false, findings);
    const optional = project['optional-dependencies'];
    if (isRecord(optional)) {
      for (const [group, list] of Object.entries(optional)) addPythonList(list, DEV_GROUP.test(group), findings);
    }
  }
  const groups = doc['dependency-groups'];
  if (isRecord(groups)) for (const list of Object.values(groups)) addPythonList(list, true, findings);

  const tool = doc.tool;
  if (!isRecord(tool)) return;
  for (const [section, name] of Object.entries(PYPROJECT_TOOL_SECTIONS)) {
    if (section in tool) {
      const rule = STACK_RULES.find((r) => r.name === name);
      if (rule) findings.add(rule, false);
    }
  }
  const uv = tool.uv;
  if (isRecord(uv)) addPythonList(uv['dev-dependencies'], true, findings);
  const poetry = tool.poetry;
  if (isRecord(poetry)) {
    addPythonTable(poetry.dependencies, false, findings);
    addPythonTable(poetry['dev-dependencies'], true, findings);
    const poetryGroups = poetry.group;
    if (isRecord(poetryGroups)) {
      for (const group of Object.values(poetryGroups)) {
        if (isRecord(group)) addPythonTable(group.dependencies, true, findings);
      }
    }
  }
}

function readRequirements(content: string, dev: boolean, findings: Findings): void {
  for (const raw of content.split(/\r?\n/)) {
    const line = raw.split('#')[0]?.trim() ?? '';
    // Options pip (-r, -e, --index-url…) et URL : ignorées, jamais suivies.
    if (line === '' || line.startsWith('-') || line.includes('://')) continue;
    const name = pythonName(line);
    if (name) findings.dependency('python', name, dev);
  }
}

function readCargo(content: string, findings: Findings): void {
  const doc: unknown = parseToml(content);
  if (!isRecord(doc)) return;
  const tables: [unknown, boolean][] = [
    [doc.dependencies, false],
    [doc['dev-dependencies'], true],
    [doc['build-dependencies'], true],
    [isRecord(doc.workspace) ? doc.workspace.dependencies : undefined, false],
  ];
  for (const [table, dev] of tables) {
    if (!isRecord(table)) continue;
    for (const name of Object.keys(table)) findings.dependency('cargo', name.toLowerCase(), dev);
  }
}

function readGoMod(content: string, findings: Findings): void {
  for (const raw of content.split(/\r?\n/)) {
    // Les dépendances `// indirect` sont transitives : ignorées.
    if (/\/\/\s*indirect/.test(raw)) continue;
    const match = /^\s*(?:require\s+)?([A-Za-z0-9][\w./~-]*\.[\w./~-]+)\s+v\d/.exec(raw);
    if (match?.[1]) findings.dependency('go', match[1], false);
  }
}

function readCompose(content: string, findings: Findings): void {
  const doc: unknown = parseYaml(content, { maxAliasCount: 50 });
  if (!isRecord(doc) || !isRecord(doc.services)) return;
  for (const service of Object.values(doc.services)) {
    if (!isRecord(service) || typeof service.image !== 'string') continue;
    const name = imageName(service.image);
    if (name) findings.dependency('image', name, false);
  }
}

function readManifest(file: ManifestFile, findings: Findings): void {
  if (file.content === null) return;
  const name = basename(file.path);
  if (name === 'package.json') readPackageJson(file.content, findings);
  else if (name === 'pyproject.toml') readPyproject(file.content, findings);
  else if (/^requirements(-dev|-test)?\.txt$/.test(name)) readRequirements(file.content, name !== 'requirements.txt', findings);
  else if (name === 'Cargo.toml') readCargo(file.content, findings);
  else if (name === 'go.mod') readGoMod(file.content, findings);
  else if (/^(docker-)?compose(\.[\w-]+)?\.ya?ml$/.test(name)) readCompose(file.content, findings);
}

export interface DetectInput {
  manifests: readonly ManifestFile[];
  /** Noms déclarés explicitement (surcharge ou métadonnées) : placés en tête, en `core`. */
  explicit?: readonly string[] | undefined;
}

export function detectStack(input: DetectInput): { stack: StackItem[]; warnings: string[] } {
  const findings = new Findings();
  const warnings: string[] = [];

  for (const file of input.manifests) {
    findings.file(file.path);
    try {
      readManifest(file, findings);
    } catch {
      warnings.push(`manifeste illisible ignoré : ${file.path}`);
    }
  }

  const stack: StackItem[] = [];
  const seen = new Set<string>();
  for (const raw of input.explicit ?? []) {
    const name = raw.trim().slice(0, 40);
    const key = name.toLowerCase();
    if (name === '' || seen.has(key)) continue;
    seen.add(key);
    stack.push({ name, kind: 'core' });
  }

  const detected = [...findings.found.values()].sort(
    (a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.rank - b.rank,
  );
  for (const item of detected) {
    const key = item.rule.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    stack.push({ name: item.rule.name, kind: item.kind });
  }

  return { stack: stack.slice(0, LIMITS.maxStack), warnings };
}
