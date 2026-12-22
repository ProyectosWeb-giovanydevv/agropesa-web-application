import { endpointUrl } from '../../../core/config/api';
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { safeNumber } from '../../../shared/domain/numbers';
import { PartnerSummaryDto } from '../../../shared/infrastructure/api-dtos';
import {
  PurchaseRepository,
  EMPTY_PURCHASE_FILTER,
  summarizePurchase,
} from '../../purchases/domain/purchase';
import {
  EMPTY_SALE_FILTER,
  Sale,
  SaleRepository,
  SettledLot,
  carriedOverKg,
} from '../../sales/domain/sale';
import {
  FactoryLot,
  FactoryStockRepository,
  FactoryStock,
  carryOverLabel,
  factorySaleCode,
  summarizeLots,
} from '../factory-stock.service';

/**
 * Pending factory-grade lot as returned by the backend. A carry-over lot has `carryOver: true`,
 * `purchaseLineId` = `purchaseId` = the id of the sale that left it, `purchaseNumber` = that
 * sale's number and no supplier.
 */
export interface PendingLotDto {
  readonly purchaseLineId: string;
  readonly purchaseId: string;
  readonly purchaseNumber: number;
  readonly purchaseDate: string;
  readonly supplier: PartnerSummaryDto | null;
  readonly kilograms: number;
  readonly carryOver?: boolean | null;
}

/** Pending factory stock as returned by the backend. */
export interface FactoryStockDto {
  readonly lots: readonly PendingLotDto[];
  readonly totalKilograms: number;
  readonly firstPickup: string | null;
  readonly daysSinceFirstPickup: number | null;
}

/** Maps a backend pending lot (purchase line or carry-over) into a {@link FactoryLot}. */
export function factoryLotFromDto(l: PendingLotDto): FactoryLot {
  const carryOver = l.carryOver === true;
  const code = carryOver
    ? factorySaleCode(l.purchaseNumber)
    : `C-${String(l.purchaseNumber).padStart(6, '0')}`;
  return {
    lotId: l.purchaseLineId,
    purchaseId: l.purchaseId,
    code,
    supplierName: carryOver ? carryOverLabel(code) : (l.supplier?.name ?? '—'),
    dateTime: l.purchaseDate,
    kilos: safeNumber(l.kilograms),
    carryOver,
    sourceSaleCode: carryOver ? code : null,
  };
}

/** Maps the backend pending factory stock into a {@link FactoryStock}. */
export function factoryStockFromDto(dto: FactoryStockDto): FactoryStock {
  const lots = dto.lots.map(factoryLotFromDto).sort((a, b) => a.dateTime.localeCompare(b.dateTime));
  return {
    lots,
    kilos: safeNumber(dto.totalKilograms),
    firstPickup: dto.firstPickup,
    daysSinceFirstPickup: dto.daysSinceFirstPickup,
  };
}

/** A lot settled by a sale as a {@link FactoryLot}; a carry-over shows its label as supplier. */
export function settledToFactoryLot(l: SettledLot, supplierName: string): FactoryLot {
  return {
    lotId: l.lotId,
    purchaseId: l.purchaseId,
    code: l.code,
    supplierName: l.carryOver ? carryOverLabel(l.code) : supplierName,
    dateTime: l.dateTime,
    kilos: l.kilos,
    carryOver: l.carryOver,
    sourceSaleCode: l.carryOver ? l.code : null,
  };
}

/** HTTP adapter of {@link FactoryStockRepository} backed by the pending factory-stock endpoint. */
@Injectable()
export class FactoryStockHttpRepository extends FactoryStockRepository {
  private readonly http = inject(HttpClient);

  private readonly purchases = inject(PurchaseRepository);

  async pending(): Promise<FactoryStock> {
    return factoryStockFromDto(
      await firstValueFrom(this.http.get<FactoryStockDto>(endpointUrl('factoryStock'))),
    );
  }

