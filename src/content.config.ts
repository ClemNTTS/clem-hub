import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';

/**
 * Études de cas locales : `content/case-studies/<id>.md`.
 * L'identifiant (nom de fichier sans extension) est référencé depuis `content/projects.overrides.json`.
 */
const caseStudies = defineCollection({
  loader: glob({ pattern: '*.md', base: './content/case-studies' }),
});

export const collections = { caseStudies };
