/** Construit, au build, la liste des entrées de la palette de commandes (Ctrl/Cmd + K). */
import { site, type Lang } from '@/config/site';
import { alternateHref, href, t, withBase } from '@/i18n';
import { publicFileExists } from '@/lib/assets';
import { detailedProjects, summaryOf, techCounts } from '@/lib/projects';

export interface PaletteItem {
  id: string;
  group: 'nav' | 'projects' | 'tech' | 'actions';
  label: string;
  hint?: string;
  /** Navigation interne (routeur) ou lien externe. */
  href?: string;
  external?: boolean;
  action?: 'copy-email';
}

export function paletteItems(lang: Lang, pathname: string): PaletteItem[] {
  const ui = t(lang);
  const home = href(lang, '/');
  const other: Lang = lang === 'fr' ? 'en' : 'fr';
  const items: PaletteItem[] = [
    { id: 'home', group: 'nav', label: ui.nav.home, href: home },
    { id: 'work', group: 'nav', label: ui.projects.eyebrow, href: `${home}#work` },
    { id: 'experience', group: 'nav', label: ui.nav.experience, href: `${home}#experience` },
    { id: 'about', group: 'nav', label: ui.nav.about, href: `${home}#about` },
    { id: 'contact', group: 'nav', label: ui.nav.contact, href: `${home}#contact` },
    { id: 'catalog', group: 'nav', label: ui.projects.all, href: href(lang, '/projects/') },
    ...detailedProjects.map((p) => ({
      id: `p-${p.slug}`,
      group: 'projects' as const,
      label: p.title,
      hint: summaryOf(p, lang).text?.slice(0, 70) ?? undefined,
      href: href(lang, `/projects/${p.slug}/`),
    })),
    ...techCounts()
      .slice(0, 24)
      .map((tech) => ({
        id: `t-${tech.name}`,
        group: 'tech' as const,
        label: tech.name,
        hint: ui.catalog.count(tech.count, tech.count),
        href: `${href(lang, '/projects/')}?tech=${encodeURIComponent(tech.name)}`,
      })),
    { id: 'copy', group: 'actions', label: ui.palette.copyEmail, action: 'copy-email' },
    { id: 'lang', group: 'actions', label: ui.palette.switchLang, href: alternateHref(pathname, other) },
    { id: 'github', group: 'actions', label: 'GitHub', href: site.links.github, external: true },
    { id: 'linkedin', group: 'actions', label: 'LinkedIn', href: site.links.linkedin, external: true },
  ];
  if (publicFileExists(site.cv[lang]))
    items.push({ id: 'cv', group: 'actions', label: ui.hero.ctaCv, href: withBase(site.cv[lang]), external: true });
  return items;
}
