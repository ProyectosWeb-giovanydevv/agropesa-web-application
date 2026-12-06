/** Redondea a 2 decimales evitando errores de coma flotante (montos y kilos). */
export function redondear2(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

export function sumar(valores: readonly number[]): number {
  return redondear2(valores.reduce((acc, v) => acc + v, 0));
}

/** Convierte cualquier entrada (string, null, NaN) en un número válido >= 0. */
export function numeroSeguro(valor: unknown): number {
  const n = typeof valor === 'number' ? valor : Number(valor);
  return Number.isFinite(n) && n > 0 ? n : 0;
}
