/**
 * Démo « Talk to Data » : question → SQL → exécution → résultat.
 * La traduction question → SQL est simulée (correspondances préparées) ; l'exécution,
 * elle, est réelle : un mini-moteur SQL tourne dans le navigateur sur une table fictive.
 */
import { useMemo, useState } from 'preact/hooks';
import type { Lang } from '@/config/site';
import { SqlError, runQuery, type QueryResult, type Row } from '@/lib/demo/sql';
import './demos.css';

const factures: Row[] = [
  { id: 1, client: 'Nordlys', mois: '2026-01', montant: 4200, statut: 'payée' },
  { id: 2, client: 'Atelier Lumen', mois: '2026-01', montant: 1850, statut: 'payée' },
  { id: 3, client: 'Marée Haute', mois: '2026-01', montant: 6100, statut: 'en retard' },
  { id: 4, client: 'Nordlys', mois: '2026-02', montant: 3900, statut: 'payée' },
  { id: 5, client: 'Cobalt & Fils', mois: '2026-02', montant: 2700, statut: 'en attente' },
  { id: 6, client: 'Atelier Lumen', mois: '2026-02', montant: 2150, statut: 'payée' },
  { id: 7, client: 'Marée Haute', mois: '2026-02', montant: 5400, statut: 'payée' },
  { id: 8, client: 'Nordlys', mois: '2026-03', montant: 4650, statut: 'en attente' },
  { id: 9, client: 'Cobalt & Fils', mois: '2026-03', montant: 3100, statut: 'en retard' },
  { id: 10, client: 'Atelier Lumen', mois: '2026-03', montant: 1990, statut: 'payée' },
  { id: 11, client: 'Marée Haute', mois: '2026-03', montant: 7250, statut: 'en attente' },
  { id: 12, client: 'Cobalt & Fils', mois: '2026-01', montant: 2400, statut: 'payée' },
];

const copy = {
  fr: {
    ask: 'Poser une question',
    generated: 'Requête générée',
    edit: 'Tu peux la modifier, puis l’exécuter.',
    run: 'Exécuter',
    result: 'Résultat',
    rows: (n: number) => `${n} ligne${n > 1 ? 's' : ''}`,
    error: 'Erreur',
    schema: 'Table fictive',
    note: 'Simulation : la traduction en SQL est préparée à l’avance, l’exécution se fait dans ton navigateur sur 12 factures fictives. Dans l’application réelle, un modèle de langage génère la requête, et elle peut être fausse.',
    presets: [
      { q: 'Quel est le total facturé par client ?', sql: 'SELECT client, SUM(montant) AS total\nFROM factures\nGROUP BY client\nORDER BY total DESC' },
      { q: 'Quelles factures sont en retard ?', sql: "SELECT id, client, mois, montant\nFROM factures\nWHERE statut = 'en retard'\nORDER BY montant DESC" },
      { q: 'Combien a-t-on facturé chaque mois ?', sql: 'SELECT mois, SUM(montant) AS total, COUNT(*) AS factures\nFROM factures\nGROUP BY mois\nORDER BY mois' },
      { q: 'Quelle est la plus grosse facture de mars ?', sql: "SELECT client, montant\nFROM factures\nWHERE mois = '2026-03'\nORDER BY montant DESC\nLIMIT 1" },
    ],
  },
  en: {
    ask: 'Ask a question',
    generated: 'Generated query',
    edit: 'You can edit it, then run it.',
    run: 'Run',
    result: 'Result',
    rows: (n: number) => `${n} row${n > 1 ? 's' : ''}`,
    error: 'Error',
    schema: 'Fictional table',
    note: 'Simulation: the translation to SQL is prepared in advance; the query really runs in your browser on 12 fictional invoices. In the real application a language model generates the query, and it can be wrong.',
    presets: [
      { q: 'What is the total billed per client?', sql: 'SELECT client, SUM(montant) AS total\nFROM factures\nGROUP BY client\nORDER BY total DESC' },
      { q: 'Which invoices are overdue?', sql: "SELECT id, client, mois, montant\nFROM factures\nWHERE statut = 'en retard'\nORDER BY montant DESC" },
      { q: 'How much did we bill each month?', sql: 'SELECT mois, SUM(montant) AS total, COUNT(*) AS factures\nFROM factures\nGROUP BY mois\nORDER BY mois' },
      { q: 'What is the largest invoice in March?', sql: "SELECT client, montant\nFROM factures\nWHERE mois = '2026-03'\nORDER BY montant DESC\nLIMIT 1" },
    ],
  },
};

function execute(sql: string): { result?: QueryResult; error?: string } {
  try {
    return { result: runQuery(sql, { factures }) };
  } catch (e) {
    return { error: e instanceof SqlError ? e.message : 'Requête invalide' };
  }
}

export default function TalkToData({ lang }: { lang: Lang }) {
  const c = copy[lang];
  const [active, setActive] = useState(0);
  const [sql, setSql] = useState(c.presets[0]!.sql);
  const [output, setOutput] = useState(() => execute(c.presets[0]!.sql));
  const fmt = useMemo(() => new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-GB'), [lang]);

  const choose = (i: number) => {
    setActive(i);
    setSql(c.presets[i]!.sql);
    setOutput(execute(c.presets[i]!.sql));
  };

  return (
    <div class="demo ttd">
      <div class="ttd__ask">
        <p class="eyebrow demo__h">{c.ask}</p>
        <div class="ttd__chips">
          {c.presets.map((p, i) => (
            <button key={p.q} type="button" aria-pressed={active === i} onClick={() => choose(i)}>
              {p.q}
            </button>
          ))}
        </div>
        <p class="ttd__schema mono">
          {c.schema} : factures(id, client, mois, montant, statut)
        </p>
      </div>

      <div class="ttd__sql">
        <label class="eyebrow" for="ttd-sql">
          {c.generated}
        </label>
        <textarea
          id="ttd-sql"
          rows={5}
          spellcheck={false}
          value={sql}
          onInput={(e) => {
            setSql((e.target as HTMLTextAreaElement).value);
            setActive(-1);
          }}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') setOutput(execute(sql));
          }}
        />
        <div class="ttd__run">
          <span>{c.edit}</span>
          <button type="button" class="btn" onClick={() => setOutput(execute(sql))}>
            {c.run} <kbd>Ctrl ↵</kbd>
          </button>
        </div>
      </div>

      <div class="ttd__result" aria-live="polite">
        <p class="eyebrow demo__h">
          {output.error ? c.error : `${c.result} · ${c.rows(output.result?.rows.length ?? 0)}`}
        </p>
        {output.error && <p class="ttd__error">{output.error}</p>}
        {output.result && (
          <div class="ttd__table">
            <table>
              <thead>
                <tr>
                  {output.result.columns.map((col) => (
                    <th key={col} scope="col">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {output.result.rows.map((row, i) => (
                  <tr key={i} style={{ '--i': i }}>
                    {row.map((cell, j) => (
                      <td key={j} data-num={typeof cell === 'number'}>
                        {typeof cell === 'number' && output.result!.columns[j] !== 'id' ? fmt.format(cell) : cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <p class="sim-note">{c.note}</p>
    </div>
  );
}
