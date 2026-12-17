/** Accès typé au catalogue généré par `npm run sync` et petites fonctions de présentation. */
import raw from '@/data/projects.generated.json';
import type { Lang } from '@/config/site';
import type { Mode } from '@/lib/curves/shapes';
import { CatalogSchema, type Project, type StackItem } from './schema';

export const catalog = CatalogSchema.parse(raw);
export const projects: Project[] = catalog.projects;
export const featuredProjects = projects.filter((p) => p.featured);
/** Projets disposant d'une fiche détaillée (les dépôts peu documentés n'en ont pas). */
export const detailedProjects = projects.filter((p) => p.documented || p.featured);

export function getProject(slug: string): Project | undefined {
  return projects.find((p) => p.slug === slug);
}

/** Résumé dans la langue demandée, sinon dans l'autre langue (signalée), sinon description GitHub. */
export function summaryOf(p: Project, lang: Lang): { text: string | null; lang: Lang | null } {
  const other: Lang = lang === 'fr' ? 'en' : 'fr';
  if (p.summary[lang]) return { text: p.summary[lang] ?? null, lang };
  if (p.summary[other]) return { text: p.summary[other] ?? null, lang: other };
  const fallback = p.description ?? p.readme?.excerpt ?? null;
  return { text: fallback, lang: null };
}

const MODE_BY_CATEGORY: Partial<Record<Project['category'], Mode>> = {
  learning: 'cycles',
  automation: 'converge',
  ai: 'converge',
  game: 'rosette',
  data: 'lanes',
};

export function curveModeOf(p: Project): Mode {
  return MODE_BY_CATEGORY[p.category] ?? 'horizon';
}

export function stackByKind(p: Project): Record<StackItem['kind'], string[]> {
  const out: Record<StackItem['kind'], string[]> = { core: [], infra: [], tooling: [] };
  for (const item of p.stack) out[item.kind].push(item.name);
  return out;
}

/** Technologies présentes dans le catalogue → nombre de projets (alimente filtres et palette). */
export function techCounts(): Array<{ name: string; count: number }> {
  const counts = new Map<string, number>();
  for (const p of projects)
    for (const s of p.stack) if (s.kind !== 'tooling') counts.set(s.name, (counts.get(s.name) ?? 0) + 1);
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export function relatedTo(p: Project, max = 2): Project[] {
  const pool = detailedProjects.filter((o) => o.id !== p.id);
  const score = (o: Project) =>
    (o.category === p.category ? 3 : 0) +
    o.stack.filter((s) => p.stack.some((x) => x.name === s.name)).length +
    (o.featured ? 1 : 0);
  return pool.sort((a, b) => score(b) - score(a)).slice(0, max);
}
