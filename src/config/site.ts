/**
 * Source unique des informations personnelles, liens, statut professionnel et options du site.
 * Tout ce qui change dans la vie de Clément se modifie ici, pas dans les composants.
 */
export type Lang = 'fr' | 'en';
export type L10n = Record<Lang, string>;

export const site = {
  name: 'Clément Nuttens',
  hubName: 'Clem Hub',
  url: 'https://clem-hub.fr',
  repo: 'https://github.com/ClemNTTS/clem-hub',
  githubUser: 'ClemNTTS',
  role: {
    fr: 'Développeur Full Stack',
    en: 'Full Stack Developer',
  },
  focus: {
    fr: 'IA appliquée & automatisation',
    en: 'Applied AI & Automation',
  },
  location: {
    fr: 'Rouen, Normandie',
    en: 'Rouen, France',
  },
  email: 'clement.nutt@gmail.com',
  links: {
    github: 'https://github.com/ClemNTTS',
    linkedin: 'https://www.linkedin.com/in/cl%C3%A9ment-nuttens/',
  },
  /**
   * CV : déposer le PDF à cet emplacement dans `public/`.
   * Tant que le fichier n'existe pas, aucun bouton CV n'est affiché (pas de lien mort).
   */
  cv: {
    fr: '/documents/cv-clement-nuttens.pdf',
    en: '/documents/cv-clement-nuttens.pdf',
  },
  /** Interrupteurs des fonctionnalités coûteuses ou facultatives. */
  features: {
    curves: true,
    viewTransitions: true,
    commandPalette: true,
    chessPuzzle: true,
  },
} as const;

/**
 * Statut professionnel affiché dans l'en-tête de l'accueil et la section contact.
 *
 * - `tone` pilote la couleur de la pastille : `open` (disponible), `busy` (en poste), `off`.
 * - `expiresAt` (facultatif, AAAA-MM-JJ) : passé cette date, l'annonce est masquée au build
 *   suivant (le site est reconstruit chaque jour). Rien n'est inventé à la place.
 * - Mettre `status` à `null` pour ne rien afficher.
 *
 * Exemples de libellés : « En alternance », « Ouvert aux opportunités », « En poste »,
 * « Disponible pour un nouveau challenge », « Indisponible ».
 */
export interface ProfessionalStatus {
  tone: 'open' | 'busy' | 'off';
  expiresAt?: string;
  label: L10n;
  /** Version courte pour les emplacements étroits. */
  short: L10n;
  /** Modalités détaillées, affichées dans la section contact. */
  details: Array<{ term: L10n; value: L10n }>;
  /** Phrase d'accompagnement de la section contact. */
  pitch: L10n;
  cta: { label: L10n; subject: L10n };
}

export const status: ProfessionalStatus | null = {
  tone: 'open',
  expiresAt: '2027-07-12',
  label: {
    fr: 'Recherche une alternance de 24 mois à partir de juillet 2027',
    en: 'Looking for a 24-month work-study role from July 2027',
  },
  short: {
    fr: 'Alternance · juillet 2027',
    en: 'Work-study · July 2027',
  },
  details: [
    {
      term: { fr: 'Début', en: 'Start' },
      value: { fr: 'Première semaine de juillet 2027', en: 'First week of July 2027' },
    },
    { term: { fr: 'Durée', en: 'Duration' }, value: { fr: '24 mois', en: '24 months' } },
    {
      term: { fr: 'Rythme', en: 'Schedule' },
      value: {
        fr: '3 semaines en entreprise, 1 semaine à l’école',
        en: '3 weeks at the company, 1 week at school (French “alternance”)',
      },
    },
    {
      term: { fr: 'Lieu', en: 'Location' },
      value: {
        fr: 'Rouen, ou région parisienne en organisation hybride',
        en: 'Rouen, or the Paris area with hybrid working',
      },
    },
    {
      term: { fr: 'Formation visée', en: 'Target programme' },
      value: {
        fr: 'Chef de projet Green IT (niveau 7), Zone01 Rouen Normandie, 2027–2029',
        en: 'Green IT project management (master’s level), Zone01 Rouen Normandie, 2027–2029',
      },
    },
  ],
  pitch: {
    fr: 'Je cherche une équipe où continuer à développer des applications métier, y intégrer de l’IA, travailler au contact des utilisateurs et apprendre auprès de développeurs expérimentés.',
    en: 'I’m looking for a team where I can keep building business applications, integrate AI into them, work closely with users and learn from experienced developers.',
  },
  cta: {
    label: { fr: 'Me proposer une alternance', en: 'Offer me a work-study role' },
    subject: { fr: 'Alternance juillet 2027', en: 'Work-study role from July 2027' },
  },
};

/** Renvoie le statut s'il est défini et non expiré à la date donnée. */
export function getActiveStatus(
  now: Date = new Date(),
  current: ProfessionalStatus | null = status,
): ProfessionalStatus | null {
  if (!current) return null;
  if (current.expiresAt) {
    const end = new Date(`${current.expiresAt}T23:59:59Z`);
    if (Number.isNaN(end.getTime()) || now.getTime() > end.getTime()) return null;
  }
  return current;
}
