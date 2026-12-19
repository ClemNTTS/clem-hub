## Le point de départ

Avant de développer, j'étais coach sportif. Le plus difficile n'était pas d'expliquer un exercice, mais de faire en sorte que la personne revienne la semaine suivante. MemStack applique cette idée à l'apprentissage : peu à la fois, souvent, et au bon moment.

## Ce que fait le produit

MemStack est une application gratuite pour apprendre le développement, sans inscription. Une leçon courte introduit une notion, des cartes la font revenir au bon moment, des défis permettent de l'appliquer.

<img src="/images/projects/memstack/home.webp" width="1280" height="800" loading="lazy" alt="Accueil de l'atelier MemStack : la leçon du jour, le parcours actif et la progression avec Mémo." />

*L'accueil propose une seule action : la prochaine leçon ou les cartes à revoir.*

- **Leçons.** Mémo, le guide de l'atelier, alterne explications, exemples et questions. Un brouillon permet de reprendre une leçon après avoir fermé l'onglet.
- **Cartes.** Avant de retourner une carte, on essaie de retrouver l'idée. Ensuite, une seule réponse : oui ou non. Les révisions arrivent par lots de cinq cartes dues au maximum, les plus anciennes d'abord.
- **Défis.** On lit les fichiers d'un dossier et on juge cinq affirmations ; quatre bonnes réponses suffisent. Aucun code soumis n'est exécuté.

Niveaux, badges et séries rendent la progression visible, sans plafond quotidien.

<img src="/images/projects/memstack/lesson.webp" width="1280" height="800" loading="lazy" alt="Une leçon MemStack sur Docker : Mémo répond au choix de l'apprenant et explique la différence entre image et conteneur." />

*Une leçon : Mémo pose une situation, l'apprenant choisit, l'explication suit.*

## La règle de révision

Elle tient en deux phrases. Une carte vue pour la première fois, ou oubliée, revient 24 heures plus tard. Après un rappel réussi, le nouvel intervalle vaut au moins le précédent et tient compte du double du temps réellement écoulé, avec un plafond de 365 jours.

Révisée le jour prévu, une carte revient donc après 1, 2, 4, 8 puis 16 jours. La démonstration ci-dessus applique cette règle.

<img src="/images/projects/memstack/card.webp" width="1280" height="800" loading="lazy" alt="Une carte de révision MemStack : la question, la réponse révélée et les deux choix Non et Oui." />

*Une carte : on cherche de tête, on révèle, puis on répond oui ou non.*

## Le contenu

Chiffres documentés dans le dépôt au 19 décembre 2026. Ce sont des volumes de contenu pédagogique, pas des utilisateurs.

| Thèmes | Parcours | Leçons | Cartes | Défis |
| --- | --- | --- | --- | --- |
| 12 | 30 | 150 | 450 | 36 |

Chaque leçon vise une décision ou une explication précise en trois à cinq minutes. Les durées et la difficulté restent à éprouver en usage réel.

## Du compte au navigateur

Jusqu'en décembre 2026, MemStack demandait un compte et reposait sur Firebase, avec un second espace destiné aux équipes. J'ai tout ramené dans le navigateur : plus de compte, plus de serveur, plus d'abonnement.

- **Un site statique.** Le navigateur exécute React, calcule les échéances, corrige les défis et enregistre la progression. Aucun secret ni service d'identité n'est nécessaire.
- **La progression dans IndexedDB.** Un seul profil par navigateur, enregistré en bloc. Chaque écriture vérifie la révision relue dans la transaction : si un autre onglet a modifié le profil, l'écriture est refusée plutôt que d'écraser.
- **Hors ligne.** Une fois les ressources téléchargées, l'atelier se rouvre sans réseau.
- **Une sauvegarde que l'on emporte.** Le profil s'exporte en JSON et se restaure dans un autre navigateur, avec un aperçu avant remplacement.

Stack : React, TypeScript et Vite, publié sur [memstack.fr](https://memstack.fr) par GitHub Pages. Les tests tournent avec le lanceur intégré à Node.js.

## Limites assumées

- Pas de synchronisation entre appareils : la progression vit dans un navigateur, et la perdre est possible si l'on vide ses données sans sauvegarde.
- Les fichiers de sauvegarde ne sont pas chiffrés.
- La restauration manuelle sur le domaine final et le retour arrière complet restent à valider.
