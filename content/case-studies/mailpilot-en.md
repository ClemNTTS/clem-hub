## The problem

In many companies, a business process starts with an email: a supplier sending documents, an invoice, a job application. Someone reads it, copies the data, checks it, chases the missing document, then has to find the right case again when the reply lands three days later.

MailPilot turns those emails into structured, checked and auditable cases.

<img src="/images/projects/mailpilot/case.webp" width="1280" height="800" loading="lazy" alt="A supplier case in MailPilot: status, completeness, source email and extracted data with their confidence level. The interface is in French." />

*A case page. The interface is in French; all data shown is fictional.*

## The reference scenario

A supplier writes in with several attachments but forgets their bank details.

1. MailPilot receives the email, extracts the information and opens a case.
2. The completeness check notices the bank details are missing.
3. A request for the missing document goes out automatically, in the same thread.
4. Three days later the supplier replies: the reply is attached to the existing case.
5. The IBAN is checked and the account holder compared with the company name.
6. A person reviews and decides.

Six demo scenarios ship with the repository, including a mismatched account holder, an unreadable document and a prompt-injection attempt.

## AI where it helps, rules everywhere else

That is the stance of the project.

- **An AI engine of your choice**, set in the app: OpenAI, Mistral, OpenRouter, any OpenAI-compatible service, or a local model served by Ollama. With a local model, no content leaves the installation. Without an engine, MailPilot processes no email and says so.
- **Constrained output.** The model's answer is strict JSON validated by Pydantic, with a single repair attempt.
- **Deterministic checks after the model** for what must be exact: IBAN, cross-field consistency, completeness. A value absent from the source loses its confidence and goes to review.
- **Imported content treated as untrusted data**: instruction attempts are flagged, then ignored.
- **Human review** with assignment, locking, decision and audit log.
- **Searchable internal procedures**, with mandatory citations. When no passage is relevant, the interface says "Insufficient source".

<img src="/images/projects/mailpilot/case-procedures.webp" width="1280" height="800" loading="lazy" alt="The Procedures tab of a case: an instruction backed by a quoted procedure, and an alert marked as having an insufficient source." />

*Each instruction is followed by the passage that supports it. When nothing confirms it, MailPilot says so.*

## Measuring rather than assuming

I did not want to claim that extraction "works". The repository contains an offline evaluation bench: hand-annotated cases, all fictional, and for each field one outcome among correct, wrong, missed and invented.

Measurements documented in the repository, December 2026, on the supplier track (22 cases):

| Engine | F1 | Cases with no error | Wrong auto-accepted values |
| --- | --- | --- | --- |
| Regular expressions (test baseline) | 70.3% | 31.8% | 7.3% |
| Local model `qwen2.5:3b` | 65.4% | 22.7% | 26.8% |
| Local model `qwen2.5:7b` | 98.3% | 90.9% | 2.2% |

What I take from it:

- **The small model does worse than regular expressions**: more than one auto-accepted value in four is wrong. The app says so on screen when you pick it.
- **Schema order matters.** Asking for the evidence before the value gives an F1 of 98.3%; the reverse order, measured then rejected, 85.2%.
- **On the insurance-claim track, the same model must not be auto-validated**: 3 wrong values out of 34 would pass the automatic threshold.

These figures have a limited scope: 32 cases in total, written for the repository rather than taken from real mail, measured on a single machine. Enough to catch a regression, too few to announce a production rate. OCR is not measured.

<img src="/images/projects/mailpilot/settings-ai.webp" width="1280" height="800" loading="lazy" alt="The AI engine settings screen: choice of provider and local model, with a note on which models the evaluations did or did not measure." />

*Choosing an engine shows what has been measured, and what has not.*

## Architecture

```text
Next.js frontend ──┐
                   ├── FastAPI ── PostgreSQL + pgvector
IMAP / SMTP ───────┘      │
                          ├── Redis ── Celery workers
                          ├── S3 / MinIO storage
                          └── AI engine: hosted service or local Ollama
```

The backend is a modular monolith: the API and the workers share the same models, but long operations never run inside an HTTP request. The pipeline has fourteen steps, from ingestion to indexing. Each one is persisted, idempotent and can be re-run on its own.

The interface was rebuilt on shadcn/ui. Other software can read or drive cases with read-only or read-write API keys, and receive signed events.

## Installation and quality

- **A single Docker Compose file** is enough to install a published version, without cloning the repository: secrets are generated on first start, and optional profiles add HTTPS, the local model and database backups.
- **Tests**: pytest, ruff and mypy on the backend; lint, tests and Playwright on the frontend.
- **In CI**, extraction goes through a deterministic stand-in, with no network call and no cost, and a quality floor is enforced.

## Project status

MailPilot is a personal project, at version 0.3.1 as of 19 December 2026. It installs locally with Docker Compose, and a Bicep base prepares a deployment on Azure Container Apps. It is not software deployed at customers.

Known limits: only simple Office placeholders are supported in templates, OCR depends on Tesseract and its language packs, and the built-in backup covers the database only, not the documents.
