/** Valide la sortie du build : pages attendues, liens internes, absence de secrets et de résidus. */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { CatalogSchema } from '../../src/lib/projects/schema';

const dist = join(process.cwd(), 'dist');
const base = (process.env.BASE_PATH ?? '/').replace(/\/$/, '');
const errors: string[] = [];
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });

const catalog = CatalogSchema.parse(JSON.parse(readFileSync('src/data/projects.generated.json', 'utf8')));
const expected = ['index.html', 'en/index.html', 'projects/index.html', 'en/projects/index.html', '404.html', 'robots.txt', 'sitemap-index.xml', 'favicon.svg'];
for (const p of catalog.projects.filter((x) => x.documented || x.featured))
  expected.push(`projects/${p.slug}/index.html`, `en/projects/${p.slug}/index.html`);
for (const file of expected) if (!existsSync(join(dist, file))) errors.push(`fichier manquant : ${file}`);

const FORBIDDEN: Array<[RegExp, string]> = [
  [/gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}/, 'jeton GitHub'],
  [/sk-[A-Za-z0-9_-]{30,}/, 'clé d’API'],
  [/lorem ipsum/i, 'texte de remplissage'],
  [/cnuttens\.me/i, 'ancien domaine'],
  [/https?:\/\/localhost[:/]/, 'URL locale'],
];
const files = existsSync(dist) ? walk(dist) : [];
if (!files.length) errors.push('dist/ est vide : lancer `npm run build` avant');
for (const file of files.filter((f) => /\.(html|js|css|json|xml|txt)$/.test(f))) {
  const text = readFileSync(file, 'utf8');
  for (const [re, label] of FORBIDDEN) if (re.test(text)) errors.push(`${label} dans ${file.slice(dist.length + 1)}`);
  if (!file.endsWith('.html')) continue;
  for (const m of text.matchAll(/\s(?:href|src)="(\/[^"#?]*)/g)) {
    let path = m[1]!;
    if (path.startsWith('//')) continue;
    if (base && path.startsWith(base)) path = path.slice(base.length) || '/';
    const target = join(dist, decodeURIComponent(path));
    if (!existsSync(target) || (statSync(target).isDirectory() && !existsSync(join(target, 'index.html'))))
      errors.push(`lien interne cassé : ${m[1]} (dans ${file.slice(dist.length + 1)})`);
  }
}

if (errors.length) {
  [...new Set(errors)].forEach((e) => console.error(`✖ ${e}`));
  process.exit(1);
}
console.log(`✔ sortie valide (${files.length} fichiers)`);
