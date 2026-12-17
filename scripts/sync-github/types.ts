import { z } from 'zod';
import type { RepoMetadata } from '../../src/lib/projects/schema';

/**
 * Sous-ensemble de la réponse `GET /users/{owner}/repos` réellement utilisé.
 * La réponse est validée : une forme inattendue fait échouer la synchronisation
 * plutôt que de produire un catalogue faux.
 */
export const GhRepoSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1).max(200),
  owner: z.object({ login: z.string().min(1) }),
  private: z.boolean(),
  /** Absent sur de très vieilles réponses : traité alors comme « non public ». */
  visibility: z.string().optional(),
  fork: z.boolean(),
  archived: z.boolean().default(false),
  size: z.number().default(0),
  description: z.string().nullable().default(null),
  homepage: z.string().nullable().default(null),
  topics: z.array(z.string()).default([]),
  language: z.string().nullable().default(null),
  default_branch: z.string().min(1).default('main'),
  created_at: z.string(),
  pushed_at: z.string().nullable().default(null),
  stargazers_count: z.number().int().min(0).default(0),
  forks_count: z.number().int().min(0).default(0),
  license: z
    .object({ spdx_id: z.string().nullable().default(null), name: z.string().nullable().default(null) })
    .nullable()
    .default(null),
});
export type GhRepo = z.infer<typeof GhRepoSchema>;

export const GhTreeSchema = z.object({
  truncated: z.boolean().default(false),
  tree: z.array(
    z.object({
      path: z.string(),
      type: z.string(),
      mode: z.string().default(''),
      size: z.number().optional(),
    }),
  ),
});
export interface TreeEntry {
  path: string;
  /** Taille en octets (blobs uniquement). */
  size: number;
}

/** Fichier de manifeste : `content` est `null` quand seule la présence du fichier compte. */
export interface ManifestFile {
  path: string;
  content: string | null;
}

/** Image distante déjà téléchargée et vérifiée, en attente d'écriture sur disque. */
export interface PendingAsset {
  /** Chemin public, ex. `/images/projects/synced/<slug>/cover.webp`. */
  publicPath: string;
  bytes: Uint8Array;
}

/** Tout ce qui a été lu dans un dépôt. Donnée NON fiable, jamais exécutée. */
export interface RepoDetails {
  /** Octets par langage (API languages). */
  languages: Record<string, number>;
  readme: { path: string; markdown: string } | null;
  manifests: ManifestFile[];
  /** `.portfolio/project.json` déjà validé, ou `null` (absent ou invalide). */
  metadata: RepoMetadata | null;
  cover: string | null;
  gallery: string[];
  caseStudy: { fr?: { path: string; markdown: string }; en?: { path: string; markdown: string } };
  assets: PendingAsset[];
  warnings: string[];
}

export const emptyDetails = (): RepoDetails => ({
  languages: {},
  readme: null,
  manifests: [],
  metadata: null,
  cover: null,
  gallery: [],
  caseStudy: {},
  assets: [],
  warnings: [],
});
