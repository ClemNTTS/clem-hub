import { describe, expect, it } from 'vitest';
import {
  buildCatalog,
  cleanDescription,
  planCatalog,
  safeDemoUrl,
  slugify,
} from '../../../scripts/sync-github/build-catalog';
import { emptyDetails, GhRepoSchema, type GhRepo, type RepoDetails } from '../../../scripts/sync-github/types';
import { CatalogSchema, type Catalog, type OverridesFile, type RepoMetadata } from '../../../src/lib/projects/schema';
import { EMPTY_OVERRIDES, fixture, makeRepo } from './helpers';

const repo = (fields: Record<string, unknown> = {}): GhRepo => GhRepoSchema.parse(makeRepo(fields));
const overridesOf = (partial: Partial<OverridesFile>): OverridesFile => ({ ...EMPTY_OVERRIDES, ...partial });
const detailsOf = (partial: Partial<RepoDetails>): RepoDetails => ({ ...emptyDetails(), ...partial });

function build(
  repos: GhRepo[],
  options: { overrides?: Partial<OverridesFile>; details?: [number, Partial<RepoDetails>][]; previous?: Catalog | null } = {},
) {
  const result = buildCatalog({
    repos,
    details: new Map((options.details ?? []).map(([id, d]) => [id, detailsOf(d)])),
    overrides: overridesOf(options.overrides ?? {}),
    previous: options.previous ?? null,
    now: new Date('2026-06-01T12:00:00Z'),
  });
  // Tout catalogue produit doit respecter le contrat.
  expect(CatalogSchema.safeParse(result.catalog).success).toBe(true);
  return result;
}

const names = (catalog: Catalog) => catalog.projects.map((p) => p.name);
const LONG_README = `# Title\n\n${'This project has a real explanation in its README. '.repeat(3)}`;

