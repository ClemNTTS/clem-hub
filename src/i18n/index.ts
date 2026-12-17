/**
 * Internationalisation : français par défaut à la racine, anglais sous /en/.
 * Les textes d'interface vivent dans `ui.ts` ; les contenus longs dans `src/data/`.
 */
import type { Lang } from '@/config/site';
import { ui } from './ui';

export const LANGS: Lang[] = ['fr', 'en'];
export const DEFAULT_LANG: Lang = 'fr';
export const LOCALE: Record<Lang, string> = { fr: 'fr-FR', en: 'en-GB' };

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

export function t(lang: Lang) {
  return ui[lang];
}

/** Préfixe un chemin interne avec la base de déploiement (sous-chemin GitHub Pages éventuel). */
export function withBase(path: string): string {
  return `${BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

/** Chemin localisé d'une route « logique » (ex. `/projects/`), base comprise. */
export function href(lang: Lang, path = '/'): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return withBase(lang === DEFAULT_LANG ? clean : `/en${clean}`);
}

/** Retire la base et le préfixe de langue d'un pathname pour retrouver la route logique. */
export function stripLocale(pathname: string, base = BASE): { lang: Lang; route: string } {
  let route = base && pathname.startsWith(base) ? pathname.slice(base.length) : pathname;
  if (!route.startsWith('/')) route = `/${route}`;
  if (route === '/en' || route.startsWith('/en/')) {
    return { lang: 'en', route: route.slice(3) || '/' };
  }
  return { lang: 'fr', route };
}

/** URL de la même page dans l'autre langue (le sélecteur conserve la page courante). */
export function alternateHref(pathname: string, to: Lang): string {
  const { route } = stripLocale(pathname);
  // La page 404 n'a pas d'équivalent traduit : on renvoie vers l'accueil de l'autre langue.
  return href(to, /^\/404(\/|\.html)?$/.test(route) ? '/' : route);
}

export function formatDate(iso: string, lang: Lang, opts?: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(LOCALE[lang], opts ?? { year: 'numeric', month: 'long' }).format(
    new Date(iso),
  );
}
