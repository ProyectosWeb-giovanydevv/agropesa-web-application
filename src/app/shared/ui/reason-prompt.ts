/**
 * Asks for the reason of a cancellation (the backend requires it and keeps it in the history).
 * Returns null when the user cancels or leaves it empty.
 */
export function askReason(recordLabel: string): string | null {
  const reason = prompt(`¿Por qué anulas ${recordLabel}? Quedará en el historial como anulada.`);
  const clean = reason?.trim() ?? '';
  return clean.length > 0 ? clean.slice(0, 250) : null;
}
