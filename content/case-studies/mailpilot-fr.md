## Le problème

Dans beaucoup d'entreprises, un processus métier commence par un e-mail : un fournisseur qui envoie ses pièces, une facture, une candidature. Quelqu'un lit, recopie, vérifie, relance quand il manque un document, puis retrouve le bon dossier quand la réponse arrive trois jours plus tard.

MailPilot transforme ces e-mails en dossiers structurés, contrôlés et auditables.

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

- **Extraction par Mistral**, avec une sortie JSON stricte validée par Pydantic. Une seule tentative de réparation est autorisée.
- **Contrôles déterministes** pour ce qui doit être exact : IBAN, cohérences entre champs, complétude.
- **Contenus importés traités comme des données non fiables** : les tentatives d'instruction sont signalées puis ignorées.
- **Revue humaine** avec affectation, verrouillage, décision et journal d'audit.
- **Procédures internes interrogeables** par recherche hybride (pgvector), avec citations obligatoires. Sans passage pertinent, l'interface affiche « Source insuffisante ».

## Architecture

```text
frontend Next.js ──┐
                   ├── FastAPI ── PostgreSQL + pgvector
IMAP / SMTP ───────┘      │
                          ├── Redis ── workers Celery
                          ├── stockage S3 / MinIO
                          └── Mistral
```

Le backend est un monolithe modulaire : l'API et les workers partagent les mêmes modèles, mais les opérations longues ne s'exécutent jamais dans une requête HTTP. Le pipeline compte quatorze étapes, de l'ingestion à l'indexation. Chacune est persistée, idempotente et relançable séparément.

## Qualité

- Backend : pytest, ruff et mypy. Frontend : lint, tests et Playwright.
- En CI, l'extraction passe par un double déterministe : aucun appel réseau, aucun coût.

## État du projet

MailPilot est un projet personnel. Il tourne en local avec Docker Compose, et une base Bicep prépare un déploiement sur Azure Container Apps. Ce n'est pas un logiciel déployé chez des clients.

Limites connues : seuls les placeholders Office simples sont pris en charge dans les modèles, et l'OCR dépend de Tesseract et de ses packs de langues.
