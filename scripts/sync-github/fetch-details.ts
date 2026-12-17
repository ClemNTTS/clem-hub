/**
 * Lecture du contenu utile d'un dépôt : langages, arbre, README, manifestes, métadonnées
 * `.portfolio/` et fichiers qu'elles référencent.
 *
 * Deux natures d'échec :
 *  - pièce facultative absente ou invalide (404, JSON faux, image corrompue, fichier trop gros)
 *    → avertissement, le dépôt reste publié sans cette pièce ;
 *  - panne (réseau, 5xx persistant, limite de débit) → l'erreur remonte et annule toute la
 *    synchronisation, pour ne jamais écrire un catalogue silencieusement incomplet.
 */
import { RepoMetadataSchema, type RepoMetadata } from '../../src/lib/projects/schema';
import { LIMITS, METADATA_PATH, SYNCED_PUBLIC_PREFIX } from './config';
import { selectManifests } from './detect-stack';
import { ResponseTooLargeError, type GitHubClient } from './github-client';
import { emptyDetails, type GhRepo, type RepoDetails, type TreeEntry } from './types';

type ImageType = 'png' | 'jpg' | 'webp' | 'avif';

const startsWith = (bytes: Uint8Array, signature: readonly number[], offset = 0) =>
  bytes.length >= offset + signature.length && signature.every((byte, i) => bytes[offset + i] === byte);

const ascii = (bytes: Uint8Array, start: number, end: number) =>
  String.fromCharCode(...bytes.subarray(start, end));

/** Type réel d'une image d'après ses octets de signature, ou `null` si ce n'en est pas une. */
export function sniffImage(bytes: Uint8Array): ImageType | null {
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'jpg';
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WEBP') return 'webp';
  if (bytes.length >= 12 && ascii(bytes, 4, 8) === 'ftyp' && ['avif', 'avis'].includes(ascii(bytes, 8, 12))) {
    return 'avif';
  }
  return null;
}

function extensionType(path: string): ImageType | null {
  const ext = /\.([A-Za-z0-9]+)$/.exec(path)?.[1]?.toLowerCase();
  if (ext === 'png' || ext === 'webp' || ext === 'avif') return ext;
  if (ext === 'jpg' || ext === 'jpeg') return 'jpg';
  return null;
}

/** Valide le texte de `.portfolio/project.json`. Tout écart au schéma invalide le fichier entier. */
export function parseRepoMetadata(raw: string): { metadata: RepoMetadata | null; error: string | null } {
  let json: unknown;
  try {
    json = JSON.parse(raw.replace(/^﻿/, ''));
  } catch {
    return { metadata: null, error: 'JSON invalide' };
  }
  const parsed = RepoMetadataSchema.safeParse(json);
  if (parsed.success) return { metadata: parsed.data, error: null };
  // Seuls les noms de champs fautifs sont rapportés, jamais leur contenu (donnée non fiable).
  const fields = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0] ?? '(racine)')))];
  return { metadata: null, error: `schéma non respecté (${fields.slice(0, 6).join(', ')})` };
}

const README_NAME = /^readme(\.(md|markdown|mdown))?$/i;
const README_DIRS = ['', '.github/', 'docs/'];

/** README au sens de GitHub : à la racine, sinon dans `.github/`, sinon dans `docs/`. */
function findReadme(entries: readonly TreeEntry[]): TreeEntry | null {
  for (const dir of README_DIRS) {
    const found = entries
      .filter((e) => e.path.startsWith(dir) && README_NAME.test(e.path.slice(dir.length)))
      .sort((a, b) => (a.path < b.path ? -1 : 1));
    const preferred = found.find((e) => /\.md$/i.test(e.path)) ?? found[0];
    if (preferred) return preferred;
  }
  return null;
}

