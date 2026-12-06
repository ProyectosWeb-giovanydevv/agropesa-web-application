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
import { EMPTY_SALE_FILTER, Sale, SaleRepository, carriedOverKg } from '../../sales/domain/sale';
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

/** HTTP adapter of {@link FactoryStockRepository} backed by the pending factory-stock endpoint. */
@Injectable()
export class FactoryStockHttpRepository extends FactoryStockRepository {
  private readonly http = inject(HttpClient);

  async pending(): Promise<FactoryStock> {
    return factoryStockFromDto(
      await firstValueFrom(this.http.get<FactoryStockDto>(endpointUrl('factoryStock'))),
    );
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
}
