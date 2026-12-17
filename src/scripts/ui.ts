/**
 * Comportements d'interface communs, rebranchés à chaque navigation (`astro:page-load`).
 * Tout est une amélioration progressive : sans ce script, le contenu reste lisible et les liens fonctionnent.
 */
import { initCurves } from './curves';

const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

function reveals() {
  const els = document.querySelectorAll<HTMLElement>('[data-reveal]:not(.is-in)');
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.05 },
  );
  els.forEach((el) => io.observe(el));
}

function header() {
  const el = document.querySelector<HTMLElement>('[data-header]');
  if (!el) return;
  const update = () => el.toggleAttribute('data-stuck', window.scrollY > 24);
  update();
  window.onscroll = update;
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  document.querySelectorAll('[data-mod-key]').forEach((k) => (k.textContent = mac ? '⌘' : 'Ctrl'));
  document.querySelectorAll<HTMLElement>('[data-palette-open]').forEach((b) => {
    b.hidden = false;
    b.onclick = () => window.dispatchEvent(new CustomEvent('palette:open'));
  });
}

/** Effet magnétique léger : le bouton suit le pointeur de quelques pixels, puis revient. */
function magnets() {
  if (!fine.matches || reduced.matches) return;
  document.querySelectorAll<HTMLElement>('[data-magnetic]').forEach((el) => {
    el.onpointermove = (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left - r.width / 2) * 0.22;
      const y = (e.clientY - r.top - r.height / 2) * 0.3;
      el.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
    };
    el.onpointerleave = () => (el.style.translate = '');
  });
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function copyButtons() {
  document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach((btn) => {
    const label = btn.querySelector<HTMLElement>('[data-copy-label]');
    const idle = label?.textContent ?? '';
    let timer = 0;
    btn.onclick = async () => {
      const ok = await copyText(btn.dataset.copy ?? '');
      btn.dataset.state = ok ? 'done' : 'error';
      if (label) label.textContent = (ok ? btn.dataset.copied : btn.dataset.copyFailed) ?? idle;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        delete btn.dataset.state;
        if (label) label.textContent = idle;
      }, 2200);
    };
  });
}

/** Flèches gauche/droite entre fiches projets (hors champs de saisie). */
function projectKeys(e: KeyboardEvent) {
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  const target = e.target as HTMLElement | null;
  if (target?.closest('input, textarea, select, [contenteditable], dialog[open]')) return;
  const rel = e.key === 'ArrowLeft' ? 'prev' : e.key === 'ArrowRight' ? 'next' : null;
  if (!rel) return;
  document.querySelector<HTMLAnchorElement>(`a[data-project-nav="${rel}"]`)?.click();
}

function init() {
  reveals();
  header();
  magnets();
  copyButtons();
  initCurves();
}

document.addEventListener('astro:page-load', init);
document.addEventListener('keydown', projectKeys);
// Sans routeur client (fonctionnalité désactivée), l'événement n'existe pas : on démarre directement.
if (!document.querySelector('meta[name="astro-view-transitions-enabled"]')) init();

export { copyText };
