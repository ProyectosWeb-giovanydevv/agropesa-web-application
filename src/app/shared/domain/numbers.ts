/** Rounds to 2 decimals avoiding floating-point errors (amounts and kilos). */
export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Sum of the given values rounded to 2 decimals. */
export function sum(values: readonly number[]): number {
  return round2(values.reduce((acc, v) => acc + v, 0));
}

/** Converts any input (string, null, NaN) into a valid number >= 0. */
export function safeNumber(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}
