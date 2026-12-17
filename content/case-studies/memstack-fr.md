## Le point de départ

Avant de développer, j'étais coach sportif. Le plus difficile n'était pas d'expliquer un exercice, mais de faire en sorte que la personne revienne la semaine suivante. MemStack applique cette idée à l'apprentissage : peu à la fois, souvent, et au bon moment.

## Ce que fait le produit

MemStack repose sur des leçons courtes et la répétition espacée. Une leçon alterne explications, exemples et questions, puis introduit ses cartes. Les révisions arrivent par lots de cinq cartes arrivées à échéance. Après avoir retourné une carte, une seule question : « Avais-tu retrouvé la réponse ? » Oui ou non.

Deux espaces partagent le même compte, avec des contenus, des progressions et des classements séparés :

- **Développement**, pour consolider des connaissances techniques ;
- **Entreprise**, pour apprendre à travailler avec l'IA en équipe.

Niveaux, badges, séries et classements accompagnent la progression.

## Les volumes de contenu

Chiffres documentés dans le dépôt au 17 octobre 2026. Ce sont des volumes de contenu pédagogique, pas des utilisateurs.

| Espace | Contenu |
| --- | --- |
| Développement | 12 thèmes, 30 parcours, 150 leçons, 450 cartes, 36 défis |
| Entreprise | 40 missions, 120 cartes, 11 mises en situation (ressources historiques comprises) |

## Architecture

- **Frontend** : React, TypeScript et Vite, publié en statique sur [memstack.fr](https://memstack.fr) par GitHub Actions.
- **Backend** : Firebase. Authentification, Firestore pour la progression et les préférences, fonctions serveur pour tout ce qui ne doit pas dépendre du navigateur.
- **Paiement** : une intégration Stripe existe et a été recettée en mode test. L'ouverture commerciale n'est pas faite.

## Choix techniques

- **Les règles vivent côté serveur.** Les quotas quotidiens et la correction des défis sont contrôlés par le serveur, pas par le client.
- **Une sauvegarde n'est confirmée qu'après accusé du serveur.** Le cache local sert à reprendre une sauvegarde interrompue, pas à faire semblant d'avoir enregistré.
- **Les autorisations sont testées sur émulateurs.** Le workflow de déploiement exécute les tests et vérifie les règles d'accès avant de publier.

## Limites assumées

- Pas d'apprentissage hors ligne : il faut une connexion et un compte.
- Les abonnements sont implémentés mais fermés.
