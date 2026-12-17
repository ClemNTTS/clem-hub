/**
 * Répétition espacée, version pédagogique : une carte retrouvée monte d'un palier
 * (l'intervalle s'allonge), une carte oubliée revient au premier.
 * Intervalles illustratifs — ce ne sont pas les réglages réels de MemStack.
 */
export const INTERVALS_DAYS = [1, 3, 7, 16, 35] as const;

export function nextLevel(level: number, recalled: boolean): number {
  if (!recalled) return 0;
  return Math.min(level + 1, INTERVALS_DAYS.length - 1);
}

export function intervalFor(level: number): number {
  const i = Math.max(0, Math.min(level, INTERVALS_DAYS.length - 1));
  return INTERVALS_DAYS[i] ?? 1;
}
