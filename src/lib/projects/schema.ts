/**
 * Contrat de données du catalogue de projets.
 *
 * Trois schémas, trois origines :
 *  - RepoMetadataSchema : `.portfolio/project.json`, facultatif, dans chaque dépôt (donnée NON fiable).
 *  - OverridesFileSchema : `content/projects.overrides.json`, local au portfolio (donnée fiable).
 *  - CatalogSchema : `src/data/projects.generated.json`, produit par `npm run sync`, lu par le site.
 *
 * Priorité de fusion (du plus fort au plus faible) :
 *  1. confidentialité / exclusions  2. surcharges locales  3. métadonnées du dépôt
 *  4. topics GitHub  5. données GitHub + README  6. valeurs de repli
 */
import { z } from 'zod';

export const CATEGORIES = [
  'product',
  'ai',
  'automation',
  'learning',
  'game',
  'mobile',
  'data',
  'tooling',
  'other',
] as const;
export const STATUSES = ['active', 'maintained', 'paused', 'prototype', 'archived'] as const;
export const KINDS = ['personal', 'experiment'] as const;
export const STACK_KINDS = ['core', 'tooling', 'infra'] as const;

export type Category = (typeof CATEGORIES)[number];
export type Status = (typeof STATUSES)[number];
export type Kind = (typeof KINDS)[number];
export type StackKind = (typeof STACK_KINDS)[number];

/** Topics GitHub reconnus par le portfolio (convention documentée dans docs/github-sync.md). */
export const PORTFOLIO_TOPICS = {
  featured: 'portfolio-featured',
  hidden: 'portfolio-hidden',
  experiment: 'portfolio-experiment',
  game: 'portfolio-game',
  ai: 'portfolio-ai',
  mobile: 'portfolio-mobile',
  automation: 'portfolio-automation',
  learning: 'portfolio-learning',
} as const;

const shortText = (max: number) => z.string().trim().min(1).max(max);
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const httpsUrl = z
  .string()
  .max(300)
  .refine((v) => {
    try {
      return new URL(v).protocol === 'https:';
    } catch {
      return false;
    }
  }, 'URL https attendue');

export const LocalizedSchema = z
  .object({ fr: shortText(600).optional(), en: shortText(600).optional() })
  .strict();
export type Localized = z.infer<typeof LocalizedSchema>;

/** Chemin relatif confiné à `.portfolio/`, sans remontée ni caractères exotiques. */
const portfolioPath = (ext: RegExp) =>
  z
    .string()
    .max(120)
    .regex(/^\.portfolio\/[A-Za-z0-9][A-Za-z0-9._\-/]*$/)
    .refine((p) => !p.includes('..') && !p.includes('//'), 'chemin invalide')
    .refine((p) => ext.test(p), 'extension non autorisée');

const IMAGE_EXT = /\.(webp|avif|png|jpe?g)$/i;
const MD_EXT = /\.md$/i;

/** `.portfolio/project.json` — lu dans un dépôt distant, donc validé strictement. */
export const RepoMetadataSchema = z
  .object({
    schemaVersion: z.literal(1),
    featured: z.boolean().optional(),
    priority: z.number().int().min(0).max(999).optional(),
    category: z.enum(CATEGORIES).optional(),
    status: z.enum(STATUSES).optional(),
    kind: z.enum(KINDS).optional(),
    title: shortText(80).optional(),
    summary: LocalizedSchema.optional(),
    stack: z.array(shortText(40)).max(20).optional(),
    demoUrl: httpsUrl.optional(),
    cover: portfolioPath(IMAGE_EXT).optional(),
    gallery: z.array(portfolioPath(IMAGE_EXT)).max(8).optional(),
    accentColor: hexColor.optional(),
    caseStudy: z
      .object({ fr: portfolioPath(MD_EXT).optional(), en: portfolioPath(MD_EXT).optional() })
      .strict()
      .optional(),
  })
  .strict();
export type RepoMetadata = z.infer<typeof RepoMetadataSchema>;

