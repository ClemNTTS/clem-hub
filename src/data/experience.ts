/**
 * Études de cas professionnelles.
 * Ajouter une expérience = ajouter un objet dans ce tableau ; la mise en page suit.
 * Règle : rien de confidentiel, aucun client nommé, aucun chiffre non confirmé.
 */
import type { L10n } from '@/config/site';

export interface CaseStudy {
  id: string;
  /** Mode des courbes d'arrière-plan et démo interactive associée (facultatifs). */
  demo?: 'doc-pipeline' | 'talk-to-data';
  sector: L10n;
  title: L10n;
  /** Résultat mis en exergue (HTML local de confiance, <em> autorisé) — uniquement s'il est réel et confirmé. */
  headline?: L10n;
  problem: L10n;
  role: L10n;
  solution: L10n;
  result?: L10n;
  tech: string[];
}

export const caseStudies: CaseStudy[] = [
  {
    id: 'automatisation-documentaire',
    demo: 'doc-pipeline',
    sector: { fr: 'Assurance · Produits structurés', en: 'Insurance · Structured products' },
    title: {
      fr: 'Automatiser le référencement de produits structurés',
      en: 'Automating the onboarding of structured products',
    },
    headline: {
      fr: 'D’une journée à <em>moins d’une heure</em> par dossier.',
      en: 'From a full day to <em>under an hour</em> per case.',
    },
    problem: {
      fr: 'Référencer un produit structuré occupait un consultant une journée entière. Un dossier pouvait réunir jusqu’à 20 documents sources (PDF, Word, PowerPoint, e-mails) qu’il fallait lire, recouper, puis reporter à la main dans plusieurs modèles de fichiers.',
      en: 'Onboarding a structured product took a consultant a full day. A single case could involve up to 20 source documents (PDF, Word, PowerPoint, emails) that had to be read, cross-checked and then copied by hand into several file templates.',
    },
    role: {
      fr: 'Développement en équipe de trois, du recueil du besoin auprès des consultants jusqu’aux démonstrations et à la mise en production.',
      en: 'Built as a team of three, from gathering requirements with the consultants through to demos and production release.',
    },
    solution: {
      fr: 'Une application qui récupère les documents, en extrait les informations à l’aide de l’IA, les structure, puis alimente les modèles pour générer les livrables Excel, Word et PowerPoint.',
      en: 'An application that collects the documents, extracts the information with AI, structures it, then fills the templates to generate the Excel, Word and PowerPoint deliverables.',
    },
    result: {
      fr: 'Le traitement d’un dossier est passé d’une journée à moins d’une heure.',
      en: 'Processing a case went from a full day to under an hour.',
    },
    tech: ['Extraction documentaire', 'LLM', 'Génération Excel · Word · PowerPoint'],
  },
  {
    id: 'assistant-sql',
    demo: 'talk-to-data',
    sector: { fr: 'Données de facturation', en: 'Billing data' },
    title: {
      fr: 'Interroger des données de facturation en langage naturel',
      en: 'Querying billing data in plain language',
    },
    problem: {
      fr: 'Les utilisateurs métier avaient des questions sur leurs données de facturation, mais pas le SQL pour y répondre seuls.',
      en: 'Business users had questions about their billing data, but not the SQL to answer them on their own.',
    },
    role: {
      fr: 'Codéveloppement de l’application, en binôme.',
      en: 'Co-developed the application as a pair.',
    },
    solution: {
      fr: 'Un assistant conversationnel : la question est traduite en SQL par un modèle de langage, la requête est exécutée sur la base, et les résultats sont présentés à l’utilisateur. La requête reste visible, parce qu’une requête générée n’est pas toujours juste.',
      en: 'A conversational assistant: a language model translates the question into SQL, the query runs against the database, and the results are presented to the user. The query stays visible, because a generated query isn’t always right.',
    },
    tech: ['Text-to-SQL', 'LLM', 'SQL', 'Assistant conversationnel'],
  },
  {
    id: 'crm-interne',
    sector: { fr: 'Outil interne', en: 'Internal tool' },
    title: {
      fr: 'Porter le CRM interne du cabinet',
      en: 'Owning the firm’s internal CRM',
    },
    problem: {
      fr: 'Le cabinet voulait un CRM construit avec ses équipes commerciales, autour de leur façon de travailler.',
      en: 'The firm wanted a CRM built with its sales teams, around the way they actually work.',
    },
    role: {
      fr: 'Responsable du développement. Je travaille directement avec les commerciaux : comprendre ce qu’il faut suivre, définir les fonctionnalités, faire les choix techniques, développer et déployer.',
      en: 'Lead developer. I work directly with the sales team: understanding what needs tracking, defining features, making the technical choices, building and deploying.',
    },
    solution: {
      fr: 'Un CRM sur mesure, qui évolue au fil des retours des utilisateurs et intègre des outils d’IA là où ils sont utiles.',
      en: 'A bespoke CRM that evolves with user feedback and brings in AI tools where they are useful.',
    },
    tech: ['Full stack', 'Recueil du besoin', 'IA intégrée'],
  },
];

/** Autres missions : volontairement une ligne chacune, faute de détails publiables. */
export const otherWork: L10n[] = [
  {
    fr: 'Pipelines d’automatisation dans le secteur bancaire',
    en: 'Automation pipelines in the banking sector',
  },
  {
    fr: 'Application d’établissement et de gestion de contrats d’assurance',
    en: 'An application for issuing and managing insurance contracts',
  },
  {
    fr: 'Prototypes pour des démonstrations commerciales',
    en: 'Prototypes for sales demonstrations',
  },
  { fr: 'Recherche et développement en IA', en: 'AI research and development' },
  {
    fr: 'Intégration continue et déploiements en test et en production',
    en: 'Continuous integration and deployments to test and production',
  },
];
