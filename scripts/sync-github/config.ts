/**
 * Constantes de la synchronisation GitHub.
 * Tout ce qui borne le comportement réseau ou la surface d'attaque est ici, pas dispersé dans le code.
 */

export const OWNER = 'ClemNTTS';
/** Dépôt du portfolio lui-même : jamais listé. */
export const SELF_REPO = 'clem-hub';
/** Domaines retirés : toute URL de démo pointant dessus est écartée. */
export const RETIRED_HOSTS = ['cnuttens.me'] as const;

export const API_BASE = 'https://api.github.com';
export const API_VERSION = '2022-11-28';
export const USER_AGENT = 'portfolio-sync';

export const LIMITS = {
  /** Délai maximal par requête. */
  timeoutMs: 15_000,
  /** Tentatives supplémentaires sur erreur réseau ou 5xx. */
  maxRetries: 3,
  backoffMs: 500,
  /** Pages de dépôts (100 par page). */
  maxPages: 30,
  /** Réponses JSON de l'API (liste, langages). */
  jsonBytes: 2 * 1024 * 1024,
  /** Arbre git récursif : peut être volumineux sur un gros dépôt. */
  treeBytes: 8 * 1024 * 1024,
  /** Fichiers texte (README, manifestes, métadonnées, études de cas). */
  textBytes: 512 * 1024,
  /** Images de couverture / galerie. */
  imageBytes: 1536 * 1024,
  /** Source Markdown réellement convertie. */
  readmeSourceChars: 60_000,
  /** Manifestes lus par dépôt. */
  maxManifests: 12,
  /** Entrées de stack affichées. */
  maxStack: 14,
  /** Dépôts détaillés en parallèle. */
  concurrency: 4,
} as const;

export const METADATA_PATH = '.portfolio/project.json';
export const SYNCED_PUBLIC_PREFIX = '/images/projects/synced';

export const DEFAULT_PRIORITY = 100;
export const DESCRIPTION_MAX = 300;
export const EXCERPT_MAX = 280;
export const DOCUMENTED_MIN_EXCERPT = 80;
