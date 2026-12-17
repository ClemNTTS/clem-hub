/**
 * Cœur de la synchronisation : fonctions pures, sans réseau ni disque.
 *
 * `planCatalog` décide quels dépôts sont publiés (et sous quel slug) à partir de la seule liste
 * des dépôts et des surcharges ; `buildCatalog` fusionne ensuite toutes les sources.
 *
 * Priorité de fusion, du plus fort au plus faible :
 *  1. confidentialité / exclusions   2. surcharges locales   3. `.portfolio/project.json`
 *  4. topics GitHub                  5. données GitHub + README   6. valeurs de repli
 */
import {
  PORTFOLIO_TOPICS,
  type Catalog,
  type Category,
  type Kind,
  type Override,
  type OverridesFile,
  type Project,
} from '../../src/lib/projects/schema';
import {
  DEFAULT_PRIORITY,
  DESCRIPTION_MAX,
  DOCUMENTED_MIN_EXCERPT,
  OWNER,
  RETIRED_HOSTS,
  SELF_REPO,
} from './config';
import { detectStack } from './detect-stack';
import { renderMarkdown, truncateText } from './readme';
import { emptyDetails, type GhRepo, type RepoDetails } from './types';

export interface PlannedRepo {
  repo: GhRepo;
  override: Override | null;
  /** Clé de la surcharge dans le fichier (nom du dépôt au moment où elle a été écrite). */
  overrideKey: string | null;
  slug: string;
}

export interface ExcludedRepo {
  name: string;
  reason: string;
}

export interface CatalogPlan {
  included: PlannedRepo[];
  excluded: ExcludedRepo[];
  warnings: string[];
}

export interface CatalogDiff {
  added: string[];
  removed: string[];
  renamed: { from: string; to: string }[];
}

export interface BuildInput {
  repos: readonly GhRepo[];
  /** Détails par identifiant de dépôt ; un dépôt sans entrée est traité comme sans contenu lisible. */
  details: ReadonlyMap<number, RepoDetails>;
  overrides: OverridesFile;
  previous: Catalog | null;
  owner?: string;
  selfRepo?: string;
  now?: Date;
}

export interface BuildResult {
  catalog: Catalog;
  excluded: ExcludedRepo[];
  warnings: string[];
  diff: CatalogDiff;
}

const lower = (value: string) => value.toLowerCase();

export function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 61)
    .replace(/-+$/g, '');
}

/** Associe chaque dépôt à sa surcharge : par `repoId` d'abord (survit aux renommages), puis par nom. */
function matchOverrides(
  repos: readonly GhRepo[],
  overrides: OverridesFile,
): Map<number, { key: string; override: Override }> {
  const matched = new Map<number, { key: string; override: Override }>();
  const claimed = new Set<string>();
  const entries = Object.entries(overrides.projects);
  const ids = new Set(repos.map((r) => r.id));

  for (const [key, override] of entries) {
    if (override.repoId !== undefined && ids.has(override.repoId) && !matched.has(override.repoId)) {
      matched.set(override.repoId, { key, override });
      claimed.add(key);
    }
  }
  for (const repo of repos) {
    if (matched.has(repo.id)) continue;
    const entry = entries.find(([key]) => !claimed.has(key) && lower(key) === lower(repo.name));
    if (entry) {
      matched.set(repo.id, { key: entry[0], override: entry[1] });
      claimed.add(entry[0]);
    }
  }
  return matched;
}

/**
 * Règles d'inclusion. Les exclusions priment sur tout le reste : aucune surcharge,
 * aucun topic, aucune métadonnée ne peut faire réapparaître un dépôt écarté ici.
 */
