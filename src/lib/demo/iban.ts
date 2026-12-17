/** Contrôle d'IBAN (ISO 13616, modulo 97) — un vrai contrôle déterministe, exécuté dans le navigateur. */
export function ibanRemainder(raw: string): number | null {
  const iban = raw.replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban)) return null;
  const rearranged = iban.slice(4) + iban.slice(0, 4);
  let rem = 0;
  for (const ch of rearranged) {
    const digits = ch >= 'A' ? String(ch.charCodeAt(0) - 55) : ch;
    for (const d of digits) rem = (rem * 10 + Number(d)) % 97;
  }
  return rem;
}

export function isValidIban(raw: string): boolean {
  return ibanRemainder(raw) === 1;
}
