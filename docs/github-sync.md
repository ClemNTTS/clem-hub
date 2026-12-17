# Synchronisation GitHub

`npm run sync` lit les dépôts **publics** du compte GitHub `ClemNTTS` via l'API REST officielle et
écrit `src/data/projects.generated.json`, le catalogue que le site affiche. Le traitement est
déterministe : pas d'IA, pas d'exécution de code distant, mêmes entrées → même sortie (hors
horodatage `generatedAt`).

## Fonctionnement

1. Lecture de `content/projects.overrides.json` (surcharges locales, fiables). Fichier absent ou
   invalide → arrêt immédiat : les exclusions en dépendent.
2. `GET /users/ClemNTTS/repos?type=owner&per_page=100`, pagination suivie par l'en-tête `Link`.
3. Application des règles d'inclusion. Aucun appel supplémentaire n'est fait pour un dépôt exclu.
4. Pour chaque dépôt retenu :
   - langages (`/languages`) ;
   - arbre git récursif de la branche par défaut — seule source des chemins lus ensuite, aucun
     chemin n'est deviné ;
   - README (racine, sinon `.github/`, sinon `docs/`) ;
   - manifestes de dépendances (liste blanche, voir « Détection de la stack ») ;
   - `.portfolio/project.json` et les fichiers qu'il référence (images, études de cas).
5. Fusion des sources selon l'ordre de priorité, validation du catalogue complet par
   `CatalogSchema` (`src/lib/projects/schema.ts`), écriture atomique.

| Fichier | Rôle |
| --- | --- |
| `scripts/sync-github/index.ts` | Ligne de commande, codes de sortie |
| `scripts/sync-github/run.ts` | Orchestration, lecture/écriture disque, journal |
| `scripts/sync-github/github-client.ts` | Appels HTTP : délai, tentatives, quota, plafonds de taille |
| `scripts/sync-github/fetch-details.ts` | Lecture du contenu d'un dépôt, validation des métadonnées et images |
| `scripts/sync-github/build-catalog.ts` | Fonctions pures : inclusion, slugs, fusion, tri, écart |
| `scripts/sync-github/readme.ts` | Markdown → HTML assaini |
| `scripts/sync-github/detect-stack.ts` | Analyse statique des manifestes |
| `scripts/sync-github/stack-rules.ts` | Table des technologies reconnues |
| `scripts/sync-github/config.ts` | Constantes : compte, plafonds, domaines retirés |

## Lancer la synchronisation

```bash
# Git Bash — avec jeton (5 000 requêtes/heure)
GITHUB_TOKEN=$(gh auth token) npm run sync

# Sans jeton : 60 requêtes/heure, suffisant pour une poignée de dépôts
npm run sync

# Simulation : affiche le résultat, n'écrit rien
npm run sync -- --dry-run

# Autoriser le remplacement d'un catalogue non vide par un catalogue vide
npm run sync -- --allow-empty
```

```powershell
# PowerShell
$env:GITHUB_TOKEN = gh auth token; npm run sync
```

`GITHUB_TOKEN` est facultatif et n'est jamais affiché. Un jeton sans aucun droit particulier suffit :
seules des données publiques sont lues.

Une exécution coûte environ `1 + 3 × dépôts inclus + manifestes lus` requêtes (21 pour 5 dépôts).

Le journal indique : dépôts vus, inclus, exclus avec le motif, ajoutés / retirés / renommés par
rapport au fichier précédent (comparaison par identifiant GitHub), avertissements, nombre d'appels
et quota restant. Les réponses brutes de l'API ne sont jamais affichées.

Codes de sortie : `0` succès, `1` échec (catalogue existant intact), `2` option inconnue.

## Règles d'inclusion

Un dépôt est publié s'il remplit **toutes** ces conditions :

- il appartient à `ClemNTTS` ;
- il est public : `private === false` **et** `visibility === 'public'`, vérifiés explicitement ;
- ce n'est pas un fork ;
- il n'est pas archivé, sauf s'il figure dans `includeArchived` ;
- il n'est pas vide (`size > 0`).

Sont toujours écartés, quoi que disent surcharges, métadonnées ou topics :

