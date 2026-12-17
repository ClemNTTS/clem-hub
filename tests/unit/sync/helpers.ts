/**
 * Faux GitHub pour les tests : un `fetch` en mémoire qui imite les quatre routes utilisées
 * par la synchronisation. Aucun test ne touche le réseau.
 */
import { mkdtempSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FetchLike } from '../../../scripts/sync-github/github-client';
import type { RunOptions } from '../../../scripts/sync-github/run';
import type { Catalog, OverridesFile } from '../../../src/lib/projects/schema';

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../fixtures/github');

export const fixture = (name: string) => readFileSync(path.join(FIXTURES, name), 'utf8');

const BASE_REPO = JSON.parse(fixture('repo.base.json')) as Record<string, unknown>;

export type RawRepo = Record<string, unknown> & { id: number; name: string };

let nextId = 5000;

/** Dépôt public ordinaire, tel que renvoyé par l'API, avec les champs fournis en surcharge. */
export function makeRepo(fields: Record<string, unknown> = {}): RawRepo {
  const id = typeof fields.id === 'number' ? fields.id : nextId++;
  const name = typeof fields.name === 'string' ? fields.name : `repo-${id}`;
  return { ...structuredClone(BASE_REPO), ...fields, id, name, full_name: `ClemNTTS/${name}` } as RawRepo;
}

/** PNG 1×1 valide. */
export const PNG_BYTES = Uint8Array.from(
  Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
  ),
);

export type RepoFiles = Record<string, string | Uint8Array>;

export interface FakeGitHubOptions {
  repos: RawRepo[];
  /** Fichiers par nom de dépôt. L'arbre git en est déduit. */
  files?: Record<string, RepoFiles>;
  languages?: Record<string, Record<string, number>>;
  /** Chemins listés dans l'arbre mais répondant 404 au téléchargement. */
  ghostPaths?: Record<string, string[]>;
  /** Intercepte une requête : renvoyer une `Response`, lever une erreur, ou `undefined` pour laisser passer. */
  intercept?: (url: URL, call: number) => Response | undefined;
  perPage?: number;
}

export interface FakeGitHub {
  fetch: FetchLike;
  calls: { url: string; headers: Record<string, string> }[];
}

const json = (body: unknown, init: ResponseInit = {}) =>
  new Response(JSON.stringify(body), {
    ...init,
    headers: {
      'content-type': 'application/json',
      'x-ratelimit-limit': '60',
      'x-ratelimit-remaining': '42',
      ...(init.headers as Record<string, string> | undefined),
    },
  });

export function fakeGitHub(options: FakeGitHubOptions): FakeGitHub {
  const calls: FakeGitHub['calls'] = [];
  const perPage = options.perPage ?? 100;

  const fetch: FetchLike = async (input, init) => {
    const url = new URL(input);
    calls.push({ url: input, headers: { ...(init?.headers as Record<string, string> | undefined) } });
    const intercepted = options.intercept?.(url, calls.length);
    if (intercepted) return intercepted;

    const segments = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);

    if (segments[0] === 'users' && segments[2] === 'repos') {
      const page = Number(url.searchParams.get('page') ?? '1');
      const slice = options.repos.slice((page - 1) * perPage, page * perPage);
      const headers: Record<string, string> = {};
      if (page * perPage < options.repos.length) {
        const next = new URL(url);
        next.searchParams.set('page', String(page + 1));
        headers.link = `<${next.toString()}>; rel="next", <${next.toString()}>; rel="last"`;
      }
      return json(slice, { headers });
    }

    if (segments[0] === 'repos') {
      const repo = segments[2] ?? '';
      const known = options.repos.some((r) => r.name === repo);
      if (!known) return json({ message: 'Not Found' }, { status: 404 });
      const files = options.files?.[repo] ?? {};
      const ghosts = options.ghostPaths?.[repo] ?? [];

      if (segments[3] === 'languages') return json(options.languages?.[repo] ?? {});

      if (segments[3] === 'git' && segments[4] === 'trees') {
        const tree = [
          ...Object.entries(files).map(([filePath, content]) => ({
            path: filePath,
            mode: '100644',
            type: 'blob',
            size: typeof content === 'string' ? Buffer.byteLength(content) : content.byteLength,
          })),
          ...ghosts.map((filePath) => ({ path: filePath, mode: '100644', type: 'blob', size: 10 })),
        ];
        return json({ sha: 'abc', truncated: false, tree });
      }

      if (segments[3] === 'contents') {
        const filePath = segments.slice(4).join('/');
        const content = files[filePath];
        if (content === undefined) return json({ message: 'Not Found' }, { status: 404 });
        return new Response(content as BodyInit, { status: 200, headers: { 'x-ratelimit-remaining': '41' } });
      }
    }
    return json({ message: 'Not Found' }, { status: 404 });
  };

  return { fetch, calls };
}

export const EMPTY_OVERRIDES: OverridesFile = {
  schemaVersion: 1,
  exclude: [],
  includeArchived: [],
  projects: {},
};

export interface Workspace {
  dir: string;
  catalogPath: string;
  overridesPath: string;
  publicDir: string;
  /** Options de base de `runSync` pour cet espace de travail (sans attente entre tentatives). */
  options: (fake: FakeGitHub, extra?: Partial<RunOptions>) => RunOptions;
  readCatalog: () => Catalog;
  readCatalogText: () => string;
}

/** Dossier temporaire avec un fichier de surcharges et, au besoin, un catalogue précédent. */
export function makeWorkspace(
  overrides: Partial<OverridesFile> = {},
  previous?: Catalog | string,
): Workspace {
  const dir = mkdtempSync(path.join(tmpdir(), 'sync-test-'));
  const catalogPath = path.join(dir, 'src', 'data', 'projects.generated.json');
  const overridesPath = path.join(dir, 'content', 'projects.overrides.json');
  const publicDir = path.join(dir, 'public');
  mkdirSync(path.dirname(catalogPath), { recursive: true });
  mkdirSync(path.dirname(overridesPath), { recursive: true });
  writeFileSync(overridesPath, JSON.stringify({ ...EMPTY_OVERRIDES, ...overrides }));
  if (previous !== undefined) {
    writeFileSync(catalogPath, typeof previous === 'string' ? previous : `${JSON.stringify(previous, null, 2)}\n`);
  }
  return {
    dir,
    catalogPath,
    overridesPath,
    publicDir,
    options: (fake, extra = {}) => ({
      catalogPath,
      overridesPath,
      publicDir,
      fetch: fake.fetch,
      sleep: async () => undefined,
      now: new Date('2026-06-01T12:00:00Z'),
      ...extra,
    }),
    readCatalog: () => JSON.parse(readFileSync(catalogPath, 'utf8')) as Catalog,
    readCatalogText: () => readFileSync(catalogPath, 'utf8'),
  };
}
