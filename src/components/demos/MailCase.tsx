/**
 * Démo MailPilot : le scénario « RIB manquant », pas à pas.
 * Données entièrement fictives. Seul le contrôle d'IBAN est un vrai calcul (modulo 97).
 */
import { useState } from 'preact/hooks';
import type { Lang } from '@/config/site';
import { ibanRemainder } from '@/lib/demo/iban';
import './demos.css';

/** IBAN d'exemple publié dans la documentation bancaire française — il ne désigne aucun compte réel. */
const DEMO_IBAN = 'FR76 3000 6000 0112 3456 7890 189';

const copy = {
  fr: {
    inbox: 'Boîte de réception',
    caseTitle: 'Dossier fournisseur',
    caseRef: 'Réf. FRN-0042',
    empty: 'Le dossier se construit au fil des e-mails.',
    fields: 'Informations extraites',
    pieces: 'Pièces attendues',
    audit: 'Journal d’audit',
    next: 'Étape suivante',
    restart: 'Rejouer le scénario',
    approve: 'Valider le dossier',
    step: 'Étape',
    ai: 'IA',
    rule: 'Règle',
    human: 'Humain',
    missing: 'manquant',
    received: 'reçu',
    note: 'Simulation : fournisseur, e-mails et pièces sont fictifs. Le contrôle d’IBAN, lui, est réellement calculé.',
    status: ['En attente', 'Reçu', 'Extraction', 'Incomplet', 'Complément demandé', 'Complété', 'Contrôlé', 'Validé'],
    labels: { company: 'Raison sociale', contact: 'Contact', email: 'E-mail', iban: 'IBAN', holder: 'Titulaire du compte' },
    docs: ['Extrait Kbis', 'Attestation de vigilance', 'Fiche fournisseur', 'RIB'],
    mails: [
      { from: 'Camille Roux', subject: 'Ouverture de compte fournisseur', when: 'Lundi 09:12', files: ['kbis.pdf', 'attestation-vigilance.pdf', 'fiche-fournisseur.docx'] },
      { from: 'MailPilot', subject: 'Re: Ouverture de compte fournisseur — pièce manquante', when: 'Lundi 09:13', files: [] as string[], auto: true },
      { from: 'Camille Roux', subject: 'Re: Ouverture de compte fournisseur — pièce manquante', when: 'Jeudi 14:40', files: ['rib.pdf'] },
    ],
    steps: [
      { title: 'Un e-mail arrive', text: 'Un nouveau fournisseur écrit avec trois pièces jointes. MailPilot ouvre un dossier.' },
      { title: 'Extraction', text: 'Le modèle lit l’e-mail et les pièces, puis renvoie un JSON strict. Chaque champ est validé avant d’entrer dans le dossier.' },
      { title: 'Contrôle de complétude', text: 'Règle déterministe : quatre pièces sont attendues, trois sont là. Le RIB manque.' },
      { title: 'Demande de complément', text: 'Une réponse part automatiquement dans le même fil pour demander le RIB.' },
      { title: 'Trois jours plus tard', text: 'Le fournisseur répond. Le message est rattaché au dossier existant, pas à un nouveau.' },
      { title: 'Contrôles', text: 'L’IBAN est vérifié par calcul, le titulaire est comparé à la raison sociale. Aucun modèle de langage ici.' },
      { title: 'Validation humaine', text: 'Tout est prêt, mais la décision appartient à une personne.' },
      { title: 'Dossier validé', text: 'Chaque étape est tracée : qui, quoi, quand, et sur quelle preuve.' },
    ],
    auditLines: [
      'E-mail reçu, dossier FRN-0042 créé',
      'Extraction : 3 champs validés par schéma',
      'Complétude : RIB manquant',
      'Réponse automatique envoyée (demande de RIB)',
      'Réponse rattachée au dossier FRN-0042 (même fil)',
      (r: number) => `IBAN : modulo 97 = ${r} → valide · titulaire cohérent`,
      'En attente de revue',
      'Dossier validé par un relecteur',
    ] as Array<string | ((r: number) => string)>,
  },
  en: {
    inbox: 'Inbox',
    caseTitle: 'Supplier case',
    caseRef: 'Ref. FRN-0042',
    empty: 'The case builds up as emails come in.',
    fields: 'Extracted information',
    pieces: 'Expected documents',
    audit: 'Audit trail',
    next: 'Next step',
    restart: 'Replay the scenario',
    approve: 'Approve the case',
    step: 'Step',
    ai: 'AI',
    rule: 'Rule',
    human: 'Human',
    missing: 'missing',
    received: 'received',
    note: 'Simulation: the supplier, emails and documents are fictional. The IBAN check, however, is genuinely computed.',
    status: ['Waiting', 'Received', 'Extracting', 'Incomplete', 'Follow-up sent', 'Completed', 'Checked', 'Approved'],
    labels: { company: 'Company name', contact: 'Contact', email: 'Email', iban: 'IBAN', holder: 'Account holder' },
    docs: ['Company registration', 'Compliance certificate', 'Supplier form', 'Bank details (RIB)'],
    mails: [
      { from: 'Camille Roux', subject: 'New supplier account', when: 'Monday 09:12', files: ['kbis.pdf', 'attestation-vigilance.pdf', 'fiche-fournisseur.docx'] },
      { from: 'MailPilot', subject: 'Re: New supplier account — missing document', when: 'Monday 09:13', files: [] as string[], auto: true },
      { from: 'Camille Roux', subject: 'Re: New supplier account — missing document', when: 'Thursday 14:40', files: ['rib.pdf'] },
    ],
    steps: [
      { title: 'An email arrives', text: 'A new supplier writes in with three attachments. MailPilot opens a case.' },
      { title: 'Extraction', text: 'The model reads the email and attachments and returns strict JSON. Each field is validated before it enters the case.' },
      { title: 'Completeness check', text: 'Deterministic rule: four documents are expected, three are there. The bank details are missing.' },
      { title: 'Follow-up request', text: 'A reply goes out automatically in the same thread, asking for the bank details.' },
      { title: 'Three days later', text: 'The supplier replies. The message is attached to the existing case, not a new one.' },
      { title: 'Checks', text: 'The IBAN is verified by computation and the account holder is compared with the company name. No language model here.' },
      { title: 'Human review', text: 'Everything is ready, but the decision belongs to a person.' },
      { title: 'Case approved', text: 'Every step is logged: who, what, when, and on what evidence.' },
    ],
    auditLines: [
      'Email received, case FRN-0042 created',
      'Extraction: 3 fields validated against the schema',
      'Completeness: bank details missing',
      'Automatic reply sent (bank details requested)',
      'Reply attached to case FRN-0042 (same thread)',
      (r: number) => `IBAN: modulo 97 = ${r} → valid · holder consistent`,
      'Awaiting review',
      'Case approved by a reviewer',
    ] as Array<string | ((r: number) => string)>,
  },
};

