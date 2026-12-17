/**
 * `npm run sync` — synchronise le catalogue de projets depuis l'API GitHub.
 *
 *   --dry-run      n'écrit rien, affiche seulement le résultat
 *   --allow-empty  autorise le remplacement d'un catalogue non vide par un catalogue vide
 *
 * Variable d'environnement facultative : GITHUB_TOKEN (jamais affichée).
 * Voir docs/github-sync.md.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GitHubApiError, NetworkError, RateLimitError } from './github-client';
import { runSync, SyncError } from './run';

const KNOWN_FLAGS = new Set(['--dry-run', '--allow-empty']);

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const unknown = args.filter((arg) => !KNOWN_FLAGS.has(arg));
  if (unknown.length > 0) {
    console.error(`Option inconnue : ${unknown.join(' ')}\nUsage : npm run sync -- [--dry-run] [--allow-empty]`);
    process.exitCode = 2;
    return;
  }

  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  try {
    await runSync({
      catalogPath: path.join(root, 'src', 'data', 'projects.generated.json'),
      overridesPath: path.join(root, 'content', 'projects.overrides.json'),
      publicDir: path.join(root, 'public'),
      token: process.env.GITHUB_TOKEN,
      dryRun: args.includes('--dry-run'),
      allowEmpty: args.includes('--allow-empty'),
      log: (line) => console.log(line),
    });
  } catch (error) {
    const kind =
      error instanceof RateLimitError
        ? 'limite de débit'
        : error instanceof NetworkError
          ? 'réseau'
          : error instanceof GitHubApiError
            ? 'API GitHub'
            : error instanceof SyncError
              ? 'synchronisation'
              : 'erreur inattendue';
    // Uniquement le message : ni pile, ni réponse brute, ni en-têtes.
    console.error(`Échec (${kind}) : ${error instanceof Error ? error.message : String(error)}`);
    console.error('Le catalogue existant n’a pas été modifié.');
    process.exitCode = 1;
  }
}

await main();