| Motif | Déclencheur |
| --- | --- |
| Dépôt de profil | nom égal au nom du compte (`ClemNTTS`) |
| Dépôt du portfolio | `clem-hub` |
| Exclusion locale | nom présent dans `exclude` |
| Topic | `portfolio-hidden` |
| Surcharge | `hidden: true` |
| Fork, privé, interne, vide | état GitHub |

Un dépôt qui disparaît, devient privé ou est exclu sort simplement du catalogue à la
synchronisation suivante.

## Convention des topics GitHub

| Topic | Effet |
| --- | --- |
| `portfolio-featured` | `featured: true` |
| `portfolio-hidden` | dépôt exclu |
| `portfolio-experiment` | `kind: experiment` |
| `portfolio-game` | `category: game` |
| `portfolio-ai` | `category: ai` |
| `portfolio-mobile` | `category: mobile` |
| `portfolio-automation` | `category: automation` |
| `portfolio-learning` | `category: learning` |

Si plusieurs topics de catégorie sont posés, le premier dans l'ordre `game`, `ai`, `mobile`,
`automation`, `learning` l'emporte. Les topics `portfolio-*` ne figurent pas dans le champ `topics`
du catalogue. Les constantes sont dans `PORTFOLIO_TOPICS` (`src/lib/projects/schema.ts`).

## `.portfolio/project.json` (dans un dépôt)

Fichier facultatif, à la racine du dépôt, validé par `RepoMetadataSchema`. Donnée **non fiable** :
au moindre écart (JSON invalide, champ inconnu, valeur hors format), le fichier est **ignoré en
entier** avec un avertissement, et le projet reste publié avec les autres sources.

| Champ | Type | Contrainte |
| --- | --- | --- |
| `schemaVersion` | `1` | obligatoire |
| `featured` | booléen | |
| `priority` | entier | 0 à 999, le plus petit passe en premier |
| `category` | énumération | `product`, `ai`, `automation`, `learning`, `game`, `mobile`, `data`, `tooling`, `other` |
| `status` | énumération | `active`, `maintained`, `paused`, `prototype`, `archived` |
| `kind` | énumération | `personal`, `experiment` |
| `title` | texte | 80 caractères max |
| `summary` | `{ fr?, en? }` | 600 caractères max par langue |
| `stack` | liste de textes | 20 entrées max, 40 caractères chacune |
| `demoUrl` | URL | `https` uniquement, 300 caractères max |
| `cover` | chemin | sous `.portfolio/`, `.webp` `.avif` `.png` `.jpg` `.jpeg` |
| `gallery` | liste de chemins | 8 max, mêmes règles que `cover` |
| `accentColor` | couleur | `#RRGGBB` |
| `caseStudy` | `{ fr?, en? }` | chemins `.md` sous `.portfolio/` |

Les chemins commencent par `.portfolio/`, ne contiennent ni `..` ni `//`, 120 caractères max.
Aucun autre champ n'est accepté.

```json
{
  "schemaVersion": 1,
  "featured": true,
  "priority": 20,
  "category": "automation",
  "status": "active",
  "kind": "personal",
  "title": "MailPilot",
  "summary": {
    "fr": "Transforme les e-mails entrants en dossiers métier structurés.",
    "en": "Turns incoming emails into structured business cases."
  },
  "stack": ["FastAPI", "Next.js", "Mistral"],
  "demoUrl": "https://demo.example.com",
  "cover": ".portfolio/cover.webp",
  "gallery": [".portfolio/screens/inbox.webp", ".portfolio/screens/review.webp"],
  "accentColor": "#F2C078",
  "caseStudy": { "fr": ".portfolio/case-study.fr.md", "en": ".portfolio/case-study.en.md" }
}
```

Images : téléchargées depuis la branche par défaut via l'API `contents`, 1,5 Mo max, signature
binaire vérifiée et cohérente avec l'extension, puis écrites sous
`public/images/projects/synced/<slug>/` sous un nom imposé (`cover.<ext>`, `gallery-01.<ext>`…).
Image absente, trop lourde ou invalide → avertissement, champ laissé vide. Les images synchronisées
qui ne sont plus référencées sont supprimées de ce dossier.

