/**
 * Répétition espacée, d'après la règle documentée dans le dépôt MemStack : une carte
 * oubliée revient 24 heures plus tard ; une carte retrouvée voit son intervalle doubler.
 * Les paliers supposent une révision faite le jour de l'échéance. Dans MemStack, le calcul
 * part du temps réellement écoulé et l'intervalle est plafonné à 365 jours.
 */
export const INTERVALS_DAYS = [1, 2, 4, 8, 16] as const;

export function nextLevel(level: number, recalled: boolean): number {
  if (!recalled) return 0;
  return Math.min(level + 1, INTERVALS_DAYS.length - 1);
}

export function intervalFor(level: number): number {
  const i = Math.max(0, Math.min(level, INTERVALS_DAYS.length - 1));
  return INTERVALS_DAYS[i] ?? 1;
}
