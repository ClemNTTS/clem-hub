/**
 * Client minimal de l'API REST GitHub (lecture seule).
 *
 * - `fetch` injectable : les tests ne touchent jamais le réseau.
 * - Jeton facultatif, jamais journalisé ni inclus dans un message d'erreur.
 * - Délai par requête, taille de réponse plafonnée, nouvelles tentatives bornées,
 *   détection de la limite de débit (erreur typée, pas de nouvelle tentative).
 * - Refuse de lire tout fichier ressemblant à un secret, quel que soit l'appelant.
 */
import { z } from 'zod';
import { API_BASE, API_VERSION, LIMITS, USER_AGENT } from './config';
import { GhRepoSchema, GhTreeSchema, type GhRepo, type TreeEntry } from './types';

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** Erreur HTTP renvoyée par l'API (4xx, ou 5xx après épuisement des tentatives). */
export class GitHubApiError extends Error {
  readonly status: number;
  readonly endpoint: string;
  constructor(status: number, endpoint: string, message?: string) {
    super(message ?? `GitHub a répondu ${status} sur ${endpoint}`);
    this.name = 'GitHubApiError';
    this.status = status;
    this.endpoint = endpoint;
  }
}

/** Limite de débit atteinte : inutile de réessayer avant `resetAt`. */
export class RateLimitError extends GitHubApiError {
  readonly resetAt: Date | null;
  readonly retryAfterSeconds: number | null;
  constructor(status: number, endpoint: string, resetAt: Date | null, retryAfterSeconds: number | null) {
    const when = resetAt
      ? ` (réinitialisation à ${resetAt.toISOString()})`
      : retryAfterSeconds !== null
        ? ` (réessayer dans ${retryAfterSeconds} s)`
        : '';
    super(status, endpoint, `Limite de débit GitHub atteinte sur ${endpoint}${when}`);
    this.name = 'RateLimitError';
    this.resetAt = resetAt;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

/** Échec réseau ou délai dépassé, après épuisement des tentatives. */
export class NetworkError extends Error {
  readonly endpoint: string;
  constructor(endpoint: string, reason: string) {
    super(`Échec réseau sur ${endpoint} : ${reason}`);
    this.name = 'NetworkError';
    this.endpoint = endpoint;
  }
}

export class ResponseTooLargeError extends Error {
  readonly endpoint: string;
  constructor(endpoint: string, maxBytes: number) {
    super(`Réponse trop volumineuse sur ${endpoint} (plafond ${maxBytes} octets)`);
    this.name = 'ResponseTooLargeError';
    this.endpoint = endpoint;
  }
}

/** La réponse n'a pas la forme attendue. */
export class UnexpectedResponseError extends Error {
  constructor(endpoint: string) {
    super(`Réponse inattendue de GitHub sur ${endpoint}`);
    this.name = 'UnexpectedResponseError';
  }
}

export class ForbiddenPathError extends Error {
  constructor(path: string) {
    super(`Lecture refusée (fichier sensible ou chemin invalide) : ${path}`);
    this.name = 'ForbiddenPathError';
  }
}

const SECRET_BASENAME =
  /^(\.env.*|.*\.env|\.npmrc|\.pypirc|\.netrc|\.htpasswd|id_(rsa|dsa|ecdsa|ed25519).*|.*\.(pem|key|p12|pfx|jks|keystore|kdbx)|credentials.*|secrets?(\..*)?|.*service[-_]?account.*\.json)$/i;

/** Vrai si le chemin ne doit jamais être lu : secret probable, remontée, chemin absolu. */
export function isForbiddenPath(path: string): boolean {
  if (path.length === 0 || path.length > 300) return true;
  if (path.startsWith('/') || path.includes('\\') || path.includes('\0')) return true;
  const segments = path.split('/');
  if (segments.some((s) => s === '' || s === '.' || s === '..')) return true;
  if (segments.some((s) => s === '.git' || s === '.ssh' || s === '.aws' || s === '.gnupg')) return true;
  const base = segments[segments.length - 1] ?? '';
  return SECRET_BASENAME.test(base);
}

export interface ClientStats {
  /** Requêtes HTTP réellement émises (tentatives comprises). */
  calls: number;
  rateLimitRemaining: number | null;
  rateLimitLimit: number | null;
}

export interface ClientOptions {
  owner: string;
  fetch?: FetchLike;
  token?: string | undefined;
  apiBase?: string;
  timeoutMs?: number;
  maxRetries?: number;
  backoffMs?: number;
  /** Injectable pour des tests sans attente réelle. */
  sleep?: (ms: number) => Promise<void>;
}

interface RequestOptions {
  accept: string;
  maxBytes: number;
  /** Statuts renvoyés à l'appelant au lieu de lever une erreur. */
  tolerate?: readonly number[];
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const encodePath = (path: string) => path.split('/').map(encodeURIComponent).join('/');

export class GitHubClient {
  readonly owner: string;
  readonly stats: ClientStats = { calls: 0, rateLimitRemaining: null, rateLimitLimit: null };

  readonly #fetch: FetchLike;
  readonly #token: string | undefined;
  readonly #apiBase: string;
  readonly #timeoutMs: number;
  readonly #maxRetries: number;
  readonly #backoffMs: number;
  readonly #sleep: (ms: number) => Promise<void>;

  constructor(options: ClientOptions) {
    this.owner = options.owner;
    this.#fetch = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.#token = options.token && options.token.trim() !== '' ? options.token.trim() : undefined;
    this.#apiBase = options.apiBase ?? API_BASE;
    this.#timeoutMs = options.timeoutMs ?? LIMITS.timeoutMs;
    this.#maxRetries = options.maxRetries ?? LIMITS.maxRetries;
    this.#backoffMs = options.backoffMs ?? LIMITS.backoffMs;
    this.#sleep = options.sleep ?? defaultSleep;
  }

  get authenticated(): boolean {
    return this.#token !== undefined;
  }

  /** Tous les dépôts dont `owner` est propriétaire, toutes pages confondues. */
  async listRepos(): Promise<GhRepo[]> {
    const repos: GhRepo[] = [];
    let url: string | null =
      `${this.#apiBase}/users/${encodeURIComponent(this.owner)}/repos?type=owner&per_page=100&sort=full_name`;
    let pages = 0;
    while (url !== null) {
      if (++pages > LIMITS.maxPages) {
        throw new UnexpectedResponseError('la liste des dépôts (trop de pages)');
      }
      const { body, headers } = await this.#request(url, {
        accept: 'application/vnd.github+json',
        maxBytes: LIMITS.jsonBytes,
      });
      const parsed = z.array(GhRepoSchema).safeParse(parseJson(body));
      if (!parsed.success) throw new UnexpectedResponseError('la liste des dépôts');
      repos.push(...parsed.data);
      url = this.#nextPage(headers.get('link'));
    }
    // Une même entrée peut apparaître sur deux pages si la liste change pendant la lecture.
    const unique = new Map<number, GhRepo>();
    for (const repo of repos) unique.set(repo.id, repo);
    return [...unique.values()];
  }

  async getLanguages(repo: string): Promise<Record<string, number>> {
    const endpoint = `${this.#repoBase(repo)}/languages`;
    const { body } = await this.#request(endpoint, {
      accept: 'application/vnd.github+json',
      maxBytes: LIMITS.jsonBytes,
    });
    const parsed = z.record(z.string(), z.number().min(0)).safeParse(parseJson(body));
    if (!parsed.success) throw new UnexpectedResponseError(`les langages de ${repo}`);
    return parsed.data;
  }

  /**
   * Arbre récursif de la branche : seule source des chemins lus ensuite (aucun chemin deviné).
   * Ne renvoie que les fichiers ordinaires — ni liens symboliques, ni sous-modules.
   */
  async getTree(repo: string, ref: string): Promise<{ entries: TreeEntry[]; truncated: boolean }> {
    const endpoint = `${this.#repoBase(repo)}/git/trees/${encodeURIComponent(ref)}?recursive=1`;
    const { status, body } = await this.#request(endpoint, {
      accept: 'application/vnd.github+json',
      maxBytes: LIMITS.treeBytes,
      tolerate: [409],
    });
    // 409 : dépôt git vide.
    if (status === 409) return { entries: [], truncated: false };
    const parsed = GhTreeSchema.safeParse(parseJson(body));
    if (!parsed.success) throw new UnexpectedResponseError(`l'arbre de ${repo}`);
    const entries = parsed.data.tree
      .filter((e) => e.type === 'blob' && e.mode !== '120000' && e.mode !== '160000')
      .map((e) => ({ path: e.path, size: e.size ?? 0 }));
    return { entries, truncated: parsed.data.truncated };
  }

  /** Contenu brut d'un fichier via l'API contents. `null` si le fichier n'existe pas (404). */
  async getFileBytes(repo: string, path: string, ref: string, maxBytes: number): Promise<Uint8Array | null> {
    if (isForbiddenPath(path)) throw new ForbiddenPathError(path);
    const endpoint = `${this.#repoBase(repo)}/contents/${encodePath(path)}?ref=${encodeURIComponent(ref)}`;
    const { status, body } = await this.#request(endpoint, {
      accept: 'application/vnd.github.raw+json',
      maxBytes,
      tolerate: [404],
    });
    return status === 404 ? null : body;
  }

  async getFileText(repo: string, path: string, ref: string, maxBytes: number = LIMITS.textBytes): Promise<string | null> {
    const bytes = await this.getFileBytes(repo, path, ref, maxBytes);
    return bytes === null ? null : new TextDecoder('utf-8').decode(bytes);
  }

  #repoBase(repo: string): string {
    return `${this.#apiBase}/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(repo)}`;
  }

  /** Page suivante d'après l'en-tête `Link`, uniquement si elle reste sur l'API attendue. */
  #nextPage(link: string | null): string | null {
    if (!link) return null;
    for (const part of link.split(',')) {
      const match = /<([^>]+)>\s*;\s*rel="next"/.exec(part);
      if (!match?.[1]) continue;
      try {
        const next = new URL(match[1]);
        if (next.origin === new URL(this.#apiBase).origin) return next.toString();
      } catch {
        /* en-tête illisible : on s'arrête là */
      }
      throw new UnexpectedResponseError('la pagination (lien suivant invalide)');
    }
    return null;
  }

  async #request(
    url: string,
    options: RequestOptions,
  ): Promise<{ status: number; body: Uint8Array; headers: Headers }> {
    const endpoint = describeEndpoint(url, this.#apiBase);
    const headers: Record<string, string> = {
      Accept: options.accept,
      'X-GitHub-Api-Version': API_VERSION,
      'User-Agent': USER_AGENT,
    };
    if (this.#token) headers.Authorization = `Bearer ${this.#token}`;

    let lastFailure: Error = new NetworkError(endpoint, 'aucune tentative');
    for (let attempt = 0; attempt <= this.#maxRetries; attempt++) {
      if (attempt > 0) await this.#sleep(this.#backoffMs * 2 ** (attempt - 1));

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.#timeoutMs);
      try {
        this.stats.calls++;
        const response = await this.#fetch(url, { headers, signal: controller.signal, redirect: 'follow' });
        this.#recordRateLimit(response.headers);

        if (isRateLimited(response)) {
          await discard(response);
          throw rateLimitError(response, endpoint);
        }
        if (response.status >= 500) {
          await discard(response);
          lastFailure = new GitHubApiError(response.status, endpoint);
          continue;
        }
        if (!response.ok && !options.tolerate?.includes(response.status)) {
          await discard(response);
          throw new GitHubApiError(
            response.status,
            endpoint,
            response.status === 401
              ? `GitHub a refusé l'authentification (401) sur ${endpoint} : GITHUB_TOKEN invalide ou expiré`
              : undefined,
          );
        }
        if (!response.ok) {
          await discard(response);
          return { status: response.status, body: new Uint8Array(), headers: response.headers };
        }
        const body = await readCapped(response, options.maxBytes, endpoint);
        return { status: response.status, body, headers: response.headers };
      } catch (error) {
        if (
          error instanceof GitHubApiError ||
          error instanceof ResponseTooLargeError ||
          error instanceof ForbiddenPathError
        ) {
          throw error;
        }
        // Erreur réseau ou délai dépassé : nouvelle tentative. Le message d'origine peut
        // contenir une URL mais jamais les en-têtes, donc jamais le jeton.
        const reason = controller.signal.aborted
          ? `délai de ${this.#timeoutMs} ms dépassé`
          : error instanceof Error
            ? error.message
            : 'erreur inconnue';
        lastFailure = new NetworkError(endpoint, reason);
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastFailure;
  }

  #recordRateLimit(headers: Headers): void {
    const remaining = toInt(headers.get('x-ratelimit-remaining'));
    const limit = toInt(headers.get('x-ratelimit-limit'));
    if (remaining !== null) this.stats.rateLimitRemaining = remaining;
    if (limit !== null) this.stats.rateLimitLimit = limit;
  }
}

function toInt(value: string | null): number | null {
  if (value === null || !/^\d+$/.test(value.trim())) return null;
  return Number.parseInt(value, 10);
}

function isRateLimited(response: Response): boolean {
  if (response.status !== 403 && response.status !== 429) return false;
  return response.headers.get('x-ratelimit-remaining')?.trim() === '0' || response.headers.has('retry-after');
}

function rateLimitError(response: Response, endpoint: string): RateLimitError {
  const reset = toInt(response.headers.get('x-ratelimit-reset'));
  const retryAfter = toInt(response.headers.get('retry-after'));
  return new RateLimitError(response.status, endpoint, reset !== null ? new Date(reset * 1000) : null, retryAfter);
}

async function discard(response: Response): Promise<void> {
  try {
    await response.body?.cancel();
  } catch {
    /* sans importance */
  }
}

/** Lit le corps en s'arrêtant dès que le plafond est dépassé (sans se fier à Content-Length). */
async function readCapped(response: Response, maxBytes: number, endpoint: string): Promise<Uint8Array> {
  const declared = toInt(response.headers.get('content-length'));
  if (declared !== null && declared > maxBytes) {
    await discard(response);
    throw new ResponseTooLargeError(endpoint, maxBytes);
  }
  if (!response.body) return new Uint8Array();
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new ResponseTooLargeError(endpoint, maxBytes);
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

function parseJson(body: Uint8Array): unknown {
  try {
    return JSON.parse(new TextDecoder('utf-8').decode(body));
  } catch {
    return undefined;
  }
}

/** Chemin de l'API sans la base ni la query string : suffisant pour un message, sans rien de sensible. */
function describeEndpoint(url: string, apiBase: string): string {
  const withoutBase = url.startsWith(apiBase) ? url.slice(apiBase.length) : url;
  return withoutBase.split('?')[0] ?? withoutBase;
}