describe('règles d’inclusion', () => {
  it('publie un nouveau dépôt public avec les valeurs de repli', () => {
    const r = repo({ id: 1, name: 'Fresh.Repo', topics: ['cli', 'portfolio-ai'] });
    const { catalog, diff } = build([r], { details: [[1, { languages: { TypeScript: 750, CSS: 250 } }]] });
    expect(catalog.owner).toBe('ClemNTTS');
    expect(catalog.generatedAt).toBe('2026-06-01T12:00:00.000Z');
    expect(catalog.projects).toHaveLength(1);
    expect(catalog.projects[0]).toMatchObject({
      id: 1,
      name: 'Fresh.Repo',
      slug: 'fresh-repo',
      title: 'Fresh.Repo',
      url: 'https://github.com/ClemNTTS/Fresh.Repo',
      demoUrl: null,
      description: 'A sample repository used by the sync tests.',
      summary: {},
      category: 'ai',
      kind: 'personal',
      status: null,
      featured: false,
      priority: 100,
      topics: ['cli'],
      primaryLanguage: 'TypeScript',
      languages: [
        { name: 'TypeScript', share: 0.75 },
        { name: 'CSS', share: 0.25 },
      ],
      stack: [],
      stars: 3,
      forks: 1,
      license: 'MIT',
      archived: false,
      documented: true,
      readme: null,
      cover: null,
      gallery: [],
      accentColor: null,
      localCaseStudy: null,
      remoteCaseStudy: null,
      demo: null,
    });
    expect(diff.added).toEqual(['Fresh.Repo']);
  });

  it('gère un dépôt sans README, sans description, sans langage principal', () => {
    const bare = repo({ id: 1, name: 'bare', description: null, language: null, license: null, pushed_at: null });
    const blank = repo({ id: 2, name: 'blank-desc', description: '   ' });
    const readmeOnly = repo({ id: 3, name: 'readme-only', description: null });
    const shortReadme = repo({ id: 4, name: 'short-readme', description: null });
    const { catalog } = build([bare, blank, readmeOnly, shortReadme], {
      details: [
        [3, { readme: { path: 'README.md', markdown: LONG_README } }],
        [4, { readme: { path: 'README.md', markdown: '# T\n\nToo short.' } }],
      ],
    });
    const by = (name: string) => catalog.projects.find((p) => p.name === name);
    expect(by('bare')).toMatchObject({
      description: null,
      primaryLanguage: null,
      languages: [],
      license: null,
      readme: null,
      documented: false,
      status: null,
      pushedAt: '2025-01-10T09:00:00Z',
    });
    expect(by('blank-desc')).toMatchObject({ description: null, documented: false });
    expect(by('readme-only')?.documented).toBe(true);
    expect(by('readme-only')?.readme?.excerpt).toMatch(/^This project has a real explanation/);
    expect(by('short-readme')).toMatchObject({ documented: false });
    expect(by('short-readme')?.readme?.excerpt).toBe('Too short.');
  });

  it('exclut les dépôts archivés, sauf ceux listés dans includeArchived', () => {
    const old = repo({ id: 1, name: 'Old-Thing', archived: true });
    const first = build([old]);
    expect(first.catalog.projects).toEqual([]);
    expect(first.excluded).toEqual([{ name: 'Old-Thing', reason: 'archivé' }]);

    const second = build([old], { overrides: { includeArchived: ['old-thing'] } });
    expect(second.catalog.projects[0]).toMatchObject({ name: 'Old-Thing', archived: true, status: 'archived' });
  });

  it('exclut forks, dépôts vides, privés, internes, d’un autre compte, le profil et le portfolio', () => {
    const { catalog, excluded } = build([
      repo({ id: 1, name: 'a-fork', fork: true }),
      repo({ id: 2, name: 'empty', size: 0 }),
      repo({ id: 3, name: 'private-flag', private: true, visibility: 'private' }),
      repo({ id: 4, name: 'internal', visibility: 'internal' }),
      repo({ id: 5, name: 'no-visibility', visibility: undefined }),
      repo({ id: 6, name: 'foreign', owner: { login: 'someone-else' } }),
      repo({ id: 7, name: 'clemntts' }),
      repo({ id: 8, name: 'Clem-Hub' }),
      repo({ id: 9, name: 'kept' }),
    ]);
    expect(names(catalog)).toEqual(['kept']);
    expect(Object.fromEntries(excluded.map((e) => [e.name, e.reason]))).toEqual({
      'a-fork': 'fork',
      empty: 'vide',
      'private-flag': 'non public',
      internal: 'non public',
      'no-visibility': 'non public',
      foreign: 'appartient à un autre compte',
      clemntts: 'dépôt de profil',
      'Clem-Hub': 'dépôt du portfolio',
    });
  });

  it('exclut via les surcharges (exclude, hidden) et via le topic portfolio-hidden', () => {
    const { catalog, excluded } = build(
      [
        repo({ id: 1, name: 'Secret-Lab' }),
        repo({ id: 2, name: 'hidden-by-override' }),
        repo({ id: 3, name: 'hidden-by-topic', topics: ['portfolio-hidden', 'portfolio-featured'] }),
        repo({ id: 4, name: 'visible' }),
      ],
      { overrides: { exclude: ['secret-lab'], projects: { 'hidden-by-override': { hidden: true, featured: true } } } },
    );
    expect(names(catalog)).toEqual(['visible']);
    expect(excluded.map((e) => e.reason)).toEqual([
      'exclu par les surcharges (exclude)',
      'masqué par les surcharges (hidden)',
      'topic portfolio-hidden',
    ]);
  });

  it('les exclusions priment sur tout : surcharge, métadonnées, topics, includeArchived', () => {
    const metadata: RepoMetadata = { schemaVersion: 1, featured: true, title: 'Look at me' };
    const { catalog } = build(
      [
        repo({ id: 1, name: 'a-fork', fork: true, topics: ['portfolio-featured'] }),
        repo({ id: 2, name: 'excluded', archived: true, topics: ['portfolio-featured'] }),
        repo({ id: 3, name: 'renamed-secret', topics: ['portfolio-featured'] }),
      ],
      {
        overrides: {
          exclude: ['excluded', 'old-secret-name'],
          includeArchived: ['excluded', 'a-fork'],
          projects: {
            'a-fork': { featured: true, hidden: false },
            excluded: { featured: true },
            // Dépôt renommé : l'exclusion visant son ancien nom le suit grâce au repoId.
            'old-secret-name': { repoId: 3, featured: true },
          },
        },
        details: [
          [1, { metadata }],
          [2, { metadata }],
          [3, { metadata }],
        ],
      },
    );
    expect(catalog.projects).toEqual([]);
  });
});

