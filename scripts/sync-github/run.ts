/**
 * Orchestration : lecture des fichiers locaux, appels GitHub, écriture atomique, journal.
 * Tout ou rien : la moindre panne lève une erreur avant toute écriture, le catalogue
 * existant reste intact.
 */
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { CatalogSchema, OverridesFileSchema, type Catalog, type OverridesFile } from '../../src/lib/projects/schema';
import { buildCatalog, planCatalog, type BuildResult } from './build-catalog';
import { LIMITS, OWNER, SYNCED_PUBLIC_PREFIX } from './config';
import { fetchRepoDetails } from './fetch-details';
import { GitHubClient, type ClientStats, type FetchLike } from './github-client';
import type { PendingAsset, RepoDetails } from './types';

/** Erreur de configuration ou garde-fou métier (par opposition à une panne GitHub). */
export class SyncError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SyncError';
  }
}

/** Le nouveau catalogue serait vide alors que le précédent ne l'était pas. */
export class EmptyCatalogError extends SyncError {
  constructor(previousCount: number) {
    super(
      `Catalogue vide refusé : le fichier actuel contient ${previousCount} projet(s). ` +
        'Relancer avec --allow-empty si c’est voulu.',
    );
    this.name = 'EmptyCatalogError';
  }
}

export interface RunOptions {
  /** Fichier produit : `src/data/projects.generated.json`. */
  catalogPath: string;
  /** `content/projects.overrides.json`. */
  overridesPath: string;
  /** Dossier `public/` du site (les images vont dans `images/projects/synced/`). */
  publicDir: string;
  owner?: string;
  fetch?: FetchLike;
  token?: string | undefined;
  dryRun?: boolean;
  allowEmpty?: boolean;
  log?: (line: string) => void;
  now?: Date;
  /** Réglages réseau, surtout utiles aux tests. */
  maxRetries?: number;
  backoffMs?: number;
  timeoutMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

export interface RunResult extends BuildResult {
  reposSeen: number;
  written: boolean;
  stats: ClientStats;
}

async function readJsonFile(file: string): Promise<unknown> {
  let text: string;
  try {
    text = await readFile(file, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
  return JSON.parse(text.replace(/^﻿/, ''));
}

/**
 * Les surcharges portent les exclusions : si le fichier manque ou est invalide, on s'arrête
 * plutôt que de risquer de publier un dépôt qui devait rester caché.
 */
export async function readOverrides(file: string): Promise<OverridesFile> {
  let json: unknown;
  try {
    json = await readJsonFile(file);
  } catch {
    throw new SyncError(`Fichier de surcharges illisible (JSON invalide) : ${file}`);
  }
  if (json === undefined) throw new SyncError(`Fichier de surcharges introuvable : ${file}`);
  const parsed = OverridesFileSchema.safeParse(json);
  if (!parsed.success) {
    const where = parsed.error.issues
      .slice(0, 5)
      .map((issue) => `${issue.path.join('.') || '(racine)'} : ${issue.message}`)
      .join(' ; ');
    throw new SyncError(`Fichier de surcharges invalide — ${where}`);
  }
  return parsed.data;
}

export async function readPreviousCatalog(file: string): Promise<{ catalog: Catalog | null; warning: string | null }> {
  let json: unknown;
  try {
    json = await readJsonFile(file);
  } catch {
    return { catalog: null, warning: 'catalogue précédent illisible : comparaison impossible' };
  }
  if (json === undefined) return { catalog: null, warning: null };
  const parsed = CatalogSchema.safeParse(json);
  if (parsed.success) return { catalog: parsed.data, warning: null };
  return { catalog: null, warning: 'catalogue précédent non conforme au schéma : comparaison impossible' };
}

async function mapLimit<T, R>(items: readonly T[], limit: number, worker: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const run = async () => {
    for (let i = next++; i < items.length; i = next++) {
      results[i] = await worker(items[i] as T);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, run));
  return results;
}

/** Écrit dans un fichier temporaire voisin puis renomme : le fichier final n'est jamais à moitié écrit. */
async function writeAtomic(file: string, data: string | Uint8Array): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}.tmp`;
  try {
    await writeFile(temp, data);
    await rename(temp, file);
  } catch (error) {
    await rm(temp, { force: true });
    throw error;
  }
}

/** Résout un chemin public `/images/projects/synced/...` sous `publicDir`, en refusant toute sortie du dossier. */
function assetFile(publicDir: string, publicPath: string): string {
  const root = path.resolve(publicDir, `.${SYNCED_PUBLIC_PREFIX}`);
  const file = path.resolve(publicDir, `.${publicPath}`);
  if (!file.startsWith(root + path.sep)) throw new SyncError(`Chemin d'image hors du dossier prévu : ${publicPath}`);
  return file;
}

async function writeAssets(publicDir: string, assets: readonly PendingAsset[]): Promise<void> {
  for (const asset of assets) await writeAtomic(assetFile(publicDir, asset.publicPath), asset.bytes);
}

/** Supprime les images synchronisées qui ne sont plus référencées par le catalogue. */
async function pruneAssets(publicDir: string, keep: ReadonlySet<string>): Promise<void> {
  const root = path.resolve(publicDir, `.${SYNCED_PUBLIC_PREFIX}`);
  let dirs: string[];
  try {
    dirs = await readdir(root);
  } catch {
    return;
  }
  for (const dir of dirs) {
    const full = path.join(root, dir);
    let files: string[];
    try {
      files = await readdir(full);
    } catch {
      continue; // pas un dossier
    }
    let remaining = files.length;
    for (const name of files) {
      if (keep.has(`${SYNCED_PUBLIC_PREFIX}/${dir}/${name}`)) continue;
      await rm(path.join(full, name), { force: true, recursive: true });
      remaining--;
    }
    if (remaining === 0) await rm(full, { force: true, recursive: true });
  }
}

const list = (names: readonly string[]) => (names.length > 0 ? names.join(', ') : 'aucun');

export async function runSync(options: RunOptions): Promise<RunResult> {
  const log = options.log ?? (() => undefined);
  const owner = options.owner ?? OWNER;
  const dryRun = options.dryRun ?? false;

  const overrides = await readOverrides(options.overridesPath);
  const previous = await readPreviousCatalog(options.catalogPath);

  const client = new GitHubClient({
    owner,
    token: options.token,
    ...(options.fetch ? { fetch: options.fetch } : {}),
    ...(options.maxRetries !== undefined ? { maxRetries: options.maxRetries } : {}),
    ...(options.backoffMs !== undefined ? { backoffMs: options.backoffMs } : {}),
    ...(options.timeoutMs !== undefined ? { timeoutMs: options.timeoutMs } : {}),
    ...(options.sleep ? { sleep: options.sleep } : {}),
  });
  log(`Synchronisation GitHub de ${owner} (${client.authenticated ? 'authentifiée' : 'anonyme'})${dryRun ? ' — simulation' : ''}`);

  const repos = await client.listRepos();
  const plan = planCatalog({ repos, overrides, owner });

  const fetched = await mapLimit(plan.included, LIMITS.concurrency, async (item) => {
    const details = await fetchRepoDetails(client, item.repo, item.slug);
    return [item.repo.id, details] as const;
  });
  const details = new Map<number, RepoDetails>(fetched);

  const built = buildCatalog({
    repos,
    details,
    overrides,
    previous: previous.catalog,
    owner,
    ...(options.now ? { now: options.now } : {}),
  });
  const warnings = previous.warning ? [previous.warning, ...built.warnings] : built.warnings;

  // Dernière barrière avant écriture : le catalogue entier doit respecter le contrat.
  const validated = CatalogSchema.safeParse(built.catalog);
  if (!validated.success) {
    const where = validated.error.issues
      .slice(0, 5)
      .map((issue) => issue.path.join('.'))
      .join(', ');
    throw new SyncError(`Catalogue généré non conforme au schéma (${where}) : rien n'a été écrit.`);
  }
  const catalog = validated.data;

  const previousCount = previous.catalog?.projects.length ?? 0;
  if (catalog.projects.length === 0 && previousCount > 0 && !options.allowEmpty) {
    throw new EmptyCatalogError(previousCount);
  }

  let written = false;
  if (!dryRun) {
    const kept = new Set<string>();
    const assets: PendingAsset[] = [];
    for (const project of catalog.projects) {
      for (const publicPath of [project.cover, ...project.gallery]) if (publicPath) kept.add(publicPath);
    }
    for (const entry of details.values()) assets.push(...entry.assets.filter((a) => kept.has(a.publicPath)));
    await writeAssets(options.publicDir, assets);
    await writeAtomic(options.catalogPath, `${JSON.stringify(catalog, null, 2)}\n`);
    written = true;
    try {
      await pruneAssets(options.publicDir, kept);
    } catch {
      // Le catalogue est déjà écrit et cohérent : un reste d'image orpheline n'est pas une panne.
      warnings.push('nettoyage des anciennes images synchronisées incomplet');
    }
  }

  log(`Dépôts vus : ${repos.length} — inclus : ${catalog.projects.length} — exclus : ${built.excluded.length}`);
  for (const project of catalog.projects) {
    const flags = [project.featured ? 'à la une' : null, project.documented ? null : 'peu documenté'].filter(Boolean);
    log(`  + ${project.name} → /${project.slug}${flags.length > 0 ? ` (${flags.join(', ')})` : ''}`);
  }
  for (const item of built.excluded) log(`  - ${item.name} : ${item.reason}`);
  if (previous.catalog) {
    log(`Ajoutés : ${list(built.diff.added)}`);
    log(`Retirés : ${list(built.diff.removed)}`);
    log(`Renommés : ${list(built.diff.renamed.map((r) => `${r.from} → ${r.to}`))}`);
  } else {
    log('Aucun catalogue précédent : première génération.');
  }
  log(`Avertissements : ${warnings.length}`);
  for (const warning of warnings) log(`  ! ${warning}`);
  const quota =
    client.stats.rateLimitRemaining !== null
      ? `${client.stats.rateLimitRemaining}${client.stats.rateLimitLimit !== null ? `/${client.stats.rateLimitLimit}` : ''}`
      : 'inconnu';
  log(`Appels API : ${client.stats.calls} — quota restant : ${quota}`);
  log(written ? `Catalogue écrit : ${options.catalogPath}` : 'Simulation : aucun fichier écrit.');

  return { ...built, catalog, warnings, reposSeen: repos.length, written, stats: { ...client.stats } };
}
