/**
 * Lenguaje ubicuo compartido entre los contextos de Compras y Ventas.
 * Si a futuro se agregan más frutas, se amplía `Fruta` sin tocar el resto.
 */
export type Fruta = 'MARACUYA';

/** Calidad del producto luego de seleccionarlo en el campo. */
export type Calidad = 'PRIMERA' | 'FABRICA';

/** Envase en el que se pesa o vende el producto. */
export type Envase = 'CAJA' | 'JABA';

export interface Opcion<T extends string> {
  readonly valor: T;
  readonly etiqueta: string;
}

export const CALIDADES: readonly Opcion<Calidad>[] = [
  { valor: 'PRIMERA', etiqueta: 'Primera' },
  { valor: 'FABRICA', etiqueta: 'Fábrica (pasa)' },
];

export const ENVASES: readonly Opcion<Envase>[] = [
  { valor: 'CAJA', etiqueta: 'Caja' },
  { valor: 'JABA', etiqueta: 'Jaba' },
];

export function etiquetaCalidad(valor: Calidad): string {
  return CALIDADES.find((c) => c.valor === valor)?.etiqueta ?? valor;
}

export function etiquetaEnvase(valor: Envase): string {
  return ENVASES.find((e) => e.valor === valor)?.etiqueta ?? valor;
}

export function esCalidad(valor: unknown): valor is Calidad {
  return CALIDADES.some((c) => c.valor === valor);
}

export function esEnvase(valor: unknown): valor is Envase {
  return ENVASES.some((e) => e.valor === valor);
}
