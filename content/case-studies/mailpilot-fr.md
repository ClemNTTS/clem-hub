## Le problème

Dans beaucoup d'entreprises, un processus métier commence par un e-mail : un fournisseur qui envoie ses pièces, une facture, une candidature. Quelqu'un lit, recopie, vérifie, relance quand il manque un document, puis retrouve le bon dossier quand la réponse arrive trois jours plus tard.

MailPilot transforme ces e-mails en dossiers structurés, contrôlés et auditables.

<img src="/images/projects/mailpilot/case.webp" width="1280" height="800" loading="lazy" alt="Fiche d'un dossier fournisseur dans MailPilot : état, complétude, e-mail source et données extraites avec leur niveau de confiance." />

*Fiche d'un dossier. Toutes les données affichées sont fictives.*

## Le scénario de référence

Un fournisseur écrit avec plusieurs pièces jointes, mais oublie son RIB.

1. MailPilot reçoit l'e-mail, extrait les informations et ouvre un dossier.
2. Le contrôle de complétude constate que le RIB manque.
3. Une demande de complément part automatiquement, dans le même fil.
4. Trois jours plus tard, le fournisseur répond : la réponse est rattachée au dossier existant.
5. L'IBAN est contrôlé, le titulaire comparé à la raison sociale.
6. Une personne relit et décide.

Six scénarios de démonstration sont fournis dans le dépôt, dont un titulaire incohérent, un document illisible et une tentative d'injection d'instructions.

## L'IA là où elle sert, des règles partout ailleurs

C'est le parti pris du projet.

- **Un moteur d'IA au choix**, réglé dans l'application : OpenAI, Mistral, OpenRouter, tout service au format OpenAI, ou un modèle local servi par Ollama. Avec un modèle local, aucun contenu ne quitte l'installation. Sans moteur, MailPilot ne traite aucun e-mail et l'affiche.
- **Une sortie contrainte.** La réponse du modèle est un JSON strict validé par Pydantic, avec une seule tentative de réparation.
- **Des contrôles déterministes après le modèle** pour ce qui doit être exact : IBAN, cohérences entre champs, complétude. Une valeur absente de la source perd sa confiance et part en revue.
- **Des contenus importés traités comme des données non fiables** : les tentatives d'instruction sont signalées puis ignorées.
- **Une revue humaine** avec affectation, verrouillage, décision et journal d'audit.
- **Des procédures internes interrogeables**, avec citations obligatoires. Sans passage pertinent, l'interface affiche « Source insuffisante ».

<img src="/images/projects/mailpilot/case-procedures.webp" width="1280" height="800" loading="lazy" alt="Onglet Procédures d'un dossier : une consigne appuyée par la citation d'une procédure, et une alerte marquée « Source insuffisante »." />

*Chaque consigne est suivie du passage qui la justifie. Quand rien ne la confirme, MailPilot le dit.*

## Mesurer plutôt que supposer

Je ne voulais pas affirmer que l'extraction « marche ». Le dépôt contient un banc d'évaluation hors ligne : des cas annotés à la main, tous fictifs, et pour chaque champ une issue parmi correct, faux, manqué, inventé.

Mesures documentées dans le dépôt, décembre 2026, sur le parcours fournisseur (22 cas) :

| Moteur | F1 | Dossiers sans erreur | Valeurs auto-acceptées fausses |
| --- | --- | --- | --- |
| Expressions régulières (plancher de test) | 70,3&nbsp;% | 31,8&nbsp;% | 7,3&nbsp;% |
| Modèle local `qwen2.5:3b` | 65,4&nbsp;% | 22,7&nbsp;% | 26,8&nbsp;% |
| Modèle local `qwen2.5:7b` | 98,3&nbsp;% | 90,9&nbsp;% | 2,2&nbsp;% |

Ce que j'en retiens :

- **Le petit modèle fait pire que les expressions régulières** : plus d'une valeur auto-acceptée sur quatre est fausse. L'application l'indique à l'écran au moment du choix.
- **L'ordre du schéma compte.** Demander la preuve avant la valeur donne 98,3&nbsp;% de F1 ; l'ordre inverse, mesuré puis rejeté, 85,2&nbsp;%.
- **Sur le parcours sinistre, le même modèle ne doit pas être auto-validé** : 3 valeurs fausses sur 34 passeraient le seuil automatique.

Ces chiffres ont une portée limitée : 32 cas au total, rédigés pour le dépôt et non issus de courriers réels, mesurés sur une seule machine. C'est assez pour détecter une régression, trop peu pour annoncer un taux de production. L'OCR n'est pas mesuré.

<img src="/images/projects/mailpilot/settings-ai.webp" width="1280" height="800" loading="lazy" alt="Écran de réglage du moteur d'IA : choix du fournisseur et du modèle local, avec la mention des modèles mesurés ou non par les évaluations." />

*Le choix du moteur affiche ce qui a été mesuré, et ce qui ne l'a pas été.*

## Architecture

```text
frontend Next.js ──┐
                   ├── FastAPI ── PostgreSQL + pgvector
IMAP / SMTP ───────┘      │
                          ├── Redis ── workers Celery
                          ├── stockage S3 / MinIO
                          └── moteur d'IA : service hébergé ou Ollama local
```

Le backend est un monolithe modulaire : l'API et les workers partagent les mêmes modèles, mais les opérations longues ne s'exécutent jamais dans une requête HTTP. Le pipeline compte quatorze étapes, de l'ingestion à l'indexation. Chacune est persistée, idempotente et relançable séparément.

L'interface a été refaite sur shadcn/ui. D'autres logiciels peuvent lire ou piloter les dossiers avec des clés d'API en lecture seule ou en écriture, et recevoir des événements signés.

## Installation et qualité

- **Un seul fichier Docker Compose** suffit pour installer une version publiée, sans cloner le dépôt : les secrets sont générés au premier démarrage, et des profils optionnels ajoutent HTTPS, le modèle local et la sauvegarde de la base.
- **Tests** : pytest, ruff et mypy côté backend ; lint, tests et Playwright côté frontend.
- **En CI**, l'extraction passe par un double déterministe, sans appel réseau ni coût, avec un plancher de qualité imposé.

## État du projet

MailPilot est un projet personnel, en version 0.3.1 au 19 décembre 2026. Il s'installe en local avec Docker Compose, et une base Bicep prépare un déploiement sur Azure Container Apps. Ce n'est pas un logiciel déployé chez des clients.

Limites connues : seuls les placeholders Office simples sont pris en charge dans les modèles, l'OCR dépend de Tesseract et de ses packs de langues, et la sauvegarde outillée ne couvre que la base, pas les documents.
