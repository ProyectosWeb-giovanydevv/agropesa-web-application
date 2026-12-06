import { AppError } from '../../../core/http/api-error';
import { Grade, Container } from '../../../shared/domain/catalogs';
import {
  DateRange,
  inRange,
  isFutureDateTime,
  toLocalDateTime,
} from '../../../shared/domain/dates';
import { safeNumber, round2, sum } from '../../../shared/domain/numbers';
import {
  Weighing,
  normalizeWeighings,
  totalContainers,
  validateNotNegative,
  validateWeighings,
} from '../../../shared/domain/weighing';

/** In a purchase every weighing states its grade: first or factory. */
export interface PurchaseWeighing extends Weighing {
  readonly grade: Grade;
}

/** Price per kilo agreed that day for each grade. */
export interface PurchasePrices {
  readonly first: number;
  readonly factory: number;
}

/** Aggregate root of the Purchases context. */
export interface Purchase {
  readonly id: string;
  /** Human-readable sequence number (C-000123). */
  readonly code: string;
  readonly supplierId: string;
  readonly supplierName: string;
  readonly dateTime: string;
  readonly prices: PurchasePrices;
  readonly weighings: readonly PurchaseWeighing[];
  readonly notes: string | null;
  readonly cancelled: boolean;
  /** Id of the factory lot (factory line) sold to a factory; null when there was no factory grade. */
  readonly factoryLotId: string | null;
  /** false once its factory grade was sold to a factory: it can no longer be edited or cancelled. */
  readonly editable: boolean;
}

/** Data captured on the purchase screen before the business rules are applied. */
export interface NewPurchase {
  readonly supplierId: string;
  /** Local date-time of the purchase (yyyy-MM-ddTHH:mm:ss, Lima time); never in the future. */
  readonly dateTime: string;
  readonly prices: PurchasePrices;
  readonly weighings: readonly PurchaseWeighing[];
  readonly notes: string | null;
}

/** Filters available on the purchase list. */
export interface PurchaseFilter extends DateRange {
  readonly supplierId: string | null;
  readonly container: Container | null;
  readonly grade: Grade | null;
  readonly includeCancelled: boolean;
}

/** Purchase filter that matches every active purchase. */
export const EMPTY_PURCHASE_FILTER: PurchaseFilter = {
  supplierId: null,
  from: null,
  to: null,
  container: null,
  grade: null,
  includeCancelled: false,
};

/** Totals of one grade within a purchase: kilos, containers, price and amount. */
export interface GradeDetail {
  readonly kilos: number;
  readonly containers: number;
  readonly weighingCount: number;
  readonly amount: number;
}

/** Totals of a purchase per grade plus the amount payable. */
export interface PurchaseSummary {
  readonly first: GradeDetail;
  readonly factory: GradeDetail;
  readonly kilos: number;
  readonly containers: number;
  readonly total: number;
  readonly containersByType: Readonly<Record<Container, number>>;
}

function detail(weighings: readonly PurchaseWeighing[], price: number): GradeDetail {
  const kilos = sum(weighings.map((p) => p.kilos));
  return {
    kilos,
    containers: totalContainers(weighings),
    weighingCount: weighings.length,
    amount: round2(kilos * price),
  };
}

/** Purchase totals (kilos, containers and amount payable per grade). */
export function summarizePurchase(
  purchase: Pick<Purchase, 'weighings' | 'prices'>,
): PurchaseSummary {
  const first = detail(
    purchase.weighings.filter((p) => p.grade === 'FIRST'),
    safeNumber(purchase.prices.first),
  );
  const factory = detail(
    purchase.weighings.filter((p) => p.grade === 'FACTORY'),
    safeNumber(purchase.prices.factory),
  );
  const containersByType: Record<Container, number> = { BOX: 0, CRATE: 0 };
  for (const p of purchase.weighings) containersByType[p.container] += p.containerCount;
  return {
    first,
    factory,
    kilos: sum([first.kilos, factory.kilos]),
    containers: first.containers + factory.containers,
    total: sum([first.amount, factory.amount]),
    containersByType,
  };
}

/**
 * Business rules for a new or edited purchase; returns the purchase ready to be saved.
 * @param now Current moment, used to reject a date-time in the future.
 */
export function prepareNewPurchase(data: NewPurchase, now: Date = new Date()): NewPurchase {
  if (!data.supplierId) throw new AppError('Selecciona el proveedor de la compra.');
  const dateTime = new Date(data.dateTime);
  if (!data.dateTime || Number.isNaN(dateTime.getTime())) {
    throw new AppError('Indica la fecha y hora de la compra.');
  }
  if (isFutureDateTime(data.dateTime, now)) {
    throw new AppError('La fecha y hora de la compra no puede ser posterior a la actual.');
  }
  validateWeighings(data.weighings);
  validateNotNegative(data.prices.first, 'El precio de primera');
  validateNotNegative(data.prices.factory, 'El precio de pasa');
  const weighings = normalizeWeighings(data.weighings);
  if (weighings.length === 0)
    throw new AppError('Registra al menos una pesa con kilos mayores a 0.');
  const usesFirstGrade = weighings.some((p) => p.grade === 'FIRST');
  const usesFactory = weighings.some((p) => p.grade === 'FACTORY');
  if (usesFirstGrade && safeNumber(data.prices.first) <= 0) {
    throw new AppError('Ingresa el precio por kilo de primera.');
  }
  if (usesFactory && safeNumber(data.prices.factory) <= 0) {
    throw new AppError('Ingresa el precio por kilo de fábrica (pasa).');
  }
  return {
    ...data,
    dateTime: toLocalDateTime(dateTime),
    prices: {
      first: usesFirstGrade ? round2(data.prices.first) : 0,
      factory: usesFactory ? round2(data.prices.factory) : 0,
    },
    weighings,
    notes: data.notes?.trim() || null,
  };
}

/**
 * Why a purchase can no longer be edited or cancelled, worded in Spanish for the user;
 * null when it still can.
 */
export function purchaseLockReason(
  purchase: Pick<Purchase, 'cancelled' | 'editable'>,
): string | null {
  if (purchase.cancelled) return 'La compra está anulada.';
  if (!purchase.editable) {
    return 'Su pasa ya se vendió a una fábrica: no se puede editar ni anular.';
  }
  return null;
}

/** Whether a purchase matches the list filter (container, supplier, dates and status). */
export function matchesFilterPurchase(purchase: Purchase, f: PurchaseFilter): boolean {
  if (!f.includeCancelled && purchase.cancelled) return false;
  if (f.supplierId && purchase.supplierId !== f.supplierId) return false;
  if (!inRange(purchase.dateTime, f)) return false;
  if (f.container && !purchase.weighings.some((p) => p.container === f.container)) return false;
  if (f.grade && !purchase.weighings.some((p) => p.grade === f.grade)) return false;
  return true;
}

/** Port for purchases: list, register, correct and cancel. */
export abstract class PurchaseRepository {
  /** Purchases matching the filter, newest first. */
  abstract list(filter: PurchaseFilter): Promise<Purchase[]>;
  /** One purchase by id. */
  abstract get(id: string): Promise<Purchase>;
  /** Registers a purchase already checked by {@link prepareNewPurchase}. */
  abstract register(purchase: NewPurchase): Promise<Purchase>;
  /** Replaces the data of a registered purchase; same body and rules as registering. */
  abstract update(id: string, purchase: NewPurchase): Promise<Purchase>;
  /** Cancels a purchase stating the reason. */
  abstract cancel(id: string, reason: string): Promise<Purchase>;
}
