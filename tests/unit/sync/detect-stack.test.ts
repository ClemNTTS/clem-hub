import { describe, expect, it } from 'vitest';
import { detectStack, selectManifests } from '../../../scripts/sync-github/detect-stack';
import { STACK_RULES } from '../../../scripts/sync-github/stack-rules';
import { fixture } from './helpers';

const entry = (path: string, size = 100) => ({ path, size });

describe('selectManifests', () => {
  it('ne retient que les manifestes connus, à profondeur ≤ 2, hors dossiers ignorés', () => {
    const selected = selectManifests([
      entry('package.json'),
      entry('apps/web/package.json'),
      entry('apps/web/deep/package.json'),
      entry('node_modules/react/package.json'),
      entry('vendor/x/Cargo.toml'),
      entry('dist/package.json'),
      entry('tests/fixtures/package.json'),
      entry('.env'),
      entry('.env.production'),
      entry('backend/.env'),
      entry('secrets.json'),
      entry('id_rsa'),
      entry('src/index.ts'),
      entry('Dockerfile'),
      entry('.github/workflows/ci.yml'),
      entry('vite.config.ts'),
      entry('backend/pyproject.toml'),
      entry('backend/requirements.txt'),
      entry('docker-compose.yml'),
      entry('huge/package.json', 10_000_000),
    ]);

    const fetched = selected.filter((s) => s.fetch).map((s) => s.path);
    const present = selected.filter((s) => !s.fetch).map((s) => s.path);
    expect(fetched).toEqual([
      'docker-compose.yml',
      'package.json',
      'backend/pyproject.toml',
      'backend/requirements.txt',
      'apps/web/package.json',
    ]);
    expect(present).toEqual(['Dockerfile', 'vite.config.ts', 'huge/package.json', '.github/workflows/ci.yml']);
    expect(selected.some((s) => s.path.includes('.env') || s.path.includes('secret') || s.path.includes('id_rsa'))).toBe(false);
  });

  it('borne le nombre de manifestes lus', () => {
    const many = Array.from({ length: 40 }, (_, i) => entry(`pkg${String(i).padStart(2, '0')}/package.json`));
    expect(selectManifests(many).filter((s) => s.fetch)).toHaveLength(12);
  });
});

