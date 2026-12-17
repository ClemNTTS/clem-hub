/**
 * Table des technologies reconnues par la détection de stack.
 *
 * Une ligne = une technologie affichée. Pour en ajouter une : ajouter une ligne.
 * - `kind` : `core` (ce avec quoi le projet est construit), `infra` (services, hébergement, CI),
 *   `tooling` (qualité, tests, build).
 * - `npm`, `python`, `cargo`, `go` : noms exacts de paquets (Python : nom normalisé PEP 503,
 *   minuscules et tirets ; Go : préfixe du chemin de module).
 * - `image` : nom d'image Docker sans registre ni tag (docker-compose).
 * - `files` : fichiers dont la seule présence suffit (chemin testé sans son dossier parent,
 *   sauf motif contenant un `/`).
 *
 * L'ordre des lignes fixe l'ordre d'affichage au sein d'un même `kind`.
 * Une dépendance absente de cette table n'est jamais affichée.
 */
import type { StackKind } from '../../src/lib/projects/schema';

export interface StackRule {
  name: string;
  kind: StackKind;
  npm?: readonly string[];
  python?: readonly string[];
  cargo?: readonly string[];
  go?: readonly string[];
  image?: readonly string[];
  files?: readonly RegExp[];
}

export const STACK_RULES: readonly StackRule[] = [
  // ── Frameworks applicatifs ────────────────────────────────────────────────
  { name: 'Next.js', kind: 'core', npm: ['next'], files: [/^next\.config\.(js|cjs|mjs|ts)$/] },
  { name: 'Astro', kind: 'core', npm: ['astro'], files: [/^astro\.config\.(js|cjs|mjs|ts)$/] },
  { name: 'Nuxt', kind: 'core', npm: ['nuxt'], files: [/^nuxt\.config\.(js|mjs|ts)$/] },
  { name: 'SvelteKit', kind: 'core', npm: ['@sveltejs/kit'] },
  { name: 'Remix', kind: 'core', npm: ['@remix-run/react', '@remix-run/node'] },
  { name: 'React', kind: 'core', npm: ['react'] },
  { name: 'Preact', kind: 'core', npm: ['preact'] },
  { name: 'Vue', kind: 'core', npm: ['vue'] },
  { name: 'Svelte', kind: 'core', npm: ['svelte'], files: [/^svelte\.config\.(js|cjs|mjs|ts)$/] },
  { name: 'Angular', kind: 'core', npm: ['@angular/core'], files: [/^angular\.json$/] },
  { name: 'SolidJS', kind: 'core', npm: ['solid-js'] },
  { name: 'React Native', kind: 'core', npm: ['react-native'] },
  { name: 'Expo', kind: 'core', npm: ['expo'] },
  { name: 'Electron', kind: 'core', npm: ['electron'] },
  { name: 'Tauri', kind: 'core', npm: ['@tauri-apps/api'], cargo: ['tauri'] },
  { name: 'VitePress', kind: 'core', npm: ['vitepress'] },
  { name: 'Docusaurus', kind: 'core', npm: ['@docusaurus/core'] },
  { name: 'Express', kind: 'core', npm: ['express'] },
  { name: 'Fastify', kind: 'core', npm: ['fastify'] },
  { name: 'NestJS', kind: 'core', npm: ['@nestjs/core'] },
  { name: 'Hono', kind: 'core', npm: ['hono'] },
  { name: 'FastAPI', kind: 'core', python: ['fastapi'] },
  { name: 'Django', kind: 'core', python: ['django'] },
  { name: 'Flask', kind: 'core', python: ['flask'] },
  { name: 'Streamlit', kind: 'core', python: ['streamlit'] },
  { name: 'Axum', kind: 'core', cargo: ['axum'] },
  { name: 'Actix Web', kind: 'core', cargo: ['actix-web'] },
  { name: 'Tokio', kind: 'core', cargo: ['tokio'] },
  { name: 'Bevy', kind: 'core', cargo: ['bevy'] },
  { name: 'Gin', kind: 'core', go: ['github.com/gin-gonic/gin'] },
  { name: 'Echo', kind: 'core', go: ['github.com/labstack/echo'] },
  { name: 'Fiber', kind: 'core', go: ['github.com/gofiber/fiber'] },

  // ── Interface, état, rendu ────────────────────────────────────────────────
  { name: 'Tailwind CSS', kind: 'core', npm: ['tailwindcss'], files: [/^tailwind\.config\.(js|cjs|mjs|ts)$/] },
  { name: 'Radix UI', kind: 'core', npm: ['radix-ui', '@radix-ui/react-slot', '@radix-ui/react-dialog'] },
  { name: 'TanStack Query', kind: 'core', npm: ['@tanstack/react-query'] },
  { name: 'Redux', kind: 'core', npm: ['@reduxjs/toolkit', 'redux'] },
  { name: 'Zustand', kind: 'core', npm: ['zustand'] },
  { name: 'Three.js', kind: 'core', npm: ['three'] },
  { name: 'Phaser', kind: 'core', npm: ['phaser'] },
  { name: 'PixiJS', kind: 'core', npm: ['pixi.js'] },
  { name: 'D3', kind: 'core', npm: ['d3'] },

  // ── Tâches, données, validation ───────────────────────────────────────────
  { name: 'Celery', kind: 'core', python: ['celery'] },
  { name: 'SQLAlchemy', kind: 'core', python: ['sqlalchemy', 'sqlmodel'] },
  { name: 'Alembic', kind: 'core', python: ['alembic'] },
  { name: 'Pydantic', kind: 'core', python: ['pydantic', 'pydantic-settings'] },
  { name: 'Prisma', kind: 'core', npm: ['prisma', '@prisma/client'] },
  { name: 'Drizzle', kind: 'core', npm: ['drizzle-orm'] },
  { name: 'Zod', kind: 'core', npm: ['zod'] },
  { name: 'tRPC', kind: 'core', npm: ['@trpc/server'] },
  { name: 'GraphQL', kind: 'core', npm: ['graphql'], python: ['strawberry-graphql', 'graphene'] },
  { name: 'Socket.IO', kind: 'core', npm: ['socket.io', 'socket.io-client'], python: ['python-socketio'] },
  { name: 'Stripe', kind: 'core', npm: ['stripe', '@stripe/stripe-js'], python: ['stripe'] },
  { name: 'SQLx', kind: 'core', cargo: ['sqlx'] },
  { name: 'Serde', kind: 'core', cargo: ['serde'] },
  { name: 'GORM', kind: 'core', go: ['gorm.io/gorm'] },

  // ── IA et science des données ─────────────────────────────────────────────
  { name: 'Mistral', kind: 'core', npm: ['@mistralai/mistralai'], python: ['mistralai'] },
  { name: 'OpenAI', kind: 'core', npm: ['openai'], python: ['openai'] },
  { name: 'Anthropic', kind: 'core', npm: ['@anthropic-ai/sdk'], python: ['anthropic'] },
  { name: 'LangChain', kind: 'core', npm: ['langchain', '@langchain/core'], python: ['langchain', 'langchain-core'] },
  { name: 'LlamaIndex', kind: 'core', npm: ['llamaindex'], python: ['llama-index'] },
  { name: 'Hugging Face Transformers', kind: 'core', python: ['transformers'] },
  { name: 'PyTorch', kind: 'core', python: ['torch'] },
  { name: 'TensorFlow', kind: 'core', python: ['tensorflow'], npm: ['@tensorflow/tfjs'] },
  { name: 'scikit-learn', kind: 'core', python: ['scikit-learn'] },
  { name: 'XGBoost', kind: 'core', python: ['xgboost'] },
  { name: 'pandas', kind: 'core', python: ['pandas'] },
  { name: 'NumPy', kind: 'core', python: ['numpy'] },
  { name: 'Polars', kind: 'core', python: ['polars'], cargo: ['polars'] },
  { name: 'Matplotlib', kind: 'core', python: ['matplotlib'] },
  { name: 'Jupyter', kind: 'core', python: ['jupyter', 'jupyterlab', 'notebook'] },

  // ── Infrastructure, services, hébergement ─────────────────────────────────
  {
    name: 'PostgreSQL',
    kind: 'infra',
    npm: ['pg', 'postgres'],
    python: ['psycopg', 'psycopg2', 'psycopg2-binary', 'asyncpg'],
    go: ['github.com/jackc/pgx', 'github.com/lib/pq'],
    image: ['postgres', 'bitnami/postgresql'],
  },
  { name: 'pgvector', kind: 'infra', npm: ['pgvector'], python: ['pgvector'], image: ['pgvector/pgvector', 'ankane/pgvector'] },
  {
    name: 'Redis',
    kind: 'infra',
    npm: ['redis', 'ioredis'],
    python: ['redis'],
    go: ['github.com/redis/go-redis'],
    image: ['redis', 'bitnami/redis', 'redis/redis-stack'],
  },
  { name: 'MongoDB', kind: 'infra', npm: ['mongodb', 'mongoose'], python: ['pymongo', 'motor'], image: ['mongo'] },
  { name: 'MySQL', kind: 'infra', npm: ['mysql2'], python: ['pymysql', 'mysqlclient'], image: ['mysql', 'mariadb'] },
  { name: 'SQLite', kind: 'infra', npm: ['better-sqlite3', 'sqlite3'], python: ['aiosqlite'], cargo: ['rusqlite'] },
  { name: 'RabbitMQ', kind: 'infra', npm: ['amqplib'], python: ['pika'], image: ['rabbitmq'] },
  { name: 'Qdrant', kind: 'infra', npm: ['@qdrant/js-client-rest'], python: ['qdrant-client'], image: ['qdrant/qdrant'] },
  { name: 'Elasticsearch', kind: 'infra', npm: ['@elastic/elasticsearch'], python: ['elasticsearch'], image: ['elasticsearch'] },
  { name: 'MinIO', kind: 'infra', npm: ['minio'], python: ['minio'], image: ['minio/minio'] },
  { name: 'Nginx', kind: 'infra', image: ['nginx'], files: [/^nginx\.conf$/] },
  { name: 'Traefik', kind: 'infra', image: ['traefik'] },
  { name: 'Caddy', kind: 'infra', image: ['caddy'], files: [/^Caddyfile$/] },
  { name: 'Firebase', kind: 'infra', npm: ['firebase', 'firebase-admin'], python: ['firebase-admin'], files: [/^firebase\.json$/] },
  { name: 'Supabase', kind: 'infra', npm: ['@supabase/supabase-js'], python: ['supabase'] },
  {
    name: 'Docker',
    kind: 'infra',
    files: [/^Dockerfile(\..+)?$/, /^(docker-)?compose(\.[\w-]+)?\.ya?ml$/],
  },
  { name: 'GitHub Actions', kind: 'infra', files: [/^\.github\/workflows\/[^/]+\.ya?ml$/] },
  { name: 'Vercel', kind: 'infra', files: [/^vercel\.json$/] },
  { name: 'Netlify', kind: 'infra', files: [/^netlify\.toml$/] },
  { name: 'Cloudflare Workers', kind: 'infra', npm: ['wrangler'], files: [/^wrangler\.(toml|jsonc?)$/] },
  { name: 'Fly.io', kind: 'infra', files: [/^fly\.toml$/] },
  { name: 'Render', kind: 'infra', files: [/^render\.ya?ml$/] },
  { name: 'Terraform', kind: 'infra', files: [/^main\.tf$/] },

  // ── Outillage ─────────────────────────────────────────────────────────────
  { name: 'TypeScript', kind: 'tooling', npm: ['typescript'], files: [/^tsconfig\.json$/] },
  { name: 'Vite', kind: 'tooling', npm: ['vite'], files: [/^vite\.config\.(js|cjs|mjs|ts|mts)$/] },
  { name: 'Webpack', kind: 'tooling', npm: ['webpack'], files: [/^webpack\.config\.(js|cjs|mjs|ts)$/] },
  { name: 'esbuild', kind: 'tooling', npm: ['esbuild'] },
  { name: 'Turborepo', kind: 'tooling', npm: ['turbo'], files: [/^turbo\.json$/] },
  { name: 'Vitest', kind: 'tooling', npm: ['vitest'], files: [/^vitest\.config\.(js|cjs|mjs|ts|mts)$/] },
  { name: 'Jest', kind: 'tooling', npm: ['jest'], files: [/^jest\.config\.(js|cjs|mjs|ts|json)$/] },
  { name: 'Playwright', kind: 'tooling', npm: ['@playwright/test', 'playwright'], python: ['playwright'], files: [/^playwright\.config\.(js|mjs|ts)$/] },
  { name: 'Cypress', kind: 'tooling', npm: ['cypress'] },
  { name: 'Testing Library', kind: 'tooling', npm: ['@testing-library/react', '@testing-library/dom'] },
  { name: 'Storybook', kind: 'tooling', npm: ['storybook'] },
  { name: 'ESLint', kind: 'tooling', npm: ['eslint'], files: [/^eslint\.config\.(js|cjs|mjs|ts)$/, /^\.eslintrc(\..+)?$/] },
  { name: 'Prettier', kind: 'tooling', npm: ['prettier'], files: [/^\.prettierrc(\..+)?$/, /^prettier\.config\.(js|cjs|mjs)$/] },
  { name: 'Biome', kind: 'tooling', npm: ['@biomejs/biome'], files: [/^biome\.jsonc?$/] },
  { name: 'pytest', kind: 'tooling', python: ['pytest'], files: [/^pytest\.ini$/, /^conftest\.py$/] },
  { name: 'Ruff', kind: 'tooling', python: ['ruff'], files: [/^\.?ruff\.toml$/] },
  { name: 'mypy', kind: 'tooling', python: ['mypy'], files: [/^mypy\.ini$/] },
  { name: 'Black', kind: 'tooling', python: ['black'] },
  { name: 'uv', kind: 'tooling', files: [/^uv\.lock$/] },
  { name: 'Poetry', kind: 'tooling', files: [/^poetry\.lock$/] },
  { name: 'pnpm', kind: 'tooling', files: [/^pnpm-lock\.yaml$/] },
  { name: 'Bun', kind: 'tooling', files: [/^bun\.lockb?$/] },
];

