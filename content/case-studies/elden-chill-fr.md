## Le projet

Elden Chill est un jeu de rôle incrémental qui se joue dans le navigateur. On prépare son personnage, on part en expédition, il combat automatiquement, et l'on décide quand se replier au camp.

C'est un projet de fan, à but non lucratif, sans aucun lien avec FromSoftware. Elden Ring et son univers appartiennent à FromSoftware Inc.

## La boucle de jeu

- **Gestion du risque.** Les runes gagnées en expédition ne sont pas acquises : une défaite avant le repli, et tout est perdu.
- **Ferveur.** Chaque cycle enchaîné sans repli augmente la prime et durcit les ennemis. La prime n'est versée qu'au repli volontaire.
- **Builds à trois emplacements.** Arme, armure, accessoire : peu de choix, donc des choix qui comptent. Trois panoplies enregistrées se rechargent d'un geste.
- **Contrats de zone.** Un objectif à la fois, qui donne une raison de revenir dans les zones déjà dépassées.

## Ce qui est intéressant côté technique

**Aucun framework, aucune dépendance, aucun outil de build.** JavaScript en modules ES, HTML et CSS.

**Une architecture en deux couches, vérifiée par un test.** Les modules de données ne doivent jamais importer l'affichage. Des cycles traversaient cette frontière et rendaient le moteur impossible à importer hors navigateur, donc impossible à tester. Un test garde désormais la frontière.

**Un moteur testable sans navigateur.** La suite tourne avec le lanceur de tests intégré à Node et un bouchon de DOM. Chaque cas vient d'une régression réelle, validé en réintroduisant le bug d'origine.

**Une sauvegarde scellée, présentée honnêtement.** La progression vit dans le `localStorage`, dans une enveloppe signée par HMAC-SHA256 qui détecte les retouches manuelles. La clé est livrée avec le jeu : le but est d'empêcher l'édition triviale, pas de protéger un secret.

**Une dette de lint traitée progressivement.** En CI, le lint est bloquant sur les fichiers modifiés par la branche et informatif sur le reste.
