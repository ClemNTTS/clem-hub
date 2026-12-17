# clem-hub.fr

Portfolio de **Clément Nuttens**, développeur Full Stack (IA appliquée & automatisation).
Site statique bilingue, dont le catalogue de projets se met à jour tout seul à partir de GitHub.

→ [clem-hub.fr](https://clem-hub.fr)

## Le concept

Une famille de courbes paramétriques sert de fil conducteur. Elles forment un ruban sur l'accueil, puis se réorganisent selon ce que l'on regarde : des cycles qui s'espacent pour MemStack (les intervalles de révision), des flux qui convergent pour MailPilot (des e-mails vers un dossier), des trajectoires à paliers pour l'expérience professionnelle. Le même code génère le canvas animé, le repli SVG sans JavaScript, les images de partage et le favicon.

Les projets ne sont pas décrits, ils se manipulent : une carte de révision, un dossier fournisseur qui se construit e-mail après e-mail, un pipeline documentaire, un mini-moteur SQL qui s'exécute dans le navigateur.

## Stack et choix structurants

| Choix | Pourquoi |
| --- | --- |
| **Astro** (sortie 100 % statique) | HTML servi tel quel par GitHub Pages ; JavaScript uniquement là où il y a de l'interaction. |
| **Preact** pour les îles interactives | Même modèle que React pour un dixième du poids. Les démos s'hydratent seulement en entrant à l'écran. |
| **Canvas 2D**, sans Three.js | Quelques milliers de segments par image : ni WebGL ni bibliothèque 3D à télécharger. |
| **CSS natif + View Transitions**, sans GSAP | Révélations, micro-interactions et transitions entre pages tiennent dans la plateforme. Une seule approche d'animation, zéro dépendance. |
| **CSS à jetons**, sans Tailwind | Toute l'identité se règle dans `src/styles/global.css` (`:root`). |
| **Zod** | Un seul contrat de données entre la synchronisation, le site et les tests. |
| **Polices auto-hébergées** | Aucun appel à un tiers. Aucun traceur, aucun cookie. |

## Démarrer

```bash
npm ci
npm run dev        # http://localhost:4321
```

Node 22 ou plus récent.

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Serveur de développement |
| `npm run sync` | Synchronise le catalogue depuis GitHub (`GITHUB_TOKEN` facultatif) |
| `npm run validate` | Valide surcharges, catalogue, études de cas |
| `npm run check` | Vérification TypeScript et Astro |
| `npm run lint` | ESLint |
| `npm test` | Tests unitaires (Vitest) |
| `npm run build` | Build statique dans `dist/` |
| `npm run validate:dist` | Contrôle la sortie : pages, liens internes, absence de secrets |
| `npm run test:e2e` | Tests de bout en bout (Playwright) sur le build |
| `npm run og` | Régénère images de partage et icônes |

## Architecture

```text
content/
  projects.overrides.json    surcharges locales du catalogue
  case-studies/              études de cas (Markdown, fr / en)
scripts/
  sync-github/               synchronisation GitHub (build-time, déterministe)
  validate-content/          validations avant et après build
src/
  config/site.ts             identité, liens, statut professionnel, interrupteurs
  i18n/                      textes d'interface et routage fr / en
  data/                      expérience, parcours, compétences
  data/projects.generated.json   catalogue produit par la synchronisation
  lib/projects/              schéma Zod et accès au catalogue
  lib/curves/shapes.ts       les courbes (fonctions pures)
  lib/demo/                  logique des démos (IBAN, SQL, répétition espacée)
  scripts/                   comportements navigateur (courbes, interface)
  components/                layout, accueil, projets, démos, palette
  pages/                     routes fr (racine) et en (/en/)
tests/unit · tests/e2e
.github/workflows/           ci.yml (PR) · deploy.yml (sync + build + Pages)
```

La logique (schéma, fusion, courbes, démos) vit dans `src/lib` et `scripts`, testée sans navigateur. Les composants ne font que présenter.

## Synchronisation GitHub

Au build, `npm run sync` lit les dépôts **publics** de `ClemNTTS` via l'API REST et écrit `src/data/projects.generated.json`. Les visiteurs ne reçoivent que du statique : aucun appel à l'API, aucun jeton dans le navigateur.

- **Ajouter un projet** : créer un dépôt public avec une description et un README. Il apparaît à la synchronisation suivante (quotidienne).
- **Mettre en avant / masquer** : topics `portfolio-featured` / `portfolio-hidden` sur le dépôt.
- **Catégoriser** : `portfolio-ai`, `portfolio-automation`, `portfolio-learning`, `portfolio-game`, `portfolio-mobile`, `portfolio-experiment`.
- **Enrichir depuis le dépôt** : fichier facultatif `.portfolio/project.json`.
- **Exceptions locales** : `content/projects.overrides.json`.

Priorité : exclusions > surcharges locales > métadonnées du dépôt > topics > données GitHub et README > valeurs de repli.

Le contenu distant est traité comme non fiable : README assaini par liste blanche, aucune image ni script repris, chemins et URL validés, aucun code distant exécuté. La synchronisation est tout ou rien : en cas d'erreur réseau ou de quota, rien n'est écrit, rien n'est déployé, et la version en ligne reste en place.

Détails : [docs/github-sync.md](docs/github-sync.md).

## Maintenance courante

| Je veux… | Où |
| --- | --- |
| Changer mon statut (ou le masquer) | `status` dans `src/config/site.ts` ; `expiresAt` le retire automatiquement, `null` le supprime |
| Remplacer mon CV | Déposer `public/documents/cv-clement-nuttens.pdf`. Sans fichier, aucun bouton CV n'est affiché |
| Changer e-mail ou liens | `site` dans `src/config/site.ts` |
| Ajouter une expérience | Un objet dans `src/data/experience.ts` |
| Modifier le parcours ou les compétences | `src/data/about.ts` |
| Ajouter une étude de cas | `content/case-studies/<id>.md`, puis `caseStudy` dans les surcharges |
| Ajouter une capture | `cover` dans les surcharges (fichier sous `public/images/`) ou dans `.portfolio/project.json` |
| Modifier une traduction | `src/i18n/ui.ts` (les clés fr et en sont vérifiées par un test) |
| Couper une fonctionnalité coûteuse | `site.features` (`curves`, `viewTransitions`, `commandPalette`, `chessPuzzle`) |
| Changer couleurs ou typographie | Variables `:root` de `src/styles/global.css` |

## Performance, accessibilité, sobriété

- Contenu essentiel lisible sans JavaScript ; les filtres et démos sont des améliorations progressives.
- Canvas : démarrage au repos du navigateur, pause quand l'onglet est masqué, 30 images/s sur mobile, densité de pixels plafonnée, faisceau allégé si l'appareil peine.
- `prefers-reduced-motion` : image fixe, aucune animation.
- Navigation clavier complète, palette de commandes (`Ctrl/Cmd + K`), flèches entre fiches projets.

Mesures réelles et méthode : [docs/performance.md](docs/performance.md).

## Tests

- **Unitaires (100)** : synchronisation (pagination, quotas, erreurs réseau, dépôts renommés ou devenus privés, HTML malveillant, injections dans les métadonnées), statut et expiration, i18n, courbes, démos.
- **De bout en bout (18)** : navigation, langues, filtres, fiches, démos, copie d'e-mail, palette, 404, mouvement réduit, sans JavaScript, SEO, débordement horizontal de 360 à 1920 px.

## Déploiement

GitHub Actions : synchronisation → validations → types → lint → tests → build → contrôle de sortie → e2e → GitHub Pages. Les pull requests sont validées sans secret ni droit de déploiement.

Mise en service, DNS, HTTPS et retour arrière : [docs/deployment.md](docs/deployment.md).
