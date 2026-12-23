import { AppError } from '../../../core/http/api-error';
import { Grade, Container } from '../../../shared/domain/catalogs';
import {
  DateRange,
  inRange,
  isFutureDateTime,
  toLocalDateTime,
} from '../../../shared/domain/dates';
import { safeNumber, round2 } from '../../../shared/domain/numbers';
import {
  Weighing,
  normalizeWeighings,
  totalContainers,
  totalKilos,
  validateNotNegative,
  validateWeighings,
} from '../../../shared/domain/weighing';
import { BuyerType } from './buyer';

/** Aggregate root of the Sales context. */
export interface Sale {
  readonly id: string;
  readonly code: string;
  readonly buyerId: string;
  readonly buyerName: string;
  readonly buyerType: BuyerType;
  readonly dateTime: string;
  readonly grade: Grade;
  readonly container: Container | null;
  readonly containerCount: number;
  readonly kilos: number;
  readonly pricePerKg: number;
  readonly total: number;
  /** Optional: only when "record weighings separately" was checked. */
  readonly weighings: readonly Weighing[];
  readonly notes: string | null;
  readonly cancelled: boolean;
  /**
   * Whether the sale can still be cancelled or corrected: false when it is cancelled or when its
   * carry-over was already included in another factory sale.
   */
  readonly editable: boolean;
  /** Factory sales only: factory-grade purchases dispatched in this sale. */
  readonly origin: SaleOrigin | null;
}

/** Traceability: which purchases the sold factory grade came from and how many kilos were bought. */
export interface SaleOrigin {
  readonly lotIds: readonly string[];
  readonly purchasedKilos: number;
  /** Date-time of the oldest purchase included (first pick-up). */
  readonly firstPickup: string | null;
  /**
   * Kilos that did not fit in the truck: they go back to pending factory stock for the next
   * delivery and do not count as shrinkage (0 = none).
   */
  readonly carriedOverKilos: number;
  /** Detail of the settled lots, when the backend returns it (used to correct the sale). */
  readonly lots?: readonly SettledLot[];
}

/** Lot settled by a factory sale: a purchase line, or the carry-over of an earlier sale. */
export interface SettledLot {
  /** Purchase line id, or the id of the sale that left the carry-over. */
  readonly lotId: string;
  /** Purchase id, or the id of the sale that left the carry-over. */
  readonly purchaseId: string;
  /** Purchase code (C-000001), or the sale code (VF-000001) for a carry-over. */
  readonly code: string;
  /** Pick-up date-time of the lot. */
  readonly dateTime: string;
  readonly kilos: number;
  readonly carryOver: boolean;
}

/** Carry-over kilos of a factory sale (0 for regular sales or when there is none). */
export function carriedOverKg(sale: Pick<Sale, 'origin'>): number {
  return round2(safeNumber(sale.origin?.carriedOverKilos));
}

/** Days elapsed between the first pick-up and the sale. */
export function daysStored(sale: Pick<Sale, 'origin' | 'dateTime'>): number | null {
  if (!sale.origin?.firstPickup) return null;
  const ms = Date.parse(sale.dateTime) - Date.parse(sale.origin.firstPickup);
  return Math.max(0, Math.floor(ms / 86_400_000));
}

/**
 * Shrinkage = kilos stored − kilos sold − kilos carried over to the next delivery (never
 * negative). Example: 235.5 − 200 − 30 = 5.5 kg.
 */
export function shrinkageKg(sale: Pick<Sale, 'origin' | 'kilos'>): number {
  if (!sale.origin) return 0;
  return Math.max(0, round2(sale.origin.purchasedKilos - sale.kilos - carriedOverKg(sale)));
}

/**
 * Shrinkage as a percentage of the kilos stored (0 when nothing was stored).
 * Example: 5.5 / 235.5 × 100 = 2.34 %.
 */
export function shrinkagePercentage(sale: Pick<Sale, 'origin' | 'kilos'>): number {
  if (!sale.origin || sale.origin.purchasedKilos <= 0) return 0;
  return round2((shrinkageKg(sale) / sale.origin.purchasedKilos) * 100);
}

/** Why a sale cannot be cancelled or corrected, or null when it still can. */
export function saleLockReason(sale: Pick<Sale, 'cancelled' | 'editable'>): string | null {
  if (sale.cancelled) return 'La venta está anulada.';
  if (!sale.editable) {
    return 'Su sobrante ya se vendió en otra venta a fábrica: anula primero esa venta.';
  }
  return null;
}

/** Data captured on the sale screen before the business rules are applied. */
export interface NewSale {
  readonly buyerId: string;
  /** Local date-time of the sale (yyyy-MM-ddTHH:mm:ss, Lima time); never in the future. */
  readonly dateTime: string;
  readonly grade: Grade;
  readonly container: Container | null;
  readonly containerCount: number;
  readonly kilos: number;
  readonly pricePerKg: number;
  readonly weighings: readonly Weighing[];
  readonly notes: string | null;
  readonly origin: SaleOrigin | null;
}