/** Surcharge locale d'un projet, indexée par nom de dépôt dans le fichier d'overrides. */
export const OverrideSchema = z
  .object({
    /** Identifiant GitHub stable : permet de suivre un dépôt renommé. */
    repoId: z.number().int().positive().optional(),
    hidden: z.boolean().optional(),
    featured: z.boolean().optional(),
    priority: z.number().int().min(0).max(999).optional(),
    /** Fige l'URL du projet sur le site, même si le dépôt est renommé. */
    slug: z
      .string()
      .regex(/^[a-z0-9][a-z0-9-]{0,60}$/)
      .optional(),
    title: shortText(80).optional(),
    category: z.enum(CATEGORIES).optional(),
    status: z.enum(STATUSES).optional(),
    kind: z.enum(KINDS).optional(),
    summary: LocalizedSchema.optional(),
    stack: z.array(shortText(40)).max(20).optional(),
    /** `null` retire explicitement l'URL de démo déclarée sur GitHub. */
    demoUrl: httpsUrl.nullable().optional(),
    /** Chemin dans `public/`, ex. `/images/projects/memstack/cover.webp`. */
    cover: z
      .string()
      .regex(/^\/images\/[A-Za-z0-9._\-/]+\.(webp|avif|png|jpe?g)$/)
      .optional(),
    accentColor: hexColor.optional(),
    /** Identifiants d'études de cas locales (`content/case-studies/<id>.md`). */
    caseStudy: z
      .object({ fr: shortText(80).optional(), en: shortText(80).optional() })
      .strict()
      .optional(),
    /** Identifiant d'une démo interactive enregistrée dans `src/components/demos/registry.ts`. */
    demo: shortText(40).optional(),
  })
  .strict();
export type Override = z.infer<typeof OverrideSchema>;

export const OverridesFileSchema = z
  .object({
    schemaVersion: z.literal(1),
    /** Dépôts jamais publiés, quel que soit leur contenu (priorité absolue). */
    exclude: z.array(shortText(100)).default([]),
    /** Dépôts archivés à afficher malgré la règle par défaut. */
    includeArchived: z.array(shortText(100)).default([]),
    projects: z.record(z.string(), OverrideSchema).default({}),
  })
  .strict();
export type OverridesFile = z.infer<typeof OverridesFileSchema>;

export const StackItemSchema = z.object({
  name: z.string().min(1).max(40),
  kind: z.enum(STACK_KINDS),
});
export type StackItem = z.infer<typeof StackItemSchema>;

export const ProjectSchema = z.object({
  id: z.number().int().positive(),
  /** Nom du dépôt GitHub (casse d'origine). */
  name: z.string().min(1),
  slug: z.string().regex(/^[a-z0-9][a-z0-9-]{0,60}$/),
  title: z.string().min(1).max(80),
  url: z.url(),
  demoUrl: z.url().nullable(),
  /** Description GitHub brute, nettoyée et tronquée. */
  description: z.string().max(300).nullable(),
  /** Résumés éditoriaux ; absents si aucune source n'en fournit. */
  summary: z.object({ fr: z.string().optional(), en: z.string().optional() }),
  category: z.enum(CATEGORIES),
  kind: z.enum(KINDS),
  /** `null` tant que le statut n'est pas déclaré explicitement (jamais deviné). */
  status: z.enum(STATUSES).nullable(),
  featured: z.boolean(),
  priority: z.number().int(),
  /** Topics GitHub hors convention `portfolio-*`. */
  topics: z.array(z.string()),
  primaryLanguage: z.string().nullable(),
  /** Répartition des langages, `share` entre 0 et 1, triée par part décroissante. */
  languages: z.array(z.object({ name: z.string(), share: z.number().min(0).max(1) })),
  stack: z.array(StackItemSchema),
  createdAt: z.string(),
  pushedAt: z.string(),
  stars: z.number().int().min(0),
  forks: z.number().int().min(0),
  license: z.string().nullable(),
  archived: z.boolean(),
  /** `false` : dépôt peu documenté, listé en secondaire sans fiche détaillée. */
  documented: z.boolean(),
  readme: z
    .object({
      /** HTML déjà assaini (liste blanche stricte) — seul HTML distant autorisé à l'affichage. */
      html: z.string(),
      excerpt: z.string().nullable(),
      truncated: z.boolean(),
    })
    .nullable(),
  cover: z.string().nullable(),
  gallery: z.array(z.string()),
  accentColor: z.string().nullable(),
  /** Études de cas locales (ids de collection). */
  localCaseStudy: z.object({ fr: z.string().optional(), en: z.string().optional() }).nullable(),
  /** Études de cas distantes, HTML assaini. */
  remoteCaseStudy: z.object({ fr: z.string().optional(), en: z.string().optional() }).nullable(),
  demo: z.string().nullable(),
});
export type Project = z.infer<typeof ProjectSchema>;

export const CatalogSchema = z.object({
  schemaVersion: z.literal(1),
  generatedAt: z.string(),
  owner: z.string(),
  projects: z.array(ProjectSchema),
});
export type Catalog = z.infer<typeof CatalogSchema>;
