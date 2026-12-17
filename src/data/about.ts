/** Contenus de la section « À propos » : texte, chronologie, langues, technologies. */
import type { L10n } from '@/config/site';

export const aboutText: Record<'fr' | 'en', string[]> = {
  fr: [
    'Avant de développer des applications, j’accompagnais des personnes dans leur progression sportive. Licence STAPS en activité physique adaptée et santé, puis coach : mon métier consistait à comprendre où quelqu’un en était, et à l’aider à avancer d’une séance à l’autre.',
    'En 2024, j’ai changé de terrain en entrant à Zone01 Rouen, une école où l’on apprend en construisant des projets entre pairs. J’y ai découvert que j’aimais autant comprendre comment une chose fonctionne que la fabriquer.',
    'Du coaching, j’ai gardé le goût d’expliquer et celui d’écouter. C’est ce que je préfère dans mon travail aujourd’hui : m’asseoir avec les personnes qui utiliseront l’outil, repérer ce qui leur fait perdre du temps, et revenir avec quelque chose qui marche.',
    'En dehors du travail, je continue pour le plaisir. MemStack, MailPilot ou un jeu dans le navigateur : chaque projet personnel est un prétexte pour apprendre ce que je ne sais pas encore faire.',
  ],
  en: [
    'Before building applications, I helped people make progress in sport. I studied adapted physical activity and health, then worked as a fitness coach: the job was to understand where someone stood and help them move forward, one session at a time.',
    'In 2024 I changed fields and joined Zone01 Rouen, a school where you learn by building projects with your peers. I found out I enjoy understanding how something works as much as making it.',
    'From coaching I kept a taste for explaining and for listening. It is still my favourite part of the job: sitting down with the people who will use the tool, spotting what wastes their time, and coming back with something that works.',
    'Outside of work I keep going for fun. MemStack, MailPilot or a browser game: every side project is an excuse to learn something I can’t do yet.',
  ],
};

export const outside: L10n[] = [
  { fr: 'Les échecs', en: 'Chess' },
  { fr: 'Le sport', en: 'Sport' },
  { fr: 'Les jeux vidéo, y compris en fabriquer', en: 'Video games, including making them' },
];

export interface Milestone {
  period: string;
  title: L10n;
  place: L10n;
  note?: L10n;
  kind: 'study' | 'work' | 'volunteer' | 'goal';
}

/** Du plus récent au plus ancien. `goal` = objectif, pas un acquis. */
export const journey: Milestone[] = [
  {
    period: '2027 – 2029',
    kind: 'goal',
    title: { fr: 'Chef de projet Green IT (niveau 7)', en: 'Green IT project management (master’s level)' },
    place: { fr: 'Zone01 Rouen Normandie', en: 'Zone01 Rouen Normandie' },
    note: {
      fr: 'Objectif de poursuite d’études, en alternance.',
      en: 'Planned next step, as a work-study programme.',
    },
  },
  {
    period: '2025 →',
    kind: 'work',
    title: { fr: 'Développeur Full Stack en alternance', en: 'Full Stack Developer (work-study)' },
    place: { fr: 'SeaBird Conseil · Paris, hybride', en: 'SeaBird Conseil · Paris, hybrid' },
    note: { fr: 'Depuis mai 2025.', en: 'Since May 2025.' },
  },
  {
    period: '2024 →',
    kind: 'study',
    title: { fr: 'Développement informatique full stack', en: 'Full stack software development' },
    place: { fr: 'Zone01 Rouen Normandie', en: 'Zone01 Rouen Normandie' },
    note: { fr: 'Bac+3 en cours.', en: 'Bachelor’s-level programme, in progress.' },
  },
  {
    period: '2023 – 2024',
    kind: 'work',
    title: { fr: 'Coach sportif', en: 'Fitness coach' },
    place: { fr: 'BodyFit+', en: 'BodyFit+' },
    note: { fr: 'D’octobre 2023 à mars 2024.', en: 'October 2023 to March 2024.' },
  },
  {
    period: '2020 – 2023',
    kind: 'study',
    title: {
      fr: 'Licence STAPS, activité physique adaptée et santé',
      en: 'Bachelor’s degree in sport science (adapted physical activity and health)',
    },
    place: { fr: 'Université de Rouen Normandie', en: 'University of Rouen Normandy' },
    note: { fr: 'Mention Bien.', en: 'Graduated with honours (mention Bien).' },
  },
  {
    period: '2020 – 2023',
    kind: 'volunteer',
    title: { fr: 'Bénévole', en: 'Volunteer' },
    place: { fr: 'Croix-Rouge française', en: 'French Red Cross' },
  },
  {
    period: '2020',
    kind: 'study',
    title: { fr: 'Baccalauréat scientifique', en: 'Baccalauréat (science track)' },
    place: { fr: 'Évreux', en: 'Évreux' },
  },
];

export const spokenLanguages: Array<{ name: L10n; level: L10n }> = [
  { name: { fr: 'Français', en: 'French' }, level: { fr: 'Langue maternelle', en: 'Native' } },
  {
    name: { fr: 'Anglais', en: 'English' },
    level: {
      fr: 'CLES B1 (2021). Documentation technique au quotidien, et travail en anglais avec des développeurs vietnamiens.',
      en: 'CLES B1 certificate (2021). I read technical documentation daily and have worked in English with Vietnamese developers.',
    },
  },
];

/**
 * Technologies confirmées. Pas de niveaux chiffrés : une note quand l'expérience est limitée.
 * Si un projet du catalogue utilise la technologie, elle devient un lien vers le filtre.
 */
export const skills: Array<{ group: L10n; items: string[]; note?: L10n }> = [
  {
    group: { fr: 'Langages', en: 'Languages' },
    items: ['TypeScript', 'JavaScript', 'Python', 'SQL', 'Go', 'Rust'],
    note: { fr: 'Rust : expérience plus limitée.', en: 'Rust: more limited experience.' },
  },
  {
    group: { fr: 'Frontend & mobile', en: 'Frontend & mobile' },
    items: ['React', 'Next.js', 'Vite', 'Tailwind CSS', 'shadcn/ui', 'React Native'],
  },
  {
    group: { fr: 'Backend & données', en: 'Backend & data' },
    items: ['FastAPI', 'Flask', 'Node.js', 'API REST', 'PostgreSQL', 'MySQL', 'Supabase', 'Firebase'],
  },
  {
    group: { fr: 'IA appliquée', en: 'Applied AI' },
    items: [
      'OpenAI',
      'Anthropic / Claude',
      'Gemini',
      'Mistral AI',
      'Qwen',
      'Modèles locaux',
      'RAG',
      'Embeddings',
      'Agents',
      'Tool calling',
      'Extraction documentaire',
      'Génération documentaire',
      'Text-to-SQL',
    ],
  },
  {
    group: { fr: 'Automatisation', en: 'Automation' },
    items: ['Scripts Python', 'Pipelines sur mesure', 'n8n', 'Make'],
  },
  {
    group: { fr: 'DevOps & qualité', en: 'DevOps & quality' },
    items: [
      'Docker',
      'GitHub Actions',
      'Azure',
      'Azure DevOps',
      'CI/CD',
      'Linux',
      'Nginx',
      'Traefik',
      'Vitest',
    ],
    note: {
      fr: 'Quelques notions d’AWS et de Kubernetes, sans plus.',
      en: 'Some exposure to AWS and Kubernetes, nothing more.',
    },
  },
];
