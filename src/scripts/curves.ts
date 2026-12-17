/**
 * Rendu animé des courbes (Canvas 2D).
 *
 * Canvas 2D plutôt que WebGL : ~3 000 segments par image suffisent, sans shader ni
 * bibliothèque 3D à télécharger. Garde-fous : pause onglet masqué, 30 i/s sur écrans
 * tactiles, densité de pixels plafonnée, nombre de lignes réduit si l'appareil peine,
 * image fixe si `prefers-reduced-motion`.
 */
import { MODES, SHAPES, isMode, type Mode, type Point } from '@/lib/curves/shapes';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const coarse = window.matchMedia('(pointer: coarse)');

class CurveField {
  private ctx: CanvasRenderingContext2D;
  private weights: Record<Mode, number>;
  private target: Mode = 'ribbon';
  private intensity = 1;
  private targetIntensity = 1;
  private width = 0;
  private height = 0;
  private dpr = 1;
  private lines = 30;
  private segments = 96;
  private raf = 0;
  private last = 0;
  private time = 0;
  private slowFrames = 0;
  private pointer = { x: -9999, y: -9999, tx: -9999, ty: -9999, active: false };
  private observer: IntersectionObserver | null = null;
  private p: Point = { x: 0, y: 0 };
  private q: Point = { x: 0, y: 0 };

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) throw new Error('canvas 2d indisponible');
    this.ctx = ctx;
    this.weights = Object.fromEntries(MODES.map((m) => [m, m === 'ribbon' ? 1 : 0])) as Record<
      Mode,
      number
    >;
    this.resize();
    window.addEventListener('resize', () => this.resize(), { passive: true });
    window.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType === 'touch') return;
        this.pointer.tx = e.clientX;
        this.pointer.ty = e.clientY;
        if (!this.pointer.active) {
          this.pointer.x = e.clientX;
          this.pointer.y = e.clientY;
          this.pointer.active = true;
        }
      },
      { passive: true },
    );
    document.addEventListener('visibilitychange', () => this.schedule());
    reduced.addEventListener('change', () => this.schedule());
    this.schedule();
  }

  /** (Re)branche l'observation des sections après chaque navigation. */
  bind() {
    this.observer?.disconnect();
    const sections = [...document.querySelectorAll<HTMLElement>('[data-curve]')];
    const apply = (el: HTMLElement) => {
      const mode = el.dataset.curve;
      if (isMode(mode)) this.target = mode;
      this.targetIntensity = Number(el.dataset.curveIntensity ?? 1);
      this.schedule();
    };
    if (sections[0]) apply(sections[0]);
    // Une section devient active quand elle traverse le milieu de la fenêtre.
    this.observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) apply(entry.target as HTMLElement);
      },
      { rootMargin: '-45% 0px -45% 0px' },
    );
    sections.forEach((s) => this.observer?.observe(s));
  }

  private resize() {
    const mobile = window.innerWidth < 760;
    this.dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.lines = mobile ? 18 : 30;
    this.segments = mobile ? 64 : 96;
    this.schedule();
  }

  private settled() {
    return (
      Math.abs(this.intensity - this.targetIntensity) < 0.004 &&
      MODES.every((m) => Math.abs(this.weights[m] - (m === this.target ? 1 : 0)) < 0.004)
    );
  }

  private schedule() {
    cancelAnimationFrame(this.raf);
    if (document.hidden) return;
    if (reduced.matches) {
      // Mouvement réduit : on saute à l'état final et on dessine une seule image.
      for (const m of MODES) this.weights[m] = m === this.target ? 1 : 0;
      this.intensity = this.targetIntensity;
      this.draw();
      return;
    }
    this.last = 0;
    this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const minDelta = coarse.matches || this.width < 760 ? 30 : 0; // ~30 i/s sur tactile et petit écran
    if (this.last && now - this.last < minDelta) return;
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0.016;
    this.last = now;
    this.time += dt;

    const ease = 1 - Math.exp(-dt * 2.6);
    for (const m of MODES) this.weights[m] += ((m === this.target ? 1 : 0) - this.weights[m]) * ease;
    this.intensity += (this.targetIntensity - this.intensity) * ease;
    const pe = 1 - Math.exp(-dt * 7);
    this.pointer.x += (this.pointer.tx - this.pointer.x) * pe;
    this.pointer.y += (this.pointer.ty - this.pointer.y) * pe;

    const start = performance.now();
    this.draw();
    // Adaptation au matériel : si le dessin dépasse le budget, on allège le faisceau.
    if (performance.now() - start > 9) {
      if (++this.slowFrames > 20 && this.lines > 12) {
        this.lines -= 4;
        this.slowFrames = 0;
      }
    } else if (this.slowFrames > 0) this.slowFrames--;
  };

  private draw() {
    const { ctx, width: w, height: h, dpr, lines, segments, p, q } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (this.intensity < 0.01) return;

    // Sur écran étroit, on resserre la figure vers le centre pour qu'elle reste lisible.
    const aspect = Math.max(w / h, 0.75);
    const active = MODES.filter((m) => this.weights[m] > 0.003);
    const total = active.reduce((sum, m) => sum + this.weights[m], 0) || 1;
    const px = this.pointer.x;
    const py = this.pointer.y;
    const usePointer = this.pointer.active && !reduced.matches;
    const sigma = 150;

    ctx.lineWidth = 1;
    ctx.lineJoin = 'round';
    for (let i = 0; i < lines; i++) {
      const u = lines === 1 ? 0.5 : i / (lines - 1);
      // Les lignes du cœur du faisceau sont plus présentes que celles des bords.
      const alpha = (0.1 + 0.34 * Math.pow(Math.sin(Math.PI * u), 1.5)) * this.intensity;
      ctx.strokeStyle = `rgba(130, 229, 203, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      for (let j = 0; j <= segments; j++) {
        const s = j / segments;
        let x = 0;
        let y = 0;
        for (const m of active) {
          SHAPES[m](u, s, this.time, aspect, q);
          const k = this.weights[m] / total;
          x += q.x * k;
          y += q.y * k;
        }
        p.x = x * w;
        p.y = y * h;
        if (usePointer) {
          const dx = p.x - px;
          const dy = p.y - py;
          const d2 = dx * dx + dy * dy;
          if (d2 < sigma * sigma * 6) {
            const push = Math.exp(-d2 / (2 * sigma * sigma)) * 26;
            const d = Math.sqrt(d2) || 1;
            p.x += (dx / d) * push;
            p.y += (dy / d) * push;
          }
        }
        if (j === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }

    // Plus rien ne bouge et aucune animation n'est souhaitée : on s'arrête.
    if (reduced.matches && this.settled()) cancelAnimationFrame(this.raf);
  }
}

let field: CurveField | null = null;

export function initCurves() {
  const canvas = document.querySelector<HTMLCanvasElement>('[data-curve-canvas]');
  if (!canvas) return;
  try {
    if (field) return field.bind();
    // Premier démarrage au repos du navigateur : le canvas ne retarde ni le rendu ni l'interactivité.
    const start = () => {
      field = new CurveField(canvas);
      field.bind();
      document.documentElement.dataset.curves = 'on';
    };
    if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 1500 });
    else setTimeout(start, 200);
  } catch {
    // Pas de canvas : le SVG statique de l'accueil reste affiché.
  }
}