export async function fetchRepoDetails(client: GitHubClient, repo: GhRepo, slug: string): Promise<RepoDetails> {
  const details = emptyDetails();
  const ref = repo.default_branch;
  const warn = (message: string) => details.warnings.push(message);

  details.languages = await client.getLanguages(repo.name);
  const tree = await client.getTree(repo.name, ref);
  if (tree.truncated) warn('arbre du dépôt tronqué par GitHub : certains fichiers ont pu être ignorés');
  const byPath = new Map(tree.entries.map((entry) => [entry.path, entry]));

  /** Lit un fichier texte présent dans l'arbre ; `null` + avertissement s'il est absent ou trop gros. */
  const readText = async (path: string, label: string): Promise<string | null> => {
    const entry = byPath.get(path);
    if (!entry) {
      warn(`${label} introuvable : ${path}`);
      return null;
    }
    if (entry.size > LIMITS.textBytes) {
      warn(`${label} trop volumineux, ignoré : ${path}`);
      return null;
    }
    try {
      const text = await client.getFileText(repo.name, path, ref);
      if (text === null) warn(`${label} introuvable (404) : ${path}`);
      return text;
    } catch (error) {
      if (!(error instanceof ResponseTooLargeError)) throw error;
      warn(`${label} trop volumineux, ignoré : ${path}`);
      return null;
    }
  };

  const readmeEntry = findReadme(tree.entries);
  if (readmeEntry) {
    const markdown = await readText(readmeEntry.path, 'README');
    if (markdown !== null) details.readme = { path: readmeEntry.path, markdown };
  }

  for (const manifest of selectManifests(tree.entries)) {
    const content = manifest.fetch ? await readText(manifest.path, 'manifeste') : null;
    details.manifests.push({ path: manifest.path, content });
  }

  if (!byPath.has(METADATA_PATH)) return details;
  const raw = await readText(METADATA_PATH, 'métadonnées');
  if (raw === null) return details;
  const { metadata, error } = parseRepoMetadata(raw);
  if (!metadata) {
    warn(`${METADATA_PATH} ignoré : ${error ?? 'invalide'}`);
    return details;
  }
  details.metadata = metadata;

  /** Télécharge une image référencée par les métadonnées et vérifie qu'elle en est bien une. */
  const readImage = async (path: string, fileBase: string): Promise<string | null> => {
    const entry = byPath.get(path);
    const expected = extensionType(path);
    if (!entry || expected === null) {
      warn(`image introuvable : ${path}`);
      return null;
    }
    if (entry.size > LIMITS.imageBytes) {
      warn(`image trop volumineuse, ignorée : ${path}`);
      return null;
    }
    let bytes: Uint8Array | null;
    try {
      bytes = await client.getFileBytes(repo.name, path, ref, LIMITS.imageBytes);
    } catch (error) {
      if (!(error instanceof ResponseTooLargeError)) throw error;
      warn(`image trop volumineuse, ignorée : ${path}`);
      return null;
    }
    if (bytes === null) {
      warn(`image introuvable (404) : ${path}`);
      return null;
    }
    if (sniffImage(bytes) !== expected) {
      warn(`image invalide (signature incohérente avec l'extension), ignorée : ${path}`);
      return null;
    }
    // Nom de fichier local imposé : rien du chemin distant ne se retrouve sur le disque.
    const publicPath = `${SYNCED_PUBLIC_PREFIX}/${slug}/${fileBase}.${expected}`;
    details.assets.push({ publicPath, bytes });
    return publicPath;
  };

  if (metadata.cover) details.cover = await readImage(metadata.cover, 'cover');
  let index = 0;
  for (const path of metadata.gallery ?? []) {
    index++;
    const publicPath = await readImage(path, `gallery-${String(index).padStart(2, '0')}`);
    if (publicPath) details.gallery.push(publicPath);
  }
  for (const lang of ['fr', 'en'] as const) {
    const path = metadata.caseStudy?.[lang];
    if (!path) continue;
    const markdown = await readText(path, 'étude de cas');
    if (markdown !== null) details.caseStudy[lang] = { path, markdown };
  }
  return details;
}
