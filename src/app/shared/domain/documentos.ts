/**
 * Validación de documentos peruanos.
 * RUC: 11 dígitos, prefijo válido (10 persona natural, 15/16/17 otros, 20 empresa)
 * y dígito verificador correcto (módulo 11 de SUNAT).
 */
const PREFIJOS_RUC = ['10', '15', '16', '17', '20'];
const PESOS_RUC = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];

export function esRucValido(ruc: string): boolean {
  if (!/^\d{11}$/.test(ruc)) return false;
  if (!PREFIJOS_RUC.includes(ruc.slice(0, 2))) return false;
  if (/^(\d)\1{10}$/.test(ruc)) return false;
  const suma = PESOS_RUC.reduce((acc, peso, i) => acc + peso * Number(ruc[i]), 0);
  const resto = 11 - (suma % 11);
  const verificador = resto === 10 ? 0 : resto === 11 ? 1 : resto;
  return verificador === Number(ruc[10]);
}

/** DNI: 8 dígitos, no todos iguales. */
export function esDniValido(dni: string): boolean {
  return /^\d{8}$/.test(dni) && !/^(\d)\1{7}$/.test(dni);
}

/** Carné de extranjería: 9 a 12 letras o dígitos. */
export function esCarneExtranjeriaValido(doc: string): boolean {
  return /^[A-Za-z0-9]{9,12}$/.test(doc);
}

/** Documento de un socio: DNI (8), RUC (11 dígitos) o carné de extranjería (9 a 12). */
export function esDocumentoValido(doc: string): boolean {
  if (/^\d{8}$/.test(doc)) return esDniValido(doc);
  if (/^\d{11}$/.test(doc)) return esRucValido(doc);
  return esCarneExtranjeriaValido(doc);
}