/** Sections de `pyproject.toml` dont la présence révèle un outil configuré. */
export const PYPROJECT_TOOL_SECTIONS: Readonly<Record<string, string>> = {
  ruff: 'Ruff',
  pytest: 'pytest',
  mypy: 'mypy',
  black: 'Black',
};

/** Fichiers de manifeste dont le contenu est lu (nom de fichier exact, insensible à rien). */
export const MANIFEST_BASENAMES: readonly RegExp[] = [
  /^package\.json$/,
  /^pyproject\.toml$/,
  /^requirements(-dev|-test)?\.txt$/,
  /^Cargo\.toml$/,
  /^go\.mod$/,
  /^(docker-)?compose(\.[\w-]+)?\.ya?ml$/,
];

/** Dossiers jamais explorés pour la détection. */
export const IGNORED_DIRS: ReadonlySet<string> = new Set([
  'node_modules',
  'vendor',
  'dist',
  'build',
  'out',
  'target',
  '.git',
  '.venv',
  'venv',
  'fixtures',
  '__fixtures__',
  'testdata',
  'test',
  'tests',
  '__tests__',
  'e2e',
  'examples',
]);

/** Profondeur maximale (nombre de dossiers parents) d'un manifeste pris en compte. */
export const MAX_MANIFEST_DEPTH = 2;
