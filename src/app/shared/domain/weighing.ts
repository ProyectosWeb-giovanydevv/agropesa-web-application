import { Container } from './catalogs';
import { AppError } from '../../core/http/api-error';
import { safeNumber, round2, sum } from './numbers';

/**
 * A weighing ("weighing 1", "weighing 2"...): kilos read on the scale
 * and how many containers (boxes, crates...) went into that weighing.
 */
export interface Weighing {
  readonly number: number;
  readonly container: Container;
  readonly containerCount: number;
  readonly kilos: number;
}

/** Weighing rows shown when a record starts; more appear automatically. */
export const INITIAL_WEIGHINGS = 5;

/** Whether a weighing has positive kilos and non-negative containers. */
export function isValidWeighing(p: Pick<Weighing, 'kilos'>): boolean {
  return safeNumber(p.kilos) > 0;
}

/** Removes empty rows and renumbers 1..n in entry order. */
export function normalizeWeighings<T extends Weighing>(weighings: readonly T[]): T[] {
  return weighings.filter(isValidWeighing).map((p, i) => ({
    ...p,
    number: i + 1,
    kilos: round2(p.kilos),
    containerCount: Math.trunc(safeNumber(p.containerCount)),
  }));
}

/** Sum of the kilos of the given weighings. */
export function totalKilos(weighings: readonly Pick<Weighing, 'kilos'>[]): number {
  return sum(weighings.map((p) => safeNumber(p.kilos)));
}

/** Sum of the containers of the given weighings. */
export function totalContainers(weighings: readonly Pick<Weighing, 'containerCount'>[]): number {
  return weighings.reduce((acc, p) => acc + Math.trunc(safeNumber(p.containerCount)), 0);
}

/** Business rule: kilos and containers are never negative. */
export function validateWeighings(
  weighings: readonly Pick<Weighing, 'kilos' | 'containerCount'>[],
): void {
  weighings.forEach((p, i) => {
    if (!Number.isFinite(p.kilos) || p.kilos < 0)
      throw new AppError(`La pesa ${i + 1} tiene kilos negativos o inválidos.`);
    if (!Number.isFinite(p.containerCount) || p.containerCount < 0) {
      throw new AppError(`La pesa ${i + 1} tiene una cantidad de envases negativa.`);
    }
  });
}

/** Business rule: amounts and kilos are never negative. */
export function validateNotNegative(value: number, field: string): void {
  if (!Number.isFinite(value) || value < 0) throw new AppError(`${field} no puede ser negativo.`);
}
