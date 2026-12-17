/** Valide les contenus avant le build : surcharges, catalogue, études de cas, démos, statut. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { site, status } from '../../src/config/site';
import { CatalogSchema, OverridesFileSchema } from '../../src/lib/projects/schema';

const root = process.cwd();
const DEMOS = ['spaced-repetition', 'mail-case', 'doc-pipeline', 'talk-to-data'];
const errors: string[] = [];
const warnings: string[] = [];
const json = (path: string) => JSON.parse(readFileSync(join(root, path), 'utf8'));

const overrides = OverridesFileSchema.safeParse(json('content/projects.overrides.json'));
if (!overrides.success) errors.push(`projects.overrides.json invalide : ${overrides.error.message}`);

const catalog = CatalogSchema.safeParse(json('src/data/projects.generated.json'));
if (!catalog.success) errors.push(`projects.generated.json invalide : ${catalog.error.message}`);
else {
  const slugs = new Set<string>();
  for (const p of catalog.data.projects) {
    if (slugs.has(p.slug)) errors.push(`slug en double : ${p.slug}`);
    slugs.add(p.slug);
    for (const id of Object.values(p.localCaseStudy ?? {}))
      if (id && !existsSync(join(root, 'content/case-studies', `${id}.md`)))
        errors.push(`${p.name} : étude de cas introuvable (content/case-studies/${id}.md)`);
    if (p.demo && !DEMOS.includes(p.demo)) errors.push(`${p.name} : démo inconnue « ${p.demo} »`);
    if (p.cover && !existsSync(join(root, 'public', p.cover))) errors.push(`${p.name} : image absente (${p.cover})`);
  }
  if (catalog.data.projects.length === 0) errors.push('catalogue vide');
}

if (status?.expiresAt && Number.isNaN(Date.parse(status.expiresAt)))
  errors.push(`status.expiresAt invalide : ${status.expiresAt}`);
if (!existsSync(join(root, 'public', site.cv.fr)))
  warnings.push(`CV absent (public${site.cv.fr}) : les boutons CV ne seront pas affichés`);

warnings.forEach((w) => console.warn(`⚠ ${w}`));
if (errors.length) {
  errors.forEach((e) => console.error(`✖ ${e}`));
  process.exit(1);
}
console.log('✔ contenus valides');