Études de cas distantes : Markdown converti en HTML assaini (mêmes règles que le README), exposé
dans `remoteCaseStudy`.

## Fichier de surcharges `content/projects.overrides.json`

Local au portfolio, donc fiable. Validé par `OverridesFileSchema`.

```json
{
  "schemaVersion": 1,
  "exclude": ["ClemNTTS", "clem-hub"],
  "includeArchived": [],
  "projects": {
    "MemStack": {
      "repoId": 1400020260,
      "featured": true,
      "priority": 1,
      "category": "learning",
      "status": "active",
      "demoUrl": "https://memstack.fr",
      "caseStudy": { "fr": "memstack.fr", "en": "memstack.en" },
      "demo": "spaced-repetition"
    }
  }
}
```

- `exclude` : dépôts jamais publiés (nom, insensible à la casse).
- `includeArchived` : dépôts archivés à publier malgré tout.
- `projects` : une entrée par dépôt, indexée par son nom.

Champs d'une entrée : `repoId`, `hidden`, `featured`, `priority`, `slug`, `title`, `category`,
`status`, `kind`, `summary`, `stack`, `demoUrl` (`null` retire l'URL), `cover` (chemin local sous
`/images/`), `accentColor`, `caseStudy` (identifiants d'études de cas locales, recopiés tels quels
dans `localCaseStudy`), `demo` (identifiant de démo interactive).

**Renommage d'un dépôt.** L'entrée est rattachée d'abord par `repoId`, puis par nom (insensible à la
casse). Avec un `repoId`, un dépôt renommé garde sa surcharge, et son slug : à défaut de `slug`
explicite, le slug est dérivé de la **clé** de l'entrée, pas du nouveau nom du dépôt. Les listes
`exclude` et `includeArchived` suivent aussi le dépôt renommé si elles citent cette clé. Sans
`repoId`, un renommage fait perdre la surcharge : renseigne toujours `repoId` (visible dans le
champ `id` du catalogue généré).

**Slug.** `slug` de la surcharge, sinon clé de la surcharge, sinon nom du dépôt, mis en minuscules
et réduits à `[a-z0-9-]`. En cas de collision, un suffixe `-2`, `-3`… est ajouté.

## Ordre de priorité

Du plus fort au plus faible :

1. **Confidentialité et exclusions** — rien ne peut les contourner.
2. **Surcharges locales** (`content/projects.overrides.json`).
3. **Métadonnées du dépôt** (`.portfolio/project.json`).
4. **Topics GitHub** (`portfolio-*`).
5. **Données GitHub et README** (description, page d'accueil, langages, manifestes).
6. **Valeurs de repli** : `category: other`, `kind: personal`, `priority: 100`, titre = nom du dépôt,
   `status: null`. Le statut n'est jamais deviné ; seul un dépôt archivé reçoit `archived` par défaut.

Cas particuliers :

- `summary` est fusionné langue par langue (la surcharge peut ne fournir que `fr`).
- `stack` : si la surcharge ou, à défaut, les métadonnées déclarent une liste, ses noms passent en
  tête en `core` ; la détection complète.
- `demoUrl` : surcharge > métadonnées > page d'accueil GitHub. Seules les URL `https` valides sont
  gardées. Toute URL dont l'hôte est `cnuttens.me` (domaine retiré, sous-domaines compris) est
  écartée et la source suivante est essayée. `demoUrl: null` en surcharge retire l'URL
  définitivement.
- `cover` : la couverture locale de la surcharge l'emporte sur celle du dépôt.

Tri final : `featured` d'abord, puis `priority` croissante, puis `pushedAt` décroissant.

## README

- Source plafonnée à 60 000 caractères (`truncated: true` au-delà).
- Titres décalés : `h1` et `h2` → `h3`, `h3` → `h4`, plus profond → `h5` (le README s'insère sous
  un `h2` de la page).
- Images et badges supprimés.
- Liens relatifs réécrits vers `https://github.com/<owner>/<repo>/blob/<branche>/…`.
- `excerpt` : premier vrai paragraphe en texte brut, 280 caractères max, sinon `null`.
- `documented` : vrai si le dépôt a une description **ou** un extrait de README d'au moins
  80 caractères. Sinon le projet est listé en secondaire, sans fiche détaillée.
- `description` : description GitHub, espaces normalisés, 300 caractères max avec ellipse.

## Détection de la stack

Analyse statique uniquement, sur les fichiers repérés dans l'arbre à deux dossiers de profondeur au
plus, hors `node_modules`, `vendor`, `dist`, `build`, `.git`, dossiers de tests et de fixtures.

- **Lus** (12 par dépôt au plus) : `package.json`, `pyproject.toml`, `requirements.txt`
  (`-dev`, `-test`), `Cargo.toml`, `go.mod`, `docker-compose.yml` / `compose.yaml`.
- **Présence seule** (jamais téléchargés) : `Dockerfile`, `.github/workflows/*.yml`,
  `vite.config.*`, `next.config.*`, `astro.config.*`, `tailwind.config.*`, `firebase.json`,
  `biome.json`, etc.

Chaque paquet est confronté à la table `STACK_RULES` de `scripts/sync-github/stack-rules.ts`, qui
donne un nom d'affichage et un type : `core`, `infra` ou `tooling`. Un paquet absent de la table
n'est **pas** affiché. Les `devDependencies` (et groupes `dev`/`test` Python, `dev-dependencies`
Rust) comptent comme `tooling`. Les dépendances Go `// indirect` sont ignorées. Résultat
dédoublonné, ordonné `core` → `infra` → `tooling`, 14 entrées au plus.