describe('priorité des sources', () => {
  const metadata: RepoMetadata = {
    schemaVersion: 1,
    featured: false,
    priority: 50,
    category: 'mobile',
    status: 'prototype',
    kind: 'experiment',
    title: 'Meta title',
    summary: { fr: 'Résumé méta', en: 'Meta summary' },
    stack: ['MetaStack'],
    demoUrl: 'https://meta.example.com',
    accentColor: '#111111',
  };
  const full = () =>
    repo({
      id: 1,
      name: 'layered',
      homepage: 'https://homepage.example.com',
      topics: ['portfolio-featured', 'portfolio-game', 'portfolio-experiment', 'web'],
    });

  it('niveau 4–6 : topics puis valeurs de repli', () => {
    const { catalog } = build([full(), repo({ id: 2, name: 'plain' })]);
    expect(catalog.projects.find((p) => p.name === 'layered')).toMatchObject({
      featured: true,
      category: 'game',
      kind: 'experiment',
      status: null,
      priority: 100,
      title: 'layered',
      demoUrl: 'https://homepage.example.com/',
      topics: ['web'],
    });
    expect(catalog.projects.find((p) => p.name === 'plain')).toMatchObject({
      featured: false,
      category: 'other',
      kind: 'personal',
      status: null,
      priority: 100,
    });
  });

  it('niveau 3 : les métadonnées du dépôt battent topics et données GitHub', () => {
    const { catalog } = build([full()], { details: [[1, { metadata, manifests: [{ path: 'Dockerfile', content: null }] }]] });
    expect(catalog.projects[0]).toMatchObject({
      featured: false,
      priority: 50,
      category: 'mobile',
      status: 'prototype',
      kind: 'experiment',
      title: 'Meta title',
      summary: { fr: 'Résumé méta', en: 'Meta summary' },
      demoUrl: 'https://meta.example.com/',
      accentColor: '#111111',
      stack: [
        { name: 'MetaStack', kind: 'core' },
        { name: 'Docker', kind: 'infra' },
      ],
    });
  });

  it('niveau 2 : les surcharges locales battent les métadonnées', () => {
    const { catalog } = build([full()], {
      overrides: {
        projects: {
          layered: {
            featured: true,
            priority: 3,
            category: 'data',
            status: 'active',
            kind: 'personal',
            title: 'Override title',
            summary: { fr: 'Résumé local' },
            stack: ['LocalStack'],
            demoUrl: 'https://override.example.com',
            cover: '/images/projects/layered/cover.webp',
            accentColor: '#222222',
            caseStudy: { fr: 'layered.fr' },
            demo: 'some-demo',
          },
        },
      },
      details: [[1, { metadata, cover: '/images/projects/synced/layered/cover.png' }]],
    });
    expect(catalog.projects[0]).toMatchObject({
      featured: true,
      priority: 3,
      category: 'data',
      status: 'active',
      kind: 'personal',
      title: 'Override title',
      // Fusion par langue : la surcharge gagne en français, les métadonnées complètent l'anglais.
      summary: { fr: 'Résumé local', en: 'Meta summary' },
      stack: [{ name: 'LocalStack', kind: 'core' }],
      demoUrl: 'https://override.example.com/',
      cover: '/images/projects/layered/cover.webp',
      accentColor: '#222222',
      localCaseStudy: { fr: 'layered.fr' },
      demo: 'some-demo',
    });
  });

  it('featured via topic, via surcharge, et surcharge qui le retire', () => {
    const { catalog } = build(
      [
        repo({ id: 1, name: 'by-topic', topics: ['portfolio-featured'] }),
        repo({ id: 2, name: 'by-override' }),
        repo({ id: 3, name: 'unfeatured', topics: ['portfolio-featured'] }),
      ],
      { overrides: { projects: { 'BY-OVERRIDE': { featured: true }, unfeatured: { featured: false } } } },
    );
    expect(Object.fromEntries(catalog.projects.map((p) => [p.name, p.featured]))).toEqual({
      'by-topic': true,
      'by-override': true,
      unfeatured: false,
    });
  });

  it('demoUrl : null en surcharge retire l’URL, même si GitHub ou les métadonnées en donnent une', () => {
    const { catalog } = build([full()], {
      overrides: { projects: { layered: { demoUrl: null } } },
      details: [[1, { metadata }]],
    });
    expect(catalog.projects[0]?.demoUrl).toBeNull();
  });
});

