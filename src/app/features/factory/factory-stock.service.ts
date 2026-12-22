import { Injectable, inject } from '@angular/core';
import { sum } from '../../shared/domain/numbers';
import { EMPTY_SALE_FILTER, Sale, SaleRepository } from '../sales/domain/sale';

/**
 * Factory-grade lot not sold to any factory yet: the factory-grade line of a purchase, or the
 * carry-over a previous factory sale left for the next delivery.
 */
export interface FactoryLot {
  /** Lot id sent when selling to a factory (purchase line id, or the sale id for a carry-over). */
  readonly lotId: string;
  /** Purchase id, or the id of the sale that left the carry-over. */
  readonly purchaseId: string;
  /** Purchase code (C-000001), or the sale code (VF-000001) for a carry-over. */
  readonly code: string;
  /** Supplier name, or «Sobrante de la venta VF-000001» for a carry-over. */
  readonly supplierName: string;
  /** Pick-up date-time (for a carry-over, the first pick-up of the sale that left it). */
  readonly dateTime: string;
  readonly kilos: number;
  /** True when the lot is the carry-over of a previous factory sale. */
  readonly carryOver: boolean;
  /** Code of the factory sale that left the carry-over (null for purchase lots). */
  readonly sourceSaleCode: string | null;
}

/** Label shown instead of the supplier for a carry-over lot. */
export function carryOverLabel(saleCode: string): string {
  return `Sobrante de la venta ${saleCode}`;
}

/** Code of a factory sale from its number (VF-000001). */
export function factorySaleCode(saleNumber: number): string {
  return `VF-${String(saleNumber).padStart(6, '0')}`;
}

/** Factory-grade lots stored and not sold yet, with their totals. */
export interface FactoryStock {
  readonly lots: readonly FactoryLot[];
  readonly kilos: number;
  readonly firstPickup: string | null;
  readonly daysSinceFirstPickup: number | null;
}

/** Whole days elapsed between two ISO date-times (never negative). */
export function daysBetween(fromIso: string, to: Date = new Date()): number {
  return Math.max(0, Math.floor((to.getTime() - Date.parse(fromIso)) / 86_400_000));
}

/** Adds up the kilos, containers and amount paid of the given factory-grade lots. */
export function summarizeLots(lots: readonly FactoryLot[], now: Date = new Date()): FactoryStock {
  const sorted = [...lots].sort((a, b) => a.dateTime.localeCompare(b.dateTime));
  const first = sorted[0]?.dateTime ?? null;
  return {
    lots: sorted,
    kilos: sum(sorted.map((l) => l.kilos)),
    firstPickup: first,
    daysSinceFirstPickup: first ? daysBetween(first, now) : null,
  };
}

/** Port: stored factory grade not sold yet (the backend's pending factory stock endpoint). */
export abstract class FactoryStockRepository {
  abstract pending(): Promise<FactoryStock>;
  /** Lots a factory sale already settled, with their supplier, so the sale can be corrected. */
  abstract settledBy(sale: Sale): Promise<FactoryLot[]>;
}

/**
 * Application service of the Factory context: pending factory stock
 * and factory sales (for the shrinkage).
 */
@Injectable({ providedIn: 'root' })
export class FactoryStockService {
  private readonly repo = inject(FactoryStockRepository);
  private readonly sales = inject(SaleRepository);

  get(): Promise<FactoryStock> {
    return this.repo.pending();
  }

  /**
   * Lots that can be picked when correcting a factory sale: the pending ones plus the ones the
   * sale itself settled (the backend leaves those out of the pending stock). The sale's own
   * carry-over is left out: a sale cannot settle what it left over.
   */
  async lotsForCorrection(sale: Sale): Promise<FactoryLot[]> {
    const [stock, settled] = await Promise.all([this.repo.pending(), this.repo.settledBy(sale)]);
    const settledIds = new Set(settled.map((l) => l.lotId));
    const pending = stock.lots.filter((l) => l.lotId !== sale.id && !settledIds.has(l.lotId));
    return [...pending, ...settled].sort((a, b) => a.dateTime.localeCompare(b.dateTime));
  }

  factorySales(): Promise<Sale[]> {
    return this.sales.list({ ...EMPTY_SALE_FILTER, grade: 'FACTORY' });
  }
}
