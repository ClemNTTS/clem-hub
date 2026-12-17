/**
 * Famille de courbes paramétriques — la signature graphique du site.
 *
 * Chaque « mode » est une fonction pure (u, s, t, aspect) → point normalisé dans [0,1]² :
 *   u : indice de la ligne dans le faisceau (0..1)
 *   s : position le long de la ligne (0..1)
 *   t : temps en secondes
 * Le même code sert au canvas animé (navigateur) et au SVG statique généré au build
 * (repli sans JavaScript, image de partage, favicon).
 */
export const MODES = ['ribbon', 'cycles', 'converge', 'lanes', 'horizon', 'rosette'] as const;
export type Mode = (typeof MODES)[number];

export interface Point {
  x: number;
  y: number;
}

type Shape = (u: number, s: number, t: number, aspect: number, out: Point) => void;

const TAU = Math.PI * 2;
const smooth = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** Accueil : un ruban qui se vrille — les lignes se croisent là où le cosinus s'annule. */
const ribbon: Shape = (u, s, t, _a, out) => {
  const spine = 0.56 - 0.2 * Math.sin(Math.PI * (s * 1.15 - 0.1)) + 0.05 * Math.sin(TAU * s + t * 0.11);
  const width = 0.3 * Math.cos(TAU * (0.85 * s) + 0.9 + t * 0.13);
  const ripple = 0.035 * Math.sin(TAU * (1.6 * s + u * 0.55) + t * 0.21);
  out.x = 0.3 + 0.82 * s;
  out.y = spine + (u - 0.5) * width + ripple;
};

/** MemStack : des cycles dont l'écart grandit, comme les intervalles de révision. */
const cycles: Shape = (u, s, t, aspect, out) => {
  const r = 0.05 + 0.4 * Math.pow(u, 1.7);
  const theta = TAU * s + t * 0.08 * (1.2 - u) + u * 2.4;
  const wobble = 1 + 0.025 * Math.sin(3 * theta + u * 9 + t * 0.3);
  out.x = 0.74 + (r * wobble * Math.cos(theta)) / aspect;
  out.y = 0.5 + r * wobble * Math.sin(theta);
};

/** MailPilot : des flux dispersés qui convergent vers un seul dossier. */
const converge: Shape = (u, s, t, _a, out) => {
  const k = smooth(0.05, 0.68, s);
  const spread = (u - 0.5) * (0.82 * (1 - k) + 0.018);
  const wave = 0.03 * Math.sin(TAU * (1.4 * s + u * 2.7) + t * 0.25) * (1 - k);
  out.x = -0.02 + 1.04 * s;
  out.y = 0.52 + spread + wave;
};

/** Expérience : des trajectoires qui changent de palier, étape après étape. */
const lanes: Shape = (u, s, t, _a, out) => {
  const step1 = 0.11 * Math.tanh((s - 0.33) * 9) * Math.sin(u * 8.5 + 0.4);
  const step2 = 0.09 * Math.tanh((s - 0.68) * 11) * Math.cos(u * 5.2);
  const drift = 0.012 * Math.sin(TAU * (s * 2 + u) + t * 0.2);
  out.x = -0.02 + 1.04 * s;
  out.y = 0.5 + (u - 0.5) * 0.46 + step1 + step2 + drift;
};

/** À propos : une ligne d'horizon calme, qui accompagne la chronologie. */
const horizon: Shape = (u, s, t, _a, out) => {
  const swell = 0.06 * Math.sin(TAU * (1.1 * s + u * 0.5) + t * 0.16) * Math.sin(Math.PI * s);
  out.x = -0.02 + 1.04 * s;
  out.y = 0.8 + (u - 0.5) * 0.2 * (0.4 + 0.6 * Math.sin(Math.PI * s)) + swell;
};

/** Contact : une rosace — toutes les lignes reviennent au même centre. */
const rosette: Shape = (u, s, t, aspect, out) => {
  const theta = TAU * s;
  const phi = u * Math.PI + t * 0.04;
  const rx = 0.36;
  const ry = 0.1 + 0.05 * Math.sin(u * TAU);
  const ex = rx * Math.cos(theta);
  const ey = ry * Math.sin(theta);
  out.x = 0.5 + (ex * Math.cos(phi) - ey * Math.sin(phi)) / aspect;
  out.y = 0.52 + ex * Math.sin(phi) + ey * Math.cos(phi);
};

export const SHAPES: Record<Mode, Shape> = { ribbon, cycles, converge, lanes, horizon, rosette };

export function isMode(value: string | null | undefined): value is Mode {
  return !!value && (MODES as readonly string[]).includes(value);
}

/**
 * Chemins SVG statiques d'un mode (rendu serveur, sans dépendance au DOM).
 * Les coordonnées sont exprimées dans une viewBox `0 0 width height`.
 */
export function staticPaths(
  mode: Mode,
  opts: { width: number; height: number; lines?: number; segments?: number; t?: number },
): string[] {
  const { width, height, lines = 26, segments = 80, t = 0 } = opts;
  const aspect = width / height;
  const p: Point = { x: 0, y: 0 };
  const paths: string[] = [];
  for (let i = 0; i < lines; i++) {
    const u = lines === 1 ? 0.5 : i / (lines - 1);
    let d = '';
    for (let j = 0; j <= segments; j++) {
      SHAPES[mode](u, j / segments, t, aspect, p);
      d += `${j === 0 ? 'M' : 'L'}${(p.x * width).toFixed(1)} ${(p.y * height).toFixed(1)}`;
    }
    paths.push(d);
  }
  return paths;
}