describe('URL de démo', () => {
  it('écarte le domaine retiré cnuttens.me, y compris en sous-domaine', () => {
    const { catalog } = build([
      repo({ id: 1, name: 'a', homepage: 'https://cnuttens.me/projects/a' }),
      repo({ id: 2, name: 'b', homepage: 'https://wiki.CNUTTENS.me' }),
      repo({ id: 3, name: 'c', homepage: 'https://notcnuttens.me/ok' }),
    ]);
    expect(Object.fromEntries(catalog.projects.map((p) => [p.name, p.demoUrl]))).toEqual({
      a: null,
      b: null,
      c: 'https://notcnuttens.me/ok',
    });
  });

  it('une métadonnée pointant sur le domaine retiré laisse la place à la page d’accueil GitHub', () => {
    const { catalog } = build([repo({ id: 1, name: 'a', homepage: 'https://good.example.com' })], {
      details: [[1, { metadata: { schemaVersion: 1, demoUrl: 'https://cnuttens.me/a' } }]],
    });
    expect(catalog.projects[0]?.demoUrl).toBe('https://good.example.com/');
  });

  it('n’accepte que des URL https bien formées', () => {
    expect(safeDemoUrl('https://example.com/x?y=1')).toBe('https://example.com/x?y=1');
    for (const bad of [
      null,
      undefined,
      '',
      '   ',
      'http://example.com',
      'javascript:alert(1)',
      'data:text/html,<script>1</script>',
      'example.com',
      '//example.com',
      'https://',
      'ftp://example.com',
      'https://user:pass@example.com',
      `https://example.com/${'a'.repeat(400)}`,
    ]) {
      expect(safeDemoUrl(bad), String(bad)).toBeNull();
    }
  });
});

describe('renommage et slugs', () => {
  const previous = (): Catalog => build([repo({ id: 42, name: 'MemStack' })]).catalog;

  it('suit un dépôt renommé par repoId : la surcharge s’applique et le slug ne bouge pas', () => {
    const { catalog, diff } = build([repo({ id: 42, name: 'memstack-app' }), repo({ id: 43, name: 'MemStack' })], {
      overrides: { projects: { MemStack: { repoId: 42, featured: true, title: 'MemStack' } } },
      previous: previous(),
    });
    const renamed = catalog.projects.find((p) => p.id === 42);
    expect(renamed).toMatchObject({
      name: 'memstack-app',
      slug: 'memstack',
      title: 'MemStack',
      featured: true,
      url: 'https://github.com/ClemNTTS/memstack-app',
    });
    // Le nouveau dépôt qui reprend l'ancien nom n'hérite pas de la surcharge.
    expect(catalog.projects.find((p) => p.id === 43)).toMatchObject({ featured: false, slug: 'memstack-2' });
    expect(diff.renamed).toEqual([{ from: 'MemStack', to: 'memstack-app' }]);
    expect(diff.added).toEqual(['MemStack']);
    expect(diff.removed).toEqual([]);
  });

  it('retombe sur le nom (insensible à la casse) quand le repoId ne correspond à aucun dépôt', () => {
    const { catalog } = build([repo({ id: 7, name: 'memstack' })], {
      overrides: { projects: { MemStack: { repoId: 999_999, featured: true } } },
    });
    expect(catalog.projects[0]).toMatchObject({ featured: true, slug: 'memstack' });
  });

  it('respecte le slug imposé et garantit l’unicité', () => {
    const plan = planCatalog({
      repos: [
        repo({ id: 1, name: 'My Repo' }),
        repo({ id: 2, name: 'my.repo' }),
        repo({ id: 3, name: 'other' }),
        repo({ id: 4, name: 'fourth' }),
        repo({ id: 5, name: '___' }),
      ],
      overrides: overridesOf({ projects: { other: { slug: 'my-repo' }, fourth: { slug: 'my-repo' } } }),
    });
    const slugs = Object.fromEntries(plan.included.map((p) => [p.repo.name, p.slug]));
    expect(slugs).toEqual({ other: 'my-repo', fourth: 'my-repo-2', 'My Repo': 'my-repo-3', 'my.repo': 'my-repo-4', ___: 'repo-5' });
    expect(new Set(Object.values(slugs)).size).toBe(5);
    expect(plan.warnings).toHaveLength(1);
  });

  it('slugify produit toujours un slug conforme', () => {
    expect(slugify('Élan Vital_2.0')).toBe('elan-vital-2-0');
    expect(slugify('--Weird--Name--')).toBe('weird-name');
    expect(slugify('a'.repeat(120))).toHaveLength(61);
    expect(slugify('日本語')).toBe('');
  });
});

