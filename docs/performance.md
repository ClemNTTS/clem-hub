# Performances mesurées

Mesures de **laboratoire** (pas des données d'utilisateurs réels), prises le 17 décembre 2026.

**Méthode** : Lighthouse, profil mobile par défaut (CPU ralenti ×4, réseau 4G simulé), Chromium headless, sur le build de production servi en local par `astro preview`. Un seul passage par page.

| Page | Performance | Accessibilité | Bonnes pratiques | SEO | LCP | CLS | TBT | Poids transféré |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | 87 | 100 | 100 | 100 | 1,9 s | 0 | 510 ms | 154 Ko |
| `/en/` | 99 | 100 | 100 | 100 | 1,2 s | 0,002 | 120 ms | 154 Ko |
| `/projects/` | 100 | 100 | 100 | 100 | 0,8 s | 0,007 | 0 ms | 137 Ko |
| `/projects/mailpilot/` | 100 | 100 | 100 | 100 | 0,9 s | 0,004 | 30 ms | 125 Ko |

## Lecture honnête

- `/` et `/en/` sont la même page. L'écart (87 contre 99) vient du temps de blocage, très variable d'un passage à l'autre sous ralentissement CPU. L'accueil se situe donc **entre 87 et 99** selon le passage : l'objectif de 90 n'est pas garanti à chaque mesure.
- Le temps de blocage vient de l'hydratation des démos et du canvas. Pistes si nécessaire : hydrater les démos de l'accueil au clic plutôt qu'à l'entrée à l'écran.
- INP non mesuré : il demande des interactions réelles.
- Le serveur local ne reproduit pas le CDN de GitHub Pages. À remesurer une fois le site en ligne (PageSpeed Insights).
- Aucune estimation d'empreinte carbone n'est avancée, faute de méthode de calcul sérieuse.

## Remesurer

```bash
npm run build && npm run preview
npx lighthouse http://localhost:4321/ --form-factor=mobile --view
```