Pour reconnaître une nouvelle technologie : ajouter une ligne à `STACK_RULES`. Pour corriger un
projet précis : déclarer `stack` dans sa surcharge.

Limite connue : une technologie appelée sans paquet dédié (API HTTP via `httpx`, par exemple) est
indétectable. Déclare-la dans `stack`.

## Mesures de sécurité

- **Lecture seule.** Uniquement des `GET` sur `api.github.com`. Aucun dépôt n'est modifié, aucun
  code distant n'est cloné, installé ni exécuté. Les scripts de `package.json`, `Dockerfile` et
  workflows ne sont jamais interprétés.
- **Texte distant = donnée.** README, descriptions et métadonnées ne sont jamais interprétés comme
  des instructions : ils ne peuvent modifier un champ que par les voies décrites ici, après
  validation.
- **Liste blanche de fichiers.** Seuls README, manifestes connus et fichiers `.portfolio/` déclarés
  sont téléchargés, et seulement s'ils figurent dans l'arbre git. Le client refuse en plus tout
  chemin ressemblant à un secret (`.env*`, clés, certificats, `credentials*`, `secrets*`, `.npmrc`,
  `.git/`…), tout chemin absolu ou contenant `..`. Liens symboliques et sous-modules sont ignorés.
- **Métadonnées strictes.** Schéma Zod fermé : URL `https` uniquement (`javascript:` refusé),
  chemins confinés à `.portfolio/`, longueurs bornées. Un fichier invalide est ignoré en bloc et
  son contenu n'est jamais recopié dans le journal.
- **HTML assaini.** Liste blanche : `h3`–`h5`, `p`, `br`, `hr`, listes, `pre`, `code`,
  `blockquote`, `em`, `strong`, `del`, tableaux, `a`. Attributs : `href` (`http`, `https`, `mailto`)
  et `rel="noopener noreferrer nofollow"` imposé sur les liens, `class="language-*"` sur `code`,
  `align` sur les cellules. Pas d'`img`, `script`, `iframe`, `svg`, `style`, `form`, gestionnaires
  d'événements, ni attribut `style`. Le contenu des `script` et `style` est supprimé avec la balise.
- **Images.** Formats `webp`, `avif`, `png`, `jpg` seulement, signature binaire vérifiée, taille
  plafonnée, nom de fichier local imposé, écriture confinée à `public/images/projects/synced/`.
  Pas de SVG.
- **Bornes réseau.** Délai de 15 s par requête, 3 nouvelles tentatives au plus, réponses plafonnées
  (512 Ko pour un fichier texte, 1,5 Mo pour une image), 30 pages de dépôts au plus, lien de
  pagination refusé s'il quitte l'API.