/** Sale total in soles: kilos × price, rounded to 2 decimals. */
export function calculateSaleTotal(kilos: number, pricePerKg: number): number {
  return round2(safeNumber(kilos) * safeNumber(pricePerKg));
}

/**
 * Business rules for a new or corrected sale: when there are weighings, kilos and containers come
 * from their sum.
 * @param now Current moment, used to reject a date-time in the future.
 */
export function prepareNewSale(data: NewSale, now: Date = new Date()): NewSale {
  if (!data.buyerId) throw new AppError('Selecciona el comprador.');
  const dateTime = new Date(data.dateTime);
  if (!data.dateTime || Number.isNaN(dateTime.getTime())) {
    throw new AppError('Indica la fecha y hora de la venta.');
  }
  if (isFutureDateTime(data.dateTime, now)) {
    throw new AppError('La fecha y hora de la venta no puede ser posterior a la actual.');
  }
  validateWeighings(data.weighings);
  validateNotNegative(data.kilos, 'El total de kilos');
  validateNotNegative(data.containerCount, 'La cantidad de envases');
  validateNotNegative(data.pricePerKg, 'El precio');
  const weighings = normalizeWeighings(data.weighings);
  const kilos = weighings.length > 0 ? totalKilos(weighings) : round2(safeNumber(data.kilos));
  const containerCount =
    weighings.length > 0 ? totalContainers(weighings) : Math.trunc(safeNumber(data.containerCount));
  if (kilos <= 0) throw new AppError('El total de kilos debe ser mayor a 0.');
  if (safeNumber(data.pricePerKg) <= 0)
    throw new AppError('Ingresa el precio por kilo de la venta.');
  if (data.origin && data.origin.lotIds.length === 0) {
    throw new AppError('Selecciona al menos una compra de pasa para esta venta a fábrica.');
  }
  return {
    ...data,
    dateTime: toLocalDateTime(dateTime),
    origin: data.origin ? prepareOrigin(data.origin) : null,
    weighings,
    kilos,
    containerCount,
    pricePerKg: round2(data.pricePerKg),
    notes: data.notes?.trim() || null,
  };
}

/** Validates the carry-over of a factory sale: 0 or more and less than the kilos stored. */
export function prepareOrigin(origin: SaleOrigin): SaleOrigin {
  const raw = origin.carriedOverKilos ?? 0;
  validateNotNegative(raw, 'El sobrante');
  const carriedOverKilos = round2(raw);
  if (carriedOverKilos > 0 && carriedOverKilos >= origin.purchasedKilos) {
    throw new AppError(
      `El sobrante (${carriedOverKilos} kg) debe ser menor que los kilos almacenados ` +
        `seleccionados (${origin.purchasedKilos} kg).`,
    );
  }
  return { ...origin, carriedOverKilos };
}

/** Filters available on the sale list. */
export interface SaleFilter extends DateRange {
  readonly buyerId: string | null;
  readonly grade: Grade | null;
  readonly container: Container | null;
  readonly buyerType: BuyerType | null;
  readonly includeCancelled: boolean;
}

/** Sale filter that matches every active sale. */
export const EMPTY_SALE_FILTER: SaleFilter = {
  buyerId: null,
  from: null,
  to: null,
  grade: null,
  container: null,
  buyerType: null,
  includeCancelled: false,
};

/** Whether a sale matches the list filter (grade, buyer, dates and status). */
export function matchesFilterSale(v: Sale, f: SaleFilter): boolean {
  if (!f.includeCancelled && v.cancelled) return false;
  if (f.buyerId && v.buyerId !== f.buyerId) return false;
  if (f.grade && v.grade !== f.grade) return false;
  if (
    f.container &&
    v.container !== f.container &&
    !v.weighings.some((p) => p.container === f.container)
  )
    return false;
  if (f.buyerType && v.buyerType !== f.buyerType) return false;
  return inRange(v.dateTime, f);
}

/** Port for sales: list, get, register, correct and cancel. */
export abstract class SaleRepository {
  abstract list(filter: SaleFilter): Promise<Sale[]>;
  /** One sale by id; `buyerType` tells a buyer sale from a factory sale. */
  abstract get(id: string, buyerType: BuyerType): Promise<Sale>;
  abstract register(sale: NewSale): Promise<Sale>;
  /** Corrects a sale keeping its number; its date-time may change. */
  abstract correct(sale: Sale, data: NewSale): Promise<Sale>;
  abstract cancel(sale: Sale, reason: string): Promise<Sale>;
}
