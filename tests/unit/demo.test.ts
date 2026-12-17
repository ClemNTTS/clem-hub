import { describe, expect, it } from 'vitest';
import { ibanRemainder, isValidIban } from '../../src/lib/demo/iban';
import { SqlError, runQuery } from '../../src/lib/demo/sql';
import { INTERVALS_DAYS, intervalFor, nextLevel } from '../../src/lib/demo/srs';

describe('contrôle IBAN', () => {
  it('valide l’IBAN d’exemple de la démo', () => {
    expect(ibanRemainder('FR76 3000 6000 0112 3456 7890 189')).toBe(1);
    expect(isValidIban('GB82 WEST 1234 5698 7654 32')).toBe(true);
  });
  it('rejette une clé fausse ou un format invalide', () => {
    expect(isValidIban('FR76 3000 6000 0112 3456 7890 188')).toBe(false);
    expect(isValidIban('pas un iban')).toBe(false);
    expect(ibanRemainder('')).toBeNull();
  });
});

describe('répétition espacée', () => {
  it('allonge l’intervalle quand la carte est retrouvée, jusqu’au dernier palier', () => {
    expect(nextLevel(0, true)).toBe(1);
    expect(nextLevel(INTERVALS_DAYS.length - 1, true)).toBe(INTERVALS_DAYS.length - 1);
    expect(intervalFor(2)).toBe(7);
  });
  it('revient au premier palier quand elle est oubliée', () => {
    expect(nextLevel(3, false)).toBe(0);
    expect(intervalFor(0)).toBe(1);
  });
});

const tables = {
  factures: [
    { id: 1, client: 'A', mois: '2026-01', montant: 100, statut: 'payée' },
    { id: 2, client: 'B', mois: '2026-01', montant: 250, statut: 'en retard' },
    { id: 3, client: 'A', mois: '2026-02', montant: 50, statut: 'payée' },
  ],
};

describe('mini-moteur SQL', () => {
  it('sélectionne, filtre et trie', () => {
    const r = runQuery("SELECT id, client FROM factures WHERE statut = 'payée' ORDER BY id DESC", tables);
    expect(r).toEqual({ columns: ['id', 'client'], rows: [[3, 'A'], [1, 'A']] });
  });
  it('agrège avec GROUP BY, alias, ORDER BY et LIMIT', () => {
    const r = runQuery('select client, sum(montant) as total, count(*) as n from factures group by client order by total desc limit 1;', tables);
    expect(r).toEqual({ columns: ['client', 'total', 'n'], rows: [['B', 250, 1]] });
  });
  it('gère *, les comparaisons numériques, AND et LIKE', () => {
    expect(runQuery('SELECT * FROM factures WHERE montant >= 100 AND mois LIKE \'2026-01%\'', tables).rows).toHaveLength(2);
    expect(runQuery('SELECT AVG(montant) FROM factures', tables).rows).toEqual([[133.33]]);
    expect(runQuery('SELECT client FROM factures ORDER BY montant DESC', tables).rows[0]).toEqual(['B']);
  });
  it('renvoie des erreurs lisibles au lieu de planter', () => {
    for (const sql of ['', 'DROP TABLE factures', 'SELECT nope FROM factures', 'SELECT * FROM inconnue', 'SELECT client, SUM(montant) FROM factures', 'SELECT * FROM factures WHERE id IN (1)', 'SELECT * FROM factures; DELETE'])
      expect(() => runQuery(sql, tables)).toThrow(SqlError);
  });
});
