/**
 * Mini-moteur SQL pour la démonstration « Talk to Data ».
 * Sous-ensemble volontairement réduit, exécuté localement sur une table fictive :
 *   SELECT col | agg(col) | COUNT(*) [AS alias], …  FROM table
 *   [WHERE col op valeur [AND …]] [GROUP BY col] [ORDER BY expr [ASC|DESC]] [LIMIT n]
 * Ce n'est pas un SGBD : tout ce qui sort de ce cadre lève une erreur lisible.
 */
export type Row = Record<string, string | number>;
export interface QueryResult {
  columns: string[];
  rows: Array<Array<string | number>>;
}

export class SqlError extends Error {}

type Token = { type: 'word' | 'number' | 'string' | 'symbol'; value: string };
const AGGS = ['COUNT', 'SUM', 'AVG', 'MIN', 'MAX'] as const;
type Agg = (typeof AGGS)[number];
interface Item {
  agg: Agg | null;
  col: string;
  label: string;
}
interface Cond {
  col: string;
  op: string;
  value: string | number;
}

function tokenize(sql: string): Token[] {
  const tokens: Token[] = [];
  const re = /\s*(?:('(?:[^']|'')*')|(\d+(?:\.\d+)?)|([A-Za-z_][A-Za-z0-9_]*)|(<=|>=|<>|!=|[=<>(),*;]))/y;
  let pos = 0;
  while (pos < sql.length) {
    if (/^\s*$/.test(sql.slice(pos))) break;
    re.lastIndex = pos;
    const m = re.exec(sql);
    if (!m) throw new SqlError(`Caractère inattendu près de « ${sql.slice(pos, pos + 12).trim()} »`);
    pos = re.lastIndex;
    if (m[1] !== undefined) tokens.push({ type: 'string', value: m[1].slice(1, -1).replace(/''/g, "'") });
    else if (m[2] !== undefined) tokens.push({ type: 'number', value: m[2] });
    else if (m[3] !== undefined) tokens.push({ type: 'word', value: m[3] });
    else if (m[4] !== undefined) tokens.push({ type: 'symbol', value: m[4] });
  }
  return tokens;
}

