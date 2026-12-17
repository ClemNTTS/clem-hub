/** Données structurées Schema.org : Person / ProfilePage pour l'accueil, SoftwareSourceCode par projet. */
import { site, type Lang } from '@/config/site';
import type { Project } from '@/lib/projects/schema';

const person = (lang: Lang) => ({
  '@type': 'Person',
  '@id': `${site.url}/#person`,
  name: site.name,
  url: site.url,
  jobTitle: site.role[lang],
  description: `${site.role[lang]} — ${site.focus[lang]}`,
  email: `mailto:${site.email}`,
  address: { '@type': 'PostalAddress', addressLocality: 'Rouen', addressRegion: 'Normandie', addressCountry: 'FR' },
  worksFor: { '@type': 'Organization', name: 'SeaBird Conseil' },
  alumniOf: [
    { '@type': 'EducationalOrganization', name: 'Zone01 Rouen Normandie' },
    { '@type': 'CollegeOrUniversity', name: 'Université de Rouen Normandie' },
  ],
  knowsLanguage: ['fr', 'en'],
  sameAs: [site.links.github, site.links.linkedin],
});

export function personJsonLd(lang: Lang, pageUrl: string): Record<string, unknown>[] {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'ProfilePage',
      url: pageUrl,
      inLanguage: lang,
      name: site.name,
      mainEntity: person(lang),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: `${site.name} — ${site.hubName}`,
      url: site.url,
      inLanguage: ['fr', 'en'],
    },
  ];
}

export function projectJsonLd(p: Project, lang: Lang, pageUrl: string, description: string): Record<string, unknown>[] {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareSourceCode',
      name: p.title,
      description,
      url: pageUrl,
      codeRepository: p.url,
      inLanguage: lang,
      dateCreated: p.createdAt,
      dateModified: p.pushedAt,
      ...(p.primaryLanguage ? { programmingLanguage: p.primaryLanguage } : {}),
      ...(p.license ? { license: p.license } : {}),
      author: { '@id': `${site.url}/#person`, '@type': 'Person', name: site.name },
    },
  ];
}