- **Jeton.** Transmis uniquement dans l'en-tête `Authorization`, jamais journalisé ni inclus dans un
  message d'erreur.
- **Dernière barrière.** Le catalogue entier est validé par `CatalogSchema` avant écriture.

Le site doit continuer à traiter `readme.html` et `remoteCaseStudy` comme le seul HTML distant
autorisé, et à échapper tous les autres champs texte (`description`, `excerpt`, `title`, `topics`).

## Comportement en cas d'échec

La synchronisation est **tout ou rien**.

| Situation | Résultat |
| --- | --- |
| Panne réseau, délai dépassé, 5xx persistant (liste ou dépôt) | code `1`, catalogue existant intact |
| Limite de débit (403/429 avec `x-ratelimit-remaining: 0` ou `retry-after`) | code `1`, pas de nouvelle tentative, heure de réinitialisation affichée |
| Jeton invalide (401) | code `1` |
| Surcharges absentes ou invalides | code `1`, aucun appel réseau |
| Catalogue généré non conforme au schéma | code `1` |
| Catalogue vide alors que le précédent ne l'était pas | code `1`, sauf `--allow-empty` |
| README absent, pas de manifeste, manifeste illisible | projet publié sans cette pièce |
| `.portfolio/project.json` invalide, image manquante ou invalide | avertissement, projet publié |

L'écriture passe par un fichier temporaire puis un renommage : le catalogue n'est jamais à moitié
écrit. En cas d'échec, le site se construit avec le dernier catalogue valide. Dans une CI, fais
échouer le job sur un code non nul plutôt que de publier.

## Déclenchement automatique

Trois possibilités, cumulables :

- **Planifié** : workflow `schedule` dans ce dépôt, qui lance `npm run sync` puis le build.
- **Manuel** : `workflow_dispatch`.
- **À la demande depuis un autre dépôt** : `repository_dispatch`, type d'événement
  `portfolio-refresh`.

Côté portfolio, le workflow de build doit écouter l'événement :

```yaml
on:
  repository_dispatch:
    types: [portfolio-refresh]
  workflow_dispatch:
  schedule:
    - cron: '0 5 * * *'
```

Dans un autre dépôt (MemStack, par exemple), pour rafraîchir le portfolio après un push sur la
branche principale :

```yaml
# .github/workflows/portfolio-refresh.yml
name: Rafraîchir le portfolio
on:
  push:
    branches: [main]
    paths:
      - 'README.md'
      - '.portfolio/**'
      - 'package.json'

permissions: {}

jobs:
  notify:
    runs-on: ubuntu-latest
    steps:
      - name: Déclencher la synchronisation du portfolio
        env:
          GH_TOKEN: ${{ secrets.PORTFOLIO_DISPATCH_TOKEN }}
        run: |
          gh api repos/ClemNTTS/clem-hub/dispatches \
            --method POST \
            -f event_type=portfolio-refresh
```

Le secret `PORTFOLIO_DISPATCH_TOKEN` est un jeton d'accès personnel **à granularité fine** :

- accès limité au **seul** dépôt `ClemNTTS/clem-hub` ;
- permission de dépôt **Contents : Read and write** (exigée par l'API `dispatches`), rien d'autre ;
- date d'expiration courte, à renouveler.

Ce jeton n'est pas créé par ce projet : à générer dans GitHub (Settings → Developer settings →
Fine-grained tokens), puis à enregistrer comme secret Actions dans chaque dépôt émetteur.
Vérifie la permission exacte exigée par l'API au moment de créer le jeton : GitHub fait évoluer ces
intitulés.

Un `repository_dispatch` ne transporte aucune donnée utilisée par la synchronisation : il ne fait
que la déclencher. La charge utile de l'événement (`client_payload`) ne doit jamais être lue par le
workflow du portfolio.

## Tests

```bash
npx vitest run tests/unit/sync
```

Les tests utilisent un faux `fetch` (`tests/unit/sync/helpers.ts`) et les fixtures de
`tests/fixtures/github/` ; aucun n'accède au réseau.