const COMPANY = 'Atelier Lumen SARL';

export default function MailCase({ lang }: { lang: Lang }) {
  const c = copy[lang];
  const [step, setStep] = useState(0);
  const last = c.steps.length - 1;
  const remainder = ibanRemainder(DEMO_IBAN) ?? 0;

  const mailsShown = step >= 4 ? 3 : step >= 3 ? 2 : 1;
  const hasFields = step >= 1;
  const hasRib = step >= 4;
  const checked = step >= 5;
  const tone = step === 2 || step === 3 ? 'warn' : step >= 5 ? 'ok' : 'idle';
  const who = [null, 'ai', 'rule', 'rule', 'rule', 'rule', 'human', 'human'][step] as 'ai' | 'rule' | 'human' | null;

  const fields: Array<[string, string | null, 'ai' | 'rule' | null]> = [
    [c.labels.company, hasFields ? COMPANY : null, 'ai'],
    [c.labels.contact, hasFields ? 'Camille Roux' : null, 'ai'],
    [c.labels.email, hasFields ? 'camille.roux@atelier-lumen.example' : null, 'ai'],
    [c.labels.iban, hasRib ? DEMO_IBAN : null, checked ? 'rule' : 'ai'],
    [c.labels.holder, hasRib ? COMPANY : null, checked ? 'rule' : 'ai'],
  ];

  return (
    <div class="demo mail" data-tone={tone}>
      <div class="mail__grid">
        <section class="mail__inbox" aria-label={c.inbox}>
          <p class="eyebrow demo__h">{c.inbox}</p>
          <ul role="list">
            {c.mails.slice(0, mailsShown).map((m, i) => (
              <li key={i} class="mail__msg" data-auto={'auto' in m && m.auto} data-new={i === mailsShown - 1}>
                <span class="mail__from">
                  {m.from}
                  <time>{m.when}</time>
                </span>
                <span class="mail__subject">{m.subject}</span>
                {m.files.length > 0 && (
                  <span class="mail__files">
                    {m.files.map((f) => (
                      <span class="tag" key={f}>
                        {f}
                      </span>
                    ))}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section class="mail__case" aria-label={c.caseTitle}>
          <header class="mail__casehead">
            <div>
              <p class="demo__h">{c.caseTitle}</p>
              <span class="mono">{c.caseRef}</span>
            </div>
            <span class="mail__status" data-tone={tone}>
              {c.status[step]}
            </span>
          </header>

          <dl class="mail__fields" aria-label={c.fields}>
            {fields.map(([label, value, origin]) => (
              <div key={label} data-filled={value !== null}>
                <dt>{label}</dt>
                <dd>
                  {value ?? '—'}
                  {value && origin && (
                    <span class="mail__origin" data-origin={origin}>
                      {origin === 'ai' ? c.ai : `✓ ${c.rule}`}
                    </span>
                  )}
                </dd>
              </div>
            ))}
          </dl>

          <ul class="mail__pieces" role="list" aria-label={c.pieces}>
            {c.docs.map((doc, i) => {
              const ok = i < 3 ? step >= 1 : hasRib;
              const flagged = i === 3 && step >= 2 && !hasRib;
              return (
                <li key={doc} data-ok={ok} data-flagged={flagged}>
                  <span aria-hidden="true">{ok ? '✓' : flagged ? '!' : '·'}</span>
                  {doc}
                  <span class="sr-only">{ok ? c.received : c.missing}</span>
                </li>
              );
            })}
          </ul>

          <ol class="mail__audit" aria-label={c.audit}>
            {c.auditLines.slice(0, step + 1).map((line, i) => (
              <li key={i}>{typeof line === 'function' ? line(remainder) : line}</li>
            ))}
          </ol>
        </section>
      </div>

      <div class="mail__bar">
        <div class="mail__step" aria-live="polite">
          <span class="eyebrow">
            {c.step} {step + 1}/{c.steps.length}
            {who && (
              <span class="mail__origin" data-origin={who}>
                {who === 'ai' ? c.ai : who === 'rule' ? c.rule : c.human}
              </span>
            )}
          </span>
          <strong>{c.steps[step]!.title}</strong>
          <p>{c.steps[step]!.text}</p>
        </div>
        {step < last ? (
          <button type="button" class="btn btn--primary" onClick={() => setStep((s) => s + 1)}>
            {step === last - 1 ? c.approve : c.next} <span class="arrow" aria-hidden="true">→</span>
          </button>
        ) : (
          <button type="button" class="btn" onClick={() => setStep(0)}>
            {c.restart}
          </button>
        )}
      </div>
      <div class="mail__progress" aria-hidden="true">
        <span style={{ scale: `${(step + 1) / c.steps.length} 1` }} />
      </div>
      <p class="sim-note">{c.note}</p>
    </div>
  );
}