  /** The sale detail lists its lots without supplier: each purchase is read for its name. */
  async settledBy(sale: Sale): Promise<FactoryLot[]> {
    const lots = sale.origin?.lots ?? [];
    const purchaseIds = [...new Set(lots.filter((l) => !l.carryOver).map((l) => l.purchaseId))];
    const names = new Map(
      await Promise.all(
        purchaseIds.map(async (id): Promise<[string, string]> => {
          try {
            return [id, (await this.purchases.get(id)).supplierName];
          } catch {
            return [id, '—'];
          }
        }),
      ),
    );
    return lots.map((l) => settledToFactoryLot(l, names.get(l.purchaseId) ?? '—'));
  }
}

/**
 * Carry-over lots still pending in demo mode: the carry-over of each active factory sale
 * whose id was not sold yet in another active factory sale.
 */
export function pendingCarryOverLots(activeFactorySales: readonly Sale[]): FactoryLot[] {
  const used = new Set(activeFactorySales.flatMap((v) => v.origin?.lotIds ?? []));
  return activeFactorySales
    .filter((v) => !v.cancelled && carriedOverKg(v) > 0 && !used.has(v.id))
    .map((v): FactoryLot => ({
      lotId: v.id,
      purchaseId: v.id,
      code: v.code,
      supplierName: carryOverLabel(v.code),
      dateTime: v.origin?.firstPickup ?? v.dateTime,
      kilos: carriedOverKg(v),
      carryOver: true,
      sourceSaleCode: v.code,
    }));
}

/**
 * Demo mode: crosses purchases with factory grade and factory sales; the lot is the purchase
 * itself, and each unsold carry-over is one more lot whose id is the sale that left it.
 */
@Injectable()
export class FactoryStockMockRepository extends FactoryStockRepository {
  private readonly purchases = inject(PurchaseRepository);
  private readonly sales = inject(SaleRepository);

  async pending(): Promise<FactoryStock> {
    const [purchases, factorySales] = await Promise.all([
      this.purchases.list({ ...EMPTY_PURCHASE_FILTER, grade: 'FACTORY' }),
      this.sales.list({ ...EMPTY_SALE_FILTER, grade: 'FACTORY' }),
    ]);
    const used = new Set(factorySales.flatMap((v) => v.origin?.lotIds ?? []));
    const lots = purchases
      .filter((c) => !c.cancelled && !used.has(c.id))
      .map((c): FactoryLot => ({
        lotId: c.id,
        purchaseId: c.id,
        code: c.code,
        supplierName: c.supplierName,
        dateTime: c.dateTime,
        kilos: summarizePurchase(c).factory.kilos,
        carryOver: false,
        sourceSaleCode: null,
      }))
      .filter((l) => l.kilos > 0);
    return summarizeLots([...lots, ...pendingCarryOverLots(factorySales)]);
  }

  /** Demo mode: a lot id is a purchase id, or the id of the sale that left the carry-over. */
  async settledBy(sale: Sale): Promise<FactoryLot[]> {
    const ids = new Set(sale.origin?.lotIds ?? []);
    if (ids.size === 0) return [];
    const [purchases, factorySales] = await Promise.all([
      this.purchases.list({ ...EMPTY_PURCHASE_FILTER, grade: 'FACTORY' }),
      this.sales.list({ ...EMPTY_SALE_FILTER, grade: 'FACTORY' }),
    ]);
    const purchaseLots = purchases
      .filter((c) => ids.has(c.id))
      .map((c): FactoryLot => ({
        lotId: c.id,
        purchaseId: c.id,
        code: c.code,
        supplierName: c.supplierName,
        dateTime: c.dateTime,
        kilos: summarizePurchase(c).factory.kilos,
        carryOver: false,
        sourceSaleCode: null,
      }));
    const carryOverLots = factorySales
      .filter((v) => ids.has(v.id))
      .map((v): FactoryLot => ({
        lotId: v.id,
        purchaseId: v.id,
        code: v.code,
        supplierName: carryOverLabel(v.code),
        dateTime: v.origin?.firstPickup ?? v.dateTime,
        kilos: carriedOverKg(v),
        carryOver: true,
        sourceSaleCode: v.code,
      }));
    return [...purchaseLots, ...carryOverLots];
  }
}