export function runQuery(sql: string, tables: Record<string, Row[]>): QueryResult {
  const tokens = tokenize(sql).filter((t) => t.value !== ';');
  let i = 0;
  const peek = () => tokens[i];
  const isWord = (w: string) => peek()?.type === 'word' && peek()?.value.toUpperCase() === w;
  const expectWord = (w: string) => {
    if (!isWord(w)) throw new SqlError(`« ${w} » attendu${peek() ? ` avant « ${peek()?.value} »` : ''}`);
    i++;
  };
  const expectSymbol = (s: string) => {
    if (peek()?.value !== s) throw new SqlError(`« ${s} » attendu`);
    i++;
  };
  const ident = () => {
    const tok = peek();
    if (tok?.type !== 'word') throw new SqlError('Nom de colonne attendu');
    i++;
    return tok.value.toLowerCase();
  };

  const parseItem = (): Item => {
    const tok = peek();
    if (tok?.value === '*') {
      i++;
      return { agg: null, col: '*', label: '*' };
    }
    const upper = tok?.value.toUpperCase() as Agg;
    let item: Item;
    if (tok?.type === 'word' && AGGS.includes(upper) && tokens[i + 1]?.value === '(') {
      i += 2;
      const col = peek()?.value === '*' ? (i++, '*') : ident();
      expectSymbol(')');
      item = { agg: upper, col, label: `${upper.toLowerCase()}(${col})` };
    } else {
      const col = ident();
      item = { agg: null, col, label: col };
    }
    if (isWord('AS')) {
      i++;
      item.label = ident();
    }
    return item;
  };

  expectWord('SELECT');
  const items: Item[] = [parseItem()];
  while (peek()?.value === ',') {
    i++;
    items.push(parseItem());
  }
  expectWord('FROM');
  const tableName = ident();
  const table = tables[tableName];
  if (!table) throw new SqlError(`Table inconnue : ${tableName}`);
  const known = Object.keys(table[0] ?? {});
  const check = (col: string) => {
    if (col !== '*' && !known.includes(col))
      throw new SqlError(`Colonne inconnue : ${col} (colonnes : ${known.join(', ')})`);
    return col;
  };

  const conds: Cond[] = [];
  if (isWord('WHERE')) {
    do {
      i++;
      const col = check(ident());
      const opTok = peek();
      const op = opTok?.type === 'word' ? opTok.value.toUpperCase() : (opTok?.value ?? '');
      if (!['=', '!=', '<>', '<', '<=', '>', '>=', 'LIKE'].includes(op))
        throw new SqlError(`Opérateur non pris en charge : ${op || '(rien)'}`);
      i++;
      const val = peek();
      if (val?.type !== 'string' && val?.type !== 'number') throw new SqlError('Valeur attendue après l’opérateur');
      i++;
      conds.push({ col, op, value: val.type === 'number' ? Number(val.value) : val.value });
    } while (isWord('AND'));
  }

  let groupBy: string | null = null;
  if (isWord('GROUP')) {
    i++;
    expectWord('BY');
    groupBy = check(ident());
  }

  let order: { key: string; desc: boolean } | null = null;
  if (isWord('ORDER')) {
    i++;
    expectWord('BY');
    const item = parseItem();
    order = { key: item.label, desc: false };
    if (isWord('DESC')) {
      order.desc = true;
      i++;
    } else if (isWord('ASC')) i++;
  }

  let limit: number | null = null;
  if (isWord('LIMIT')) {
    i++;
    const n = peek();
    if (n?.type !== 'number') throw new SqlError('Nombre attendu après LIMIT');
    limit = Number(n.value);
    i++;
  }
  if (peek()) throw new SqlError(`Élément inattendu : « ${peek()?.value} »`);

  items.forEach((it) => check(it.col));
  const test = (row: Row, c: Cond) => {
    const a = row[c.col] as string | number;
    const b = c.value;
    switch (c.op) {
      case '=':
        return a == b;
      case '!=':
      case '<>':
        return a != b;
      case '<':
        return a < b;
      case '<=':
        return a <= b;
      case '>':
        return a > b;
      case '>=':
        return a >= b;
      default: {
        const pattern = String(b).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.');
        return new RegExp(`^${pattern}$`, 'i').test(String(a));
      }
    }
  };
  const filtered = table.filter((row) => conds.every((c) => test(row, c)));

  const aggregate = (it: Item, rows: Row[]): string | number => {
    if (it.agg === 'COUNT') return rows.length;
    const nums = rows.map((r) => Number(r[it.col]));
    if (nums.length === 0) return 0;
    if (it.agg === 'SUM') return round(nums.reduce((a, b) => a + b, 0));
    if (it.agg === 'AVG') return round(nums.reduce((a, b) => a + b, 0) / nums.length);
    if (it.agg === 'MIN') return Math.min(...nums);
    return Math.max(...nums);
  };
  const round = (n: number) => Math.round(n * 100) / 100;

  const hasAgg = items.some((it) => it.agg);
  let columns: string[];
  let rows: Array<Array<string | number>>;
  if (hasAgg || groupBy) {
    for (const it of items)
      if (!it.agg && it.col !== groupBy)
        throw new SqlError(`La colonne « ${it.col} » doit figurer dans GROUP BY ou dans une fonction d’agrégation`);
    const groups = new Map<string | number, Row[]>();
    if (groupBy) for (const r of filtered) groups.set(r[groupBy]!, [...(groups.get(r[groupBy]!) ?? []), r]);
    else groups.set('all', filtered);
    columns = items.map((it) => it.label);
    rows = [...groups].map(([key, g]) => items.map((it) => (it.agg ? aggregate(it, g) : key)));
  } else {
    const cols = items.flatMap((it) => (it.col === '*' ? known : [it.col]));
    columns = items.flatMap((it) => (it.col === '*' ? known : [it.label]));
    rows = filtered.map((r) => cols.map((c) => r[c]!));
    if (order && !columns.includes(order.key) && known.includes(order.key)) {
      // Tri sur une colonne non sélectionnée : on trie les lignes sources avant projection.
      const k = order.key;
      const sorted = [...filtered].sort((a, b) => compare(a[k]!, b[k]!) * (order!.desc ? -1 : 1));
      rows = sorted.map((r) => cols.map((c) => r[c]!));
      order = null;
    }
  }
  if (order) {
    const idx = columns.indexOf(order.key);
    if (idx === -1) throw new SqlError(`ORDER BY : colonne inconnue « ${order.key} »`);
    const dir = order.desc ? -1 : 1;
    rows.sort((a, b) => compare(a[idx]!, b[idx]!) * dir);
  }
  if (limit !== null) rows = rows.slice(0, limit);
  return { columns, rows };
}

function compare(a: string | number, b: string | number): number {
  return typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b));
}
