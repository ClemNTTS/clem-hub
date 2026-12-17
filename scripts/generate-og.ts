/**
 * Génère les images de partage (1200×630) et les icônes PNG à partir des mêmes courbes que le site.
 * À relancer à la main (`npm run og`) quand l'identité ou les projets phares changent ;
 * les fichiers produits sont versionnés dans `public/`.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { staticPaths, type Mode } from '../src/lib/curves/shapes';

const out = join(process.cwd(), 'public');
mkdirSync(join(out, 'og'), { recursive: true });
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function card(opts: { title: string; kicker: string; line: string; mode: Mode; accent?: string }) {
  const accent = opts.accent ?? '#82e5cb';
  const paths = staticPaths(opts.mode, { width: 1200, height: 630, lines: 30, segments: 110, t: 2 })
    .map((d, i) => `<path d="${d}" opacity="${(0.12 + 0.4 * Math.sin((Math.PI * i) / 29) ** 1.5).toFixed(2)}"/>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#0c252e"/><stop offset=".55" stop-color="#0c252e" stop-opacity=".88"/><stop offset="1" stop-color="#0c252e" stop-opacity="0"/></linearGradient></defs>
  <rect width="1200" height="630" fill="#0c252e"/>
  <g fill="none" stroke="${accent}" stroke-width="1.3">${paths}</g>
  <rect width="1200" height="630" fill="url(#g)"/>
  <text x="80" y="118" font-family="Consolas, 'DejaVu Sans Mono', monospace" font-size="24" letter-spacing="3" fill="#8aa5a3">${esc(opts.kicker.toUpperCase())}</text>
  <text x="76" y="330" font-family="Georgia, 'Times New Roman', serif" font-size="${opts.title.length > 12 ? 112 : 136}" fill="#eaf2ef">${esc(opts.title)}</text>
  <text x="80" y="410" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-size="44" fill="${accent}">${esc(opts.line)}</text>
  <text x="80" y="556" font-family="'Segoe UI', 'DejaVu Sans', sans-serif" font-size="26" fill="#b4c8c5">clem-hub.fr</text>
</svg>`;
}

const cards: Record<string, Parameters<typeof card>[0]> = {
  default: { title: 'Clément Nuttens', kicker: 'Développeur Full Stack · Rouen', line: 'IA appliquée & automatisation', mode: 'ribbon' },
  'default-en': { title: 'Clément Nuttens', kicker: 'Full Stack Developer · Rouen, France', line: 'Applied AI & Automation', mode: 'ribbon' },
  memstack: { title: 'MemStack', kicker: 'Projet · Clément Nuttens', line: 'Leçons courtes & répétition espacée', mode: 'cycles' },
  mailpilot: { title: 'MailPilot', kicker: 'Projet · Clément Nuttens', line: 'Des e-mails aux dossiers métier', mode: 'converge', accent: '#f2c078' },
  'elden-chill': { title: 'Elden Chill', kicker: 'Projet · Clément Nuttens', line: 'Un RPG incrémental dans le navigateur', mode: 'rosette', accent: '#d9b26a' },
};

for (const [name, opts] of Object.entries(cards)) {
  await sharp(Buffer.from(card(opts))).png({ compressionLevel: 9, palette: true, colours: 128 }).toFile(join(out, 'og', `${name}.png`));
  console.log(`og/${name}.png`);
}
const icon = readFileSync(join(out, 'favicon.svg'));
await sharp(icon, { density: 300 }).resize(64, 64).png().toFile(join(out, 'favicon.png'));
await sharp(icon, { density: 600 }).resize(180, 180).png().toFile(join(out, 'apple-touch-icon.png'));
console.log('icônes générées');
