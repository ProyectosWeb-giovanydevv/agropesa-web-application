import { Envase } from './catalogos';
import { AppError } from '../../core/http/api-error';
import { numeroSeguro, redondear2, sumar } from './numeros';

/**
 * Un pesaje ("pesa 1", "pesa 2"...): kilos registrados en la balanza
 * y cuántos envases (cajas, jabas...) entraron en esa pesada.
 */
export interface Pesaje {
  readonly numero: number;
  readonly envase: Envase;
  readonly cantidadEnvases: number;
  readonly kilos: number;
}

/** Pesas que se muestran al iniciar un registro; luego van apareciendo solas. */
export const PESAS_INICIALES = 5;

export function pesajeValido(p: Pick<Pesaje, 'kilos'>): boolean {
  return numeroSeguro(p.kilos) > 0;
}

/** Quita las filas vacías y renumera 1..n en el orden de ingreso. */
export function normalizarPesajes<T extends Pesaje>(pesajes: readonly T[]): T[] {
  return pesajes.filter(pesajeValido).map((p, i) => ({
    ...p,
    numero: i + 1,
    kilos: redondear2(p.kilos),
    cantidadEnvases: Math.trunc(numeroSeguro(p.cantidadEnvases)),
  }));
}

export function totalKilos(pesajes: readonly Pick<Pesaje, 'kilos'>[]): number {
  return sumar(pesajes.map((p) => numeroSeguro(p.kilos)));
}

export function totalEnvases(pesajes: readonly Pick<Pesaje, 'cantidadEnvases'>[]): number {
  return pesajes.reduce((acc, p) => acc + Math.trunc(numeroSeguro(p.cantidadEnvases)), 0);
}

/** Regla de negocio: no existen kilos ni envases negativos. */
export function validarPesajes(
  pesajes: readonly Pick<Pesaje, 'kilos' | 'cantidadEnvases'>[],
): void {
  pesajes.forEach((p, i) => {
    if (!Number.isFinite(p.kilos) || p.kilos < 0)
      throw new AppError(`La pesa ${i + 1} tiene kilos negativos o inválidos.`);
    if (!Number.isFinite(p.cantidadEnvases) || p.cantidadEnvases < 0) {
      throw new AppError(`La pesa ${i + 1} tiene una cantidad de envases negativa.`);
    }
  });
}

/** Regla de negocio: montos y kilos nunca negativos. */
export function validarNoNegativo(valor: number, campo: string): void {
  if (!Number.isFinite(valor) || valor < 0) throw new AppError(`${campo} no puede ser negativo.`);
}
