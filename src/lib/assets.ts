/** Vérifie, au build, qu'un fichier de `public/` existe : évite tout lien vers un fichier absent. */
import { existsSync } from 'node:fs';
import { join } from 'node:path';

export function publicFileExists(path: string): boolean {
  return existsSync(join(process.cwd(), 'public', path));
}
