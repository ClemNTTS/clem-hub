import { describe, expect, it } from 'vitest';
import {
  ForbiddenPathError,
  GitHubApiError,
  GitHubClient,
  isForbiddenPath,
  NetworkError,
  RateLimitError,
  ResponseTooLargeError,
} from '../../../scripts/sync-github/github-client';
import { fakeGitHub, makeRepo } from './helpers';

const noSleep = async () => undefined;

describe('GitHubClient', () => {
  it('suit la pagination Link au-delà de 100 dépôts', async () => {
    const repos = Array.from({ length: 230 }, (_, i) => makeRepo({ id: 10_000 + i, name: `repo-${i}` }));
    const fake = fakeGitHub({ repos });
    const client = new GitHubClient({ owner: 'ClemNTTS', fetch: fake.fetch, sleep: noSleep });

    const listed = await client.listRepos();

    expect(listed).toHaveLength(230);
    expect(new Set(listed.map((r) => r.id)).size).toBe(230);
    expect(fake.calls).toHaveLength(3);
    expect(fake.calls[0]?.url).toContain('/users/ClemNTTS/repos?type=owner&per_page=100');
    expect(client.stats.calls).toBe(3);
    expect(client.stats.rateLimitRemaining).toBe(42);
  });

  it('refuse un lien de pagination qui quitte l’API', async () => {
    const fake = fakeGitHub({
      repos: [],
      intercept: () =>
        new Response('[]', { status: 200, headers: { link: '<https://evil.example/users/x/repos?page=2>; rel="next"' } }),
    });
    const client = new GitHubClient({ owner: 'ClemNTTS', fetch: fake.fetch, sleep: noSleep });
    await expect(client.listRepos()).rejects.toThrow(/pagination/);
    expect(fake.calls).toHaveLength(1);
  });

  it('réessaie sur 5xx puis réussit', async () => {
    const fake = fakeGitHub({
      repos: [makeRepo({ name: 'alpha' })],
      intercept: (_url, call) => (call <= 2 ? new Response('oops', { status: 502 }) : undefined),
    });
    const client = new GitHubClient({ owner: 'ClemNTTS', fetch: fake.fetch, sleep: noSleep });
    const listed = await client.listRepos();
    expect(listed.map((r) => r.name)).toEqual(['alpha']);
    expect(client.stats.calls).toBe(3);
  });

  it('abandonne après un nombre borné de tentatives sur 5xx', async () => {
    const fake = fakeGitHub({ repos: [], intercept: () => new Response('down', { status: 503 }) });
    const client = new GitHubClient({ owner: 'ClemNTTS', fetch: fake.fetch, sleep: noSleep, maxRetries: 2 });
    const error = await client.listRepos().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GitHubApiError);
    expect((error as GitHubApiError).status).toBe(503);
    expect(fake.calls).toHaveLength(3);
  });

  it('lève NetworkError après épuisement des tentatives sur erreur réseau', async () => {
    let attempts = 0;
    const client = new GitHubClient({
      owner: 'ClemNTTS',
      sleep: noSleep,
      maxRetries: 2,
      fetch: async () => {
        attempts++;
        throw new TypeError('fetch failed');
      },
    });
    await expect(client.listRepos()).rejects.toBeInstanceOf(NetworkError);
    expect(attempts).toBe(3);
  });

  it('applique un délai par requête', async () => {
    const client = new GitHubClient({
      owner: 'ClemNTTS',
      sleep: noSleep,
      maxRetries: 0,
      timeoutMs: 20,
      fetch: (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
        }),
    });
    await expect(client.listRepos()).rejects.toThrow(/délai de 20 ms dépassé/);
  });

  it('lève RateLimitError (403, quota à zéro) sans réessayer', async () => {
    const reset = Math.floor(Date.parse('2026-06-01T13:00:00Z') / 1000);
    const fake = fakeGitHub({
      repos: [],
      intercept: () =>
        new Response('{"message":"API rate limit exceeded"}', {
          status: 403,
          headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(reset) },
        }),
    });
    const client = new GitHubClient({ owner: 'ClemNTTS', fetch: fake.fetch, sleep: noSleep });
    const error = await client.listRepos().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RateLimitError);
    expect((error as RateLimitError).resetAt?.toISOString()).toBe('2026-06-01T13:00:00.000Z');
    expect(fake.calls).toHaveLength(1);
    expect(client.stats.rateLimitRemaining).toBe(0);
  });

  it('lève RateLimitError sur 429 avec retry-after (limite secondaire)', async () => {
    const fake = fakeGitHub({
      repos: [],
      intercept: () => new Response('slow down', { status: 429, headers: { 'retry-after': '60' } }),
    });
    const client = new GitHubClient({ owner: 'ClemNTTS', fetch: fake.fetch, sleep: noSleep });
    const error = await client.listRepos().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RateLimitError);
    expect((error as RateLimitError).retryAfterSeconds).toBe(60);
  });

  it('un 403 ordinaire n’est pas une limite de débit', async () => {
    const fake = fakeGitHub({
      repos: [],
      intercept: () => new Response('forbidden', { status: 403, headers: { 'x-ratelimit-remaining': '12' } }),
    });
    const client = new GitHubClient({ owner: 'ClemNTTS', fetch: fake.fetch, sleep: noSleep });
    const error = await client.listRepos().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GitHubApiError);
    expect(error).not.toBeInstanceOf(RateLimitError);
  });

  it('envoie le jeton sans jamais le faire apparaître dans une erreur', async () => {
    const token = 'ghp_SECRET_TOKEN_VALUE';
    const fake = fakeGitHub({ repos: [], intercept: () => new Response('bad credentials', { status: 401 }) });
    const client = new GitHubClient({ owner: 'ClemNTTS', fetch: fake.fetch, sleep: noSleep, token });
    const error = (await client.listRepos().catch((e: unknown) => e)) as Error;
    expect(fake.calls[0]?.headers.Authorization).toBe(`Bearer ${token}`);
    expect(error).toBeInstanceOf(GitHubApiError);
    expect(`${error.message} ${error.stack ?? ''} ${JSON.stringify(error)}`).not.toContain(token);
  });

  it('n’envoie pas d’en-tête Authorization sans jeton', async () => {
    const fake = fakeGitHub({ repos: [] });
    const client = new GitHubClient({ owner: 'ClemNTTS', fetch: fake.fetch, token: '  ' });
    await client.listRepos();
    expect(fake.calls[0]?.headers).not.toHaveProperty('Authorization');
    expect(client.authenticated).toBe(false);
  });

  it('plafonne la taille des réponses, avec ou sans Content-Length', async () => {
    const big = 'x'.repeat(5000);
    const fake = fakeGitHub({ repos: [makeRepo({ name: 'alpha' })], files: { alpha: { 'README.md': big } } });
    const client = new GitHubClient({ owner: 'ClemNTTS', fetch: fake.fetch, sleep: noSleep });
    await expect(client.getFileText('alpha', 'README.md', 'main', 1000)).rejects.toBeInstanceOf(ResponseTooLargeError);
    await expect(client.getFileText('alpha', 'README.md', 'main', 6000)).resolves.toBe(big);

    const declared = new GitHubClient({
      owner: 'ClemNTTS',
      sleep: noSleep,
      fetch: async () => new Response('tiny', { headers: { 'content-length': '999999999' } }),
    });
    await expect(declared.getFileText('alpha', 'README.md', 'main', 1000)).rejects.toBeInstanceOf(ResponseTooLargeError);
  });

  it('renvoie null pour un fichier absent (404)', async () => {
    const fake = fakeGitHub({ repos: [makeRepo({ name: 'alpha' })] });
    const client = new GitHubClient({ owner: 'ClemNTTS', fetch: fake.fetch, sleep: noSleep });
    await expect(client.getFileText('alpha', 'README.md', 'main')).resolves.toBeNull();
  });

  it('ignore liens symboliques et sous-modules dans l’arbre', async () => {
    const client = new GitHubClient({
      owner: 'ClemNTTS',
      sleep: noSleep,
      fetch: async () =>
        Response.json({
          truncated: false,
          tree: [
            { path: 'src', mode: '040000', type: 'tree' },
            { path: 'package.json', mode: '100644', type: 'blob', size: 12 },
            { path: 'link-to-secret', mode: '120000', type: 'blob', size: 9 },
            { path: 'vendor/lib', mode: '160000', type: 'commit' },
          ],
        }),
    });
    const tree = await client.getTree('alpha', 'main');
    expect(tree.entries).toEqual([{ path: 'package.json', size: 12 }]);
  });

  it('refuse de lire les fichiers sensibles ou les chemins qui remontent', async () => {
    const fake = fakeGitHub({ repos: [makeRepo({ name: 'alpha' })], files: { alpha: { '.env': 'SECRET=1' } } });
    const client = new GitHubClient({ owner: 'ClemNTTS', fetch: fake.fetch, sleep: noSleep });
    for (const path of ['.env', '.env.local', 'config/.env.production', '../.env', 'keys/id_rsa', 'cert.pem', 'a//b', '/etc/passwd', 'credentials.json', '.git/config']) {
      expect(isForbiddenPath(path), path).toBe(true);
      await expect(client.getFileText('alpha', path, 'main')).rejects.toBeInstanceOf(ForbiddenPathError);
    }
    expect(fake.calls).toHaveLength(0);
    expect(isForbiddenPath('package.json')).toBe(false);
    expect(isForbiddenPath('.portfolio/cover.webp')).toBe(false);
    expect(isForbiddenPath('.github/workflows/ci.yml')).toBe(false);
  });
});