export function planCatalog(input: {
  repos: readonly GhRepo[];
  overrides: OverridesFile;
  owner?: string;
  selfRepo?: string;
}): CatalogPlan {
  const owner = input.owner ?? OWNER;
  const selfRepo = input.selfRepo ?? SELF_REPO;
  const { overrides } = input;
  const matched = matchOverrides(input.repos, overrides);
  const excludeList = new Set(overrides.exclude.map(lower));
  const archivedAllowed = new Set(overrides.includeArchived.map(lower));

  const kept: Omit<PlannedRepo, 'slug'>[] = [];
  const excluded: ExcludedRepo[] = [];
  const warnings: string[] = [];

  const repos = [...input.repos].sort((a, b) => a.id - b.id);
  for (const repo of repos) {
    const match = matched.get(repo.id) ?? null;
    // Un dépôt renommé reste couvert par les listes qui citent son ancien nom (clé de surcharge).
    const names = [lower(repo.name), ...(match ? [lower(match.key)] : [])];
    const listed = (list: Set<string>) => names.some((n) => list.has(n));

    let reason: string | null = null;
    if (lower(repo.owner.login) !== lower(owner)) reason = 'appartient à un autre compte';
    else if (repo.private !== false || repo.visibility !== 'public') reason = 'non public';
    else if (repo.fork) reason = 'fork';
    else if (lower(repo.name) === lower(owner)) reason = 'dépôt de profil';
    else if (lower(repo.name) === lower(selfRepo)) reason = 'dépôt du portfolio';
    else if (listed(excludeList)) reason = 'exclu par les surcharges (exclude)';
    else if (repo.topics.includes(PORTFOLIO_TOPICS.hidden)) reason = `topic ${PORTFOLIO_TOPICS.hidden}`;
    else if (match?.override.hidden === true) reason = 'masqué par les surcharges (hidden)';
    else if (repo.archived && !listed(archivedAllowed)) reason = 'archivé';
    else if (!(repo.size > 0)) reason = 'vide';

    if (reason !== null) excluded.push({ name: repo.name, reason });
    else kept.push({ repo, override: match?.override ?? null, overrideKey: match?.key ?? null });
  }

  // Slugs : ceux imposés par une surcharge sont réservés en premier, les autres s'adaptent.
  const used = new Set<string>();
  const slugs = new Map<number, string>();
  const reserve = (id: number, wanted: string, explicit: boolean) => {
    const base = wanted !== '' ? wanted : `repo-${id}`;
    let slug = base;
    for (let n = 2; used.has(slug); n++) {
      const suffix = `-${n}`;
      slug = `${base.slice(0, 61 - suffix.length).replace(/-+$/g, '')}${suffix}`;
    }
    if (slug !== base && explicit) warnings.push(`slug « ${base} » déjà pris : « ${slug} » utilisé à la place`);
    used.add(slug);
    slugs.set(id, slug);
  };
  for (const item of kept) if (item.override?.slug) reserve(item.repo.id, item.override.slug, true);
  for (const item of kept) {
    if (slugs.has(item.repo.id)) continue;
    // Sans slug imposé, la clé de la surcharge sert de référence : l'URL ne bouge pas si le dépôt est renommé.
    reserve(item.repo.id, slugify(item.overrideKey ?? item.repo.name), false);
  }

  const included = kept.map((item) => ({ ...item, slug: slugs.get(item.repo.id) ?? `repo-${item.repo.id}` }));
  return { included, excluded, warnings };
}

/** URL de démo acceptable : https, bien formée, hors domaines retirés. */
export function safeDemoUrl(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed === '' || trimmed.length > 300) return null;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.username !== '' || url.password !== '') return null;
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (RETIRED_HOSTS.some((retired) => host === retired || host.endsWith(`.${retired}`))) return null;
  return url.toString();
}

export function cleanDescription(value: string | null): string | null {
  if (value === null) return null;
  const normalised = value.replace(/\s+/g, ' ').trim();
  return normalised === '' ? null : truncateText(normalised, DESCRIPTION_MAX);
}

const TOPIC_CATEGORIES: readonly [string, Category][] = [
  [PORTFOLIO_TOPICS.game, 'game'],
  [PORTFOLIO_TOPICS.ai, 'ai'],
  [PORTFOLIO_TOPICS.mobile, 'mobile'],
  [PORTFOLIO_TOPICS.automation, 'automation'],
  [PORTFOLIO_TOPICS.learning, 'learning'],
];

function languageShares(languages: Record<string, number>): Project['languages'] {
  const entries = Object.entries(languages).filter(([, bytes]) => Number.isFinite(bytes) && bytes > 0);
  const total = entries.reduce((sum, [, bytes]) => sum + bytes, 0);
  if (total <= 0) return [];
  return entries
    .map(([name, bytes]) => ({ name, share: Math.round((bytes / total) * 10_000) / 10_000 }))
    .sort((a, b) => b.share - a.share || (a.name < b.name ? -1 : 1));
}

