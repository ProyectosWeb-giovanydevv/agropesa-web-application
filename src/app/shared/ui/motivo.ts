/**
 * Pide el motivo de una anulación (el backend lo exige y queda en el historial).
 * Devuelve null si el usuario cancela o no escribe nada.
 */
export function pedirMotivo(registro: string): string | null {
  const motivo = prompt(`¿Por qué anulas ${registro}? Quedará en el historial como anulada.`);
  const limpio = motivo?.trim() ?? '';
  return limpio.length > 0 ? limpio.slice(0, 250) : null;
}