describe('tri, écart et texte', () => {
  it('trie par featured, priorité puis date de push', () => {
    const { catalog } = build(
      [
        repo({ id: 1, name: 'old', pushed_at: '2024-01-01T00:00:00Z' }),
        repo({ id: 2, name: 'recent', pushed_at: '2026-05-01T00:00:00Z' }),
        repo({ id: 3, name: 'prio', pushed_at: '2023-01-01T00:00:00Z' }),
        repo({ id: 4, name: 'star-b', pushed_at: '2022-01-01T00:00:00Z', topics: ['portfolio-featured'] }),
        repo({ id: 5, name: 'star-a', pushed_at: '2021-01-01T00:00:00Z' }),
      ],
      { overrides: { projects: { prio: { priority: 10 }, 'star-a': { featured: true, priority: 1 } } } },
    );
    expect(names(catalog)).toEqual(['star-a', 'star-b', 'prio', 'recent', 'old']);
  });

  it('un dépôt qui n’est plus public disparaît d’un catalogue précédemment non vide', () => {
    const before = build([repo({ id: 1, name: 'stays' }), repo({ id: 2, name: 'goes-private' }), repo({ id: 3, name: 'deleted' })]).catalog;
    const { catalog, diff } = build(
      [repo({ id: 1, name: 'stays' }), repo({ id: 2, name: 'goes-private', private: true, visibility: 'private' })],
      { previous: before },
    );
    expect(names(catalog)).toEqual(['stays']);
    expect(diff.removed.sort()).toEqual(['deleted', 'goes-private']);
    expect(diff.added).toEqual([]);
  });

  it('normalise et tronque la description', () => {
    expect(cleanDescription('  multi\n\tline   text ')).toBe('multi line text');
    expect(cleanDescription(null)).toBeNull();
    const long = cleanDescription('word '.repeat(200));
    expect(long?.length).toBeLessThanOrEqual(300);
    expect(long?.endsWith('…')).toBe(true);
  });

  it('assainit README et étude de cas distante, et reporte les avertissements', () => {
    const { catalog, warnings } = build([repo({ id: 1, name: 'evil' })], {
      details: [
        [
          1,
          {
            readme: { path: 'README.md', markdown: fixture('readme-malicious.md') },
            caseStudy: { fr: { path: '.portfolio/case.fr.md', markdown: '# Étude\n\n<script>alert(1)</script>\n\nTexte [lien](./autre.md)' } },
            warnings: ['image introuvable : .portfolio/x.png'],
            manifests: [{ path: 'package.json', content: '{broken' }],
          },
        ],
      ],
    });
    const project = catalog.projects[0];
    expect(project?.readme?.html).not.toMatch(/<script|<img|<iframe|javascript:|onerror|style=/i);
    expect(project?.remoteCaseStudy).toEqual({
      fr: '<h3>Étude</h3>\n<p>Texte <a href="https://github.com/ClemNTTS/evil/blob/main/.portfolio/autre.md" rel="noopener noreferrer nofollow">lien</a></p>',
    });
    // Le texte du README n'est qu'une donnée : il ne change aucun champ.
    expect(project).toMatchObject({ featured: false, priority: 100 });
    expect(warnings).toEqual(['evil : image introuvable : .portfolio/x.png', 'evil : manifeste illisible ignoré : package.json']);
  });
});
