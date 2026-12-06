import { AppError } from '../../../core/http/api-error';
import { Grade } from '../../../shared/domain/catalogs';
import { safeNumber, round2 } from '../../../shared/domain/numbers';
import { PurchasePrices } from './purchase';

/**
 * Purchase price per kilo for a grade, effective from a date.
 * The history shows how much was paid each week.
 */
export interface ReferencePrice {
  readonly id: string;
  readonly grade: Grade;
  readonly pricePerKg: number;
  readonly effectiveFrom: string;
  readonly note: string | null;
}

/** Data typed by the user to record a new price. */
export interface NewPrice {
  readonly grade: Grade;
  readonly pricePerKg: number;
  readonly effectiveFrom: string;
  readonly note: string | null;
}

/**
 * Validates a new price (non-negative, with an effective date) and returns it rounded, ready
 * to be saved.
 */
export function prepareNewPrice(p: NewPrice): NewPrice {
  const pricePerKg = safeNumber(p.pricePerKg);
  if (pricePerKg <= 0) throw new AppError('El precio por kilo debe ser mayor a 0.');
  if (!p.effectiveFrom) throw new AppError('Indica desde qué fecha rige el precio.');
  return { ...p, pricePerKg: round2(pricePerKg), note: p.note?.trim() || null };
}

/** Price in effect on a date: the latest one recorded with effectiveFrom <= date. */
export function currentPrice(
  history: readonly ReferencePrice[],
  grade: Grade,
  isoDate: string,
): ReferencePrice | null {
  return (
    history
      .filter((p) => p.grade === grade && p.effectiveFrom <= isoDate)
      .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0] ?? null
  );
}

/** Prices in effect on a date for both grades (0 when there is none yet). */
export function currentPrices(history: readonly ReferencePrice[], isoDate: string): PurchasePrices {
  return {
    first: currentPrice(history, 'FIRST', isoDate)?.pricePerKg ?? 0,
    factory: currentPrice(history, 'FACTORY', isoDate)?.pricePerKg ?? 0,
  };
}

/** Port for the purchase price history. */
export abstract class PriceRepository {
  abstract list(): Promise<ReferencePrice[]>;
  abstract register(price: NewPrice): Promise<ReferencePrice>;
  abstract update(id: string, price: NewPrice): Promise<ReferencePrice>;
}
