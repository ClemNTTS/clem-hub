import { ui } from '@/i18n/ui';

/** Libellé du compteur du catalogue, partagé entre le rendu statique et le filtrage côté client. */
export function catalogCount(lang: string, shown: number, total: number): string {
  return ui[lang === 'en' ? 'en' : 'fr'].catalog.count(shown, total);
}
