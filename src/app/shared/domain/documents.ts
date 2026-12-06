/**
 * Peruvian ID document validation.
 * RUC: 11 digits, valid prefix (10 natural person, 15/16/17 others, 20 company)
 * and a correct check digit (SUNAT modulus 11).
 */
const RUC_PREFIXES = ['10', '15', '16', '17', '20'];
const RUC_WEIGHTS = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];

/** Whether a RUC has 11 digits, a valid prefix and a correct check digit. */
export function isRucValid(ruc: string): boolean {
  if (!/^\d{11}$/.test(ruc)) return false;
  if (!RUC_PREFIXES.includes(ruc.slice(0, 2))) return false;
  if (/^(\d)\1{10}$/.test(ruc)) return false;
  const subtotal = RUC_WEIGHTS.reduce((acc, weight, i) => acc + weight * Number(ruc[i]), 0);
  const rest = 11 - (subtotal % 11);
  const checkDigit = rest === 10 ? 0 : rest === 11 ? 1 : rest;
  return checkDigit === Number(ruc[10]);
}

/** DNI: 8 digits, not all the same. */
export function isDniValid(dni: string): boolean {
  return /^\d{8}$/.test(dni) && !/^(\d)\1{7}$/.test(dni);
}

/** Foreigner ID card: 9 to 12 letters or digits. */
export function isForeignerCardValid(doc: string): boolean {
  return /^[A-Za-z0-9]{9,12}$/.test(doc);
}

/** Partner ID document: DNI (8), RUC (11 digits) or foreigner ID card (9 to 12). */
export function isDocumentValid(doc: string): boolean {
  if (/^\d{8}$/.test(doc)) return isDniValid(doc);
  if (/^\d{11}$/.test(doc)) return isRucValid(doc);
  return isForeignerCardValid(doc);
}