function buildProject(plan: PlannedRepo, details: RepoDetails, warnings: string[]): Project {
  const { repo, override, slug } = plan;
  const meta = details.metadata;
  const warn = (message: string) => warnings.push(`${repo.name} : ${message}`);
  const topics = repo.topics;
  const url = `https://github.com/${repo.owner.login}/${repo.name}`;

  const topicCategory = TOPIC_CATEGORIES.find(([topic]) => topics.includes(topic))?.[1];
  const topicKind: Kind | undefined = topics.includes(PORTFOLIO_TOPICS.experiment) ? 'experiment' : undefined;

  // URL de démo : première candidate valide dans l'ordre de priorité ; `null` en surcharge est définitif.
  let demoUrl: string | null = null;
  if (override?.demoUrl !== null) {
    demoUrl = safeDemoUrl(override?.demoUrl) ?? safeDemoUrl(meta?.demoUrl) ?? safeDemoUrl(repo.homepage);
  }

  let readme: Project['readme'] = null;
  if (details.readme) {
    const rendered = renderMarkdown(details.readme.markdown, {
      repoUrl: url,
      branch: repo.default_branch,
      filePath: details.readme.path,
    });
    if (rendered.html !== '') readme = rendered;
  }

  const remote: { fr?: string; en?: string } = {};
  for (const lang of ['fr', 'en'] as const) {
    const source = details.caseStudy[lang];
    if (!source) continue;
    const html = renderMarkdown(source.markdown, {
      repoUrl: url,
      branch: repo.default_branch,
      filePath: source.path,
    }).html;
    if (html !== '') remote[lang] = html;
  }

  const summary: { fr?: string; en?: string } = {};
  for (const lang of ['fr', 'en'] as const) {
    const value = override?.summary?.[lang] ?? meta?.summary?.[lang];
    if (value !== undefined) summary[lang] = value;
  }

  const detected = detectStack({ manifests: details.manifests, explicit: override?.stack ?? meta?.stack });
  detected.warnings.forEach(warn);

  const description = cleanDescription(repo.description);
  const license = repo.license
    ? repo.license.spdx_id && repo.license.spdx_id !== 'NOASSERTION'
      ? repo.license.spdx_id
      : repo.license.name
    : null;

  return {
    id: repo.id,
    name: repo.name,
    slug,
    title: (override?.title ?? meta?.title ?? repo.name).slice(0, 80),
    url,
    demoUrl,
    description,
    summary,
    category: override?.category ?? meta?.category ?? topicCategory ?? 'other',
    kind: override?.kind ?? meta?.kind ?? topicKind ?? 'personal',
    // Jamais deviné : seul l'archivage, qui est un fait, donne un statut par défaut.
    status: override?.status ?? meta?.status ?? (repo.archived ? 'archived' : null),
    featured: override?.featured ?? meta?.featured ?? topics.includes(PORTFOLIO_TOPICS.featured),
    priority: override?.priority ?? meta?.priority ?? DEFAULT_PRIORITY,
    topics: topics.filter((topic) => !topic.startsWith('portfolio-')),
    primaryLanguage: repo.language,
    languages: languageShares(details.languages),
    stack: detected.stack,
    createdAt: repo.created_at,
    pushedAt: repo.pushed_at ?? repo.created_at,
    stars: repo.stargazers_count,
    forks: repo.forks_count,
    license: license ?? null,
    archived: repo.archived,
    documented: description !== null || (readme?.excerpt?.length ?? 0) >= DOCUMENTED_MIN_EXCERPT,
    readme,
    cover: override?.cover ?? details.cover,
    gallery: details.gallery,
    accentColor: override?.accentColor ?? meta?.accentColor ?? null,
    localCaseStudy: override?.caseStudy ?? null,
    remoteCaseStudy: Object.keys(remote).length > 0 ? remote : null,
    demo: override?.demo ?? null,
  };
}

export function sortProjects(projects: Project[]): Project[] {
  return [...projects].sort(
    (a, b) =>
      Number(b.featured) - Number(a.featured) ||
      a.priority - b.priority ||
      (a.pushedAt < b.pushedAt ? 1 : a.pushedAt > b.pushedAt ? -1 : 0) ||
      (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
  );
}

/** Écart avec le catalogue précédent, comparé par identifiant de dépôt. */
export function diffCatalogs(previous: Catalog | null, next: Catalog): CatalogDiff {
  const before = new Map((previous?.projects ?? []).map((p) => [p.id, p.name]));
  const after = new Map(next.projects.map((p) => [p.id, p.name]));
  const diff: CatalogDiff = { added: [], removed: [], renamed: [] };
  for (const [id, name] of after) {
    const old = before.get(id);
    if (old === undefined) diff.added.push(name);
    else if (old !== name) diff.renamed.push({ from: old, to: name });
  }
  for (const [id, name] of before) if (!after.has(id)) diff.removed.push(name);
  return diff;
}

export function buildCatalog(input: BuildInput): BuildResult {
  const owner = input.owner ?? OWNER;
  const plan = planCatalog({
    repos: input.repos,
    overrides: input.overrides,
    owner,
    ...(input.selfRepo !== undefined ? { selfRepo: input.selfRepo } : {}),
  });
  const warnings = [...plan.warnings];

  const projects = plan.included.map((item) => {
    const details = input.details.get(item.repo.id) ?? emptyDetails();
    for (const warning of details.warnings) warnings.push(`${item.repo.name} : ${warning}`);
    return buildProject(item, details, warnings);
  });

  const catalog: Catalog = {
    schemaVersion: 1,
    generatedAt: (input.now ?? new Date()).toISOString(),
    owner,
    projects: sortProjects(projects),
  };
  return { catalog, excluded: plan.excluded, warnings, diff: diffCatalogs(input.previous, catalog) };
}