describe('detectStack', () => {
  it('distingue dépendances, devDependencies et infra, et ignore les paquets inconnus', () => {
    const { stack, warnings } = detectStack({
      manifests: [
        { path: 'package.json', content: fixture('web-app.package.json') },
        { path: 'Dockerfile', content: null },
        { path: '.github/workflows/ci.yml', content: null },
      ],
    });
    expect(warnings).toEqual([]);
    expect(stack).toEqual([
      { name: 'Next.js', kind: 'core' },
      { name: 'React', kind: 'core' },
      { name: 'Redis', kind: 'infra' },
      { name: 'Docker', kind: 'infra' },
      { name: 'GitHub Actions', kind: 'infra' },
      // zod est connu comme « core » mais déclaré en devDependencies : outillage.
      { name: 'Zod', kind: 'tooling' },
      { name: 'TypeScript', kind: 'tooling' },
      { name: 'Vitest', kind: 'tooling' },
    ]);
    const names = stack.map((s) => s.name.toLowerCase());
    for (const unknown of ['left-pad', 'some-unknown-internal-lib', 'obscure-dev-tool']) expect(names).not.toContain(unknown);
  });

  it('lit pyproject.toml et docker-compose sans rien exécuter', () => {
    const { stack } = detectStack({
      manifests: [
        { path: 'pyproject.toml', content: fixture('api.pyproject.toml') },
        { path: 'docker-compose.yml', content: fixture('docker-compose.yml') },
      ],
    });
    expect(stack).toEqual([
      { name: 'FastAPI', kind: 'core' },
      { name: 'Celery', kind: 'core' },
      { name: 'SQLAlchemy', kind: 'core' },
      { name: 'Pydantic', kind: 'core' },
      { name: 'Mistral', kind: 'core' },
      { name: 'scikit-learn', kind: 'core' },
      { name: 'pandas', kind: 'core' },
      { name: 'pgvector', kind: 'infra' },
      { name: 'Redis', kind: 'infra' },
      { name: 'Docker', kind: 'infra' },
      { name: 'pytest', kind: 'tooling' },
      { name: 'Ruff', kind: 'tooling' },
      { name: 'mypy', kind: 'tooling' },
    ]);
  });

  it('lit requirements.txt, Cargo.toml et go.mod', () => {
    const { stack } = detectStack({
      manifests: [
        { path: 'requirements.txt', content: 'Flask==3.0\n# comment\n-r other.txt\nhttps://evil.example/pkg.whl\nnumpy>=2 ; python_version > "3.10"\nunknownpkg\n' },
        { path: 'requirements-dev.txt', content: 'pandas\npytest\n' },
        { path: 'Cargo.toml', content: '[dependencies]\naxum = "0.8"\nmystery = "1"\n[dev-dependencies]\ntokio = { version = "1" }\n' },
        { path: 'go.mod', content: 'module x\n\ngo 1.24\n\nrequire (\n\tgithub.com/gin-gonic/gin v1.10.0\n\tgithub.com/redis/go-redis/v9 v9.7.0\n\tgorm.io/gorm v1.25.0 // indirect\n)\n' },
      ],
    });
    expect(stack).toEqual([
      { name: 'Flask', kind: 'core' },
      { name: 'Axum', kind: 'core' },
      { name: 'Gin', kind: 'core' },
      { name: 'NumPy', kind: 'core' },
      { name: 'Redis', kind: 'infra' },
      { name: 'Tokio', kind: 'tooling' },
      { name: 'pandas', kind: 'tooling' },
      { name: 'pytest', kind: 'tooling' },
    ]);
  });

  it('reconnaît les fichiers de configuration par leur seule présence', () => {
    const { stack } = detectStack({
      manifests: ['astro.config.mjs', 'tailwind.config.ts', 'firebase.json', 'biome.json', 'vite.config.ts', 'next.config.js', 'compose.yaml'].map(
        (path) => ({ path, content: null }),
      ),
    });
    expect(stack.map((s) => s.name)).toEqual(['Next.js', 'Astro', 'Tailwind CSS', 'Firebase', 'Docker', 'Vite', 'Biome']);
  });

  it('place la stack explicite en tête, en core, puis complète par la détection', () => {
    const { stack } = detectStack({
      manifests: [{ path: 'package.json', content: fixture('web-app.package.json') }],
      explicit: ['Rust', 'react', 'Rust'],
    });
    expect(stack.slice(0, 3)).toEqual([
      { name: 'Rust', kind: 'core' },
      { name: 'react', kind: 'core' },
      { name: 'Next.js', kind: 'core' },
    ]);
    expect(stack.filter((s) => s.name.toLowerCase() === 'react')).toHaveLength(1);
  });

  it('dédoublonne et plafonne la liste', () => {
    const deps = Object.fromEntries(STACK_RULES.flatMap((rule) => rule.npm ?? []).map((name) => [name, '*']));
    const { stack } = detectStack({ manifests: [{ path: 'package.json', content: JSON.stringify({ dependencies: deps }) }] });
    expect(stack).toHaveLength(14);
    expect(new Set(stack.map((s) => s.name)).size).toBe(14);
  });

  it('survit à un manifeste illisible ou piégé', () => {
    const { stack, warnings } = detectStack({
      manifests: [
        { path: 'package.json', content: '{ not json' },
        { path: 'pyproject.toml', content: '[project\nbroken' },
        { path: 'docker-compose.yml', content: 'services: [unclosed' },
        { path: 'web/package.json', content: '{"dependencies": {"__proto__": "1", "constructor": "1", "react": "1"}, "devDependencies": "nope"}' },
      ],
    });
    expect(warnings).toHaveLength(3);
    expect(stack).toEqual([
      { name: 'React', kind: 'core' },
      { name: 'Docker', kind: 'infra' },
    ]);
  });

  it('chaque règle a un nom unique et affichable', () => {
    const names = STACK_RULES.map((rule) => rule.name.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
    for (const rule of STACK_RULES) expect(rule.name.length).toBeLessThanOrEqual(40);
  });
});
