## The problem

In many companies, a business process starts with an email: a supplier sending documents, an invoice, a job application. Someone reads it, copies the data, checks it, chases the missing document, then has to find the right case again when the reply lands three days later.

MailPilot turns those emails into structured, checked and auditable cases.

## The reference scenario

A supplier writes in with several attachments but forgets their bank details.

1. MailPilot receives the email, extracts the information and opens a case.
2. The completeness check finds the bank details are missing.
3. A follow-up request goes out automatically, in the same thread.
4. Three days later the supplier replies: the reply is attached to the existing case.
5. The IBAN is checked and the account holder compared with the company name.
6. A person reviews and decides.

Six demo scenarios ship with the repository, including an inconsistent account holder, an unreadable document and a prompt-injection attempt.

## AI where it helps, rules everywhere else

That is the stance of the project.

- **Extraction with Mistral**, with strict JSON output validated by Pydantic. A single repair attempt is allowed.
- **Deterministic checks** for what has to be exact: IBAN, cross-field consistency, completeness.
- **Imported content treated as untrusted data**: instruction attempts are flagged, then ignored.
- **Human review** with assignment, locking, decision and audit trail.
- **Searchable internal procedures** through hybrid search (pgvector), with mandatory citations. With no relevant passage, the interface says "Insufficient source".

## Architecture

```text
Next.js frontend ──┐
                   ├── FastAPI ── PostgreSQL + pgvector
IMAP / SMTP ───────┘      │
                          ├── Redis ── Celery workers
                          ├── S3 / MinIO storage
                          └── Mistral
```

The backend is a modular monolith: the API and the workers share the same models, but long-running operations never run inside an HTTP request. The pipeline has fourteen steps, from ingestion to indexing. Each one is persisted, idempotent and can be re-run on its own.

## Quality

- Backend: pytest, ruff and mypy. Frontend: lint, tests and Playwright.
- In CI, extraction goes through a deterministic double: no network calls, no cost.

## Project status

MailPilot is a personal project. It runs locally with Docker Compose, and a Bicep base prepares a deployment on Azure Container Apps. It is not software deployed at client sites.

Known limits: only simple Office placeholders are supported in templates, and OCR depends on Tesseract and its language packs.
