import { endpointUrl } from '../../../core/config/api';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AppError } from '../../../core/http/api-error';
import { LocalDb, delay, newId } from '../../../core/storage/local-db';
import { CatalogRepository } from '../../../core/catalog/catalog';
import { fetchAllPages } from '../../../core/http/pagination';
import { toLocalDateTime } from '../../../shared/domain/dates';
import { safeNumber, sum } from '../../../shared/domain/numbers';
import { Weighing, totalContainers } from '../../../shared/domain/weighing';
import {
  WeighingDto,
  PartnerSummaryDto,
  containerFromDto,
} from '../../../shared/infrastructure/api-dtos';
import { BuyerRepository, BuyerType } from '../domain/buyer';
import {
  SaleFilter,
  NewSale,
  Sale,
  SaleRepository,
  SettledLot,
  calculateSaleTotal,
  matchesFilterSale,
} from '../domain/sale';

/* ---------- DTOs + mappers (anti-corruption layer) ---------- */

/** Lot dispatched in a factory sale: a purchase line, or the carry-over of a previous sale. */
export interface SaleLotDto {
  readonly purchaseLineId: string;
  readonly purchaseId: string;
  readonly purchaseNumber: number;
  readonly purchaseDate: string;
  readonly kilograms: number;
  readonly carryOver?: boolean | null;
}

/** Sale as returned by the backend. */
export interface SaleDto {
  readonly id: string;
  readonly number: number;
  readonly dateTime: string;
  readonly destination: 'BUYER' | 'FACTORY';
  readonly customer: PartnerSummaryDto;
  readonly gradeId: string;
  readonly pricePerKg: number;
  readonly kilograms: number;
  readonly totalAmount: number;
  readonly weighings: readonly WeighingDto[];
  readonly lots: readonly SaleLotDto[];
  readonly lotKilograms?: number | null;
  /** Kilos left for the next delivery (null or 0 = none). */
  readonly carriedOverKilograms?: number | null;
  /** False when cancelled or when its carry-over was already used in another sale. */
  readonly editable?: boolean | null;
  readonly notes: string | null;
  readonly status: 'REGISTERED' | 'CANCELLED';
}

/** Maps a backend sale into the domain {@link Sale}. */
export function saleFromDto(dto: SaleDto): Sale {
  const isFactorySale = dto.destination === 'FACTORY';
  const weighings = dto.weighings.map((p, i): Weighing => ({
    number: p.number ?? i + 1,
    container: containerFromDto(p.containerType),
    containerCount: safeNumber(p.containerCount),
    kilos: safeNumber(p.kilograms),
  }));
  const pickups = dto.lots.map((l) => l.purchaseDate).sort();
  return {
    id: dto.id,
    code: `${isFactorySale ? 'VF' : 'V'}-${String(dto.number).padStart(6, '0')}`,
    buyerId: dto.customer.id,
    buyerName: dto.customer.name,
    buyerType: isFactorySale ? 'FACTORY' : 'MERCHANT',
    dateTime: dto.dateTime,
    // Regular sales cannot sell a factory grade, and factory sales can only sell that grade.
    grade: isFactorySale ? 'FACTORY' : 'FIRST',
    container: null,
    containerCount: totalContainers(weighings),
    kilos: safeNumber(dto.kilograms),
    pricePerKg: safeNumber(dto.pricePerKg),
    total: safeNumber(dto.totalAmount),
    weighings,
    notes: dto.notes,
    cancelled: dto.status === 'CANCELLED',
    editable: dto.status !== 'CANCELLED' && dto.editable !== false,
    origin:
      dto.lots.length > 0
        ? {
            lotIds: dto.lots.map((l) => l.purchaseLineId),
            purchasedKilos: safeNumber(dto.lotKilograms ?? sum(dto.lots.map((l) => l.kilograms))),
            firstPickup: pickups[0] ?? null,
            carriedOverKilos: safeNumber(dto.carriedOverKilograms),
            lots: dto.lots.map(settledLotFromDto),
          }
        : null,
  };
}

/** Maps a lot of the sale detail; a carry-over lot carries the number of the sale that left it. */
export function settledLotFromDto(l: SaleLotDto): SettledLot {
  const carryOver = l.carryOver === true;
  return {
    lotId: l.purchaseLineId,
    purchaseId: l.purchaseId,
    code: `${carryOver ? 'VF' : 'C'}-${String(l.purchaseNumber).padStart(6, '0')}`,
    dateTime: l.purchaseDate,
    kilos: safeNumber(l.kilograms),
    carryOver,
  };
}

/**
 * POST/PUT body for a sale or a factory sale. The date-time is sent as local Lima time without a
 * zone (yyyy-MM-ddTHH:mm:ss); the total is computed by the server.
 */
export function newSaleToDto(v: NewSale, gradeId: string): unknown {
  const dateTime = new Date(v.dateTime);
  const base = {
    customerId: v.buyerId,
    gradeId,
    pricePerKg: v.pricePerKg,
    notes: v.notes,
    dateTime: Number.isNaN(dateTime.getTime()) ? undefined : toLocalDateTime(dateTime),
  };
  if (v.origin) {
    return {
      ...base,
      kilograms: v.kilos,
      lots: v.origin.lotIds,
      carriedOverKilograms: v.origin.carriedOverKilos > 0 ? v.origin.carriedOverKilos : null,
    };
  }
  if (v.weighings.length > 0) {
    return {
      ...base,
      weighings: v.weighings.map((p) => ({
        kilograms: p.kilos,
        containerCount: p.containerCount,
        containerType: p.container,
      })),
    };
  }
  return { ...base, kilograms: v.kilos };
}

/** HTTP adapter of {@link SaleRepository} backed by the sale and factory-sale endpoints. */
@Injectable()
export class SaleHttpRepository extends SaleRepository {
  private readonly http = inject(HttpClient);
  private readonly catalog = inject(CatalogRepository);
  private readonly salesUrl = endpointUrl('sales');
  private readonly factoryUrl = endpointUrl('factorySales');

  async list(filter: SaleFilter): Promise<Sale[]> {
    let params = new HttpParams();
    if (filter.buyerId) params = params.set('customerId', filter.buyerId);
    if (filter.from) params = params.set('from', filter.from);
    if (filter.to) params = params.set('to', filter.to);
    if (filter.includeCancelled) params = params.set('includeCancelled', 'true');
    const factoryOnly = filter.buyerType === 'FACTORY' || filter.grade === 'FACTORY';
    const marketOnly = filter.buyerType === 'MERCHANT' || filter.grade === 'FIRST';
    const urls = [
      ...(factoryOnly ? [] : [this.salesUrl]),
      ...(marketOnly ? [] : [this.factoryUrl]),
    ];
    const lists = await Promise.all(urls.map((u) => fetchAllPages<SaleDto>(this.http, u, params)));
    return lists
      .flat()
      .map(saleFromDto)
      .filter((v) => matchesFilterSale(v, filter))
      .sort((a, b) => b.dateTime.localeCompare(a.dateTime));
  }

  async get(id: string, buyerType: BuyerType): Promise<Sale> {
    const url = buyerType === 'FACTORY' ? this.factoryUrl : this.salesUrl;
    return saleFromDto(await firstValueFrom(this.http.get<SaleDto>(`${url}/${id}`)));
  }

  async register(sale: NewSale): Promise<Sale> {
    const url = sale.origin ? this.factoryUrl : this.salesUrl;
    const gradeId = await this.catalog.idOf(sale.origin ? 'FACTORY' : sale.grade);
    return saleFromDto(
      await firstValueFrom(this.http.post<SaleDto>(url, newSaleToDto(sale, gradeId))),
    );
  }

  async correct(sale: Sale, data: NewSale): Promise<Sale> {
    const isFactorySale = sale.buyerType === 'FACTORY';
    const url = isFactorySale ? this.factoryUrl : this.salesUrl;
    const gradeId = await this.catalog.idOf(isFactorySale ? 'FACTORY' : data.grade);
    const body = newSaleToDto(data, gradeId);
    return saleFromDto(await firstValueFrom(this.http.put<SaleDto>(`${url}/${sale.id}`, body)));
  }

  async cancel(sale: Sale, reason: string): Promise<Sale> {
    const url = sale.buyerType === 'FACTORY' ? this.factoryUrl : this.salesUrl;
    return saleFromDto(
      await firstValueFrom(this.http.post<SaleDto>(`${url}/${sale.id}/cancel`, { reason })),
    );
  }
}

const STORAGE_KEY = 'demo.sales';

/** Demo adapter of {@link SaleRepository} that stores sales in the browser. */
@Injectable()
export class SaleMockRepository extends SaleRepository {
  private readonly db = inject(LocalDb);
  private readonly buyers = inject(BuyerRepository);

  list(filter: SaleFilter): Promise<Sale[]> {
    return delay(
      this.findAll()
        .filter((v) => matchesFilterSale(v, filter))
        .sort((a, b) => b.dateTime.localeCompare(a.dateTime)),
    );
  }

  async register(data: NewSale): Promise<Sale> {
    const buyer = (await this.buyers.list()).find((c) => c.id === data.buyerId);
    if (!buyer) throw new AppError('El comprador no existe.', 'NOT_FOUND');
    if (!buyer.active) throw new AppError('El comprador está dado de baja.', 'INACTIVE_BUYER');
    const list = this.findAll();
    const isFactorySale = !!data.origin;
    const number = list.filter((v) => !!v.origin === isFactorySale).length + 1;
    const sale: Sale = {
      ...data,
      id: newId(),
      code: `${isFactorySale ? 'VF' : 'V'}-${String(number).padStart(6, '0')}`,
      buyerName: buyer.name,
      buyerType: buyer.type,
      total: calculateSaleTotal(data.kilos, data.pricePerKg),
      cancelled: false,
      editable: true,
    };
    this.db.write(STORAGE_KEY, [...list, sale]);
    return delay(sale);
  }

  async get(id: string, buyerType: BuyerType): Promise<Sale> {
    const sale = this.findAll().find((v) => v.id === id && v.buyerType === buyerType);
    if (!sale) throw new AppError('La venta no existe.', 'NOT_FOUND');
    return delay(sale);
  }

  async correct(sale: Sale, data: NewSale): Promise<Sale> {
    const list = this.findAll();
    const current = list.find((x) => x.id === sale.id);
    if (!current) throw new AppError('La venta no existe.', 'NOT_FOUND');
    if (!current.editable) throw new AppError('La venta ya no se puede corregir.', 'NOT_EDITABLE');
    const buyer = (await this.buyers.list()).find((c) => c.id === data.buyerId);
    if (!buyer) throw new AppError('El comprador no existe.', 'NOT_FOUND');
    const corrected: Sale = {
      ...current,
      ...data,
      // The type of sale (buyer or factory) never changes when correcting it.
      grade: current.grade,
      buyerName: buyer.name,
      total: calculateSaleTotal(data.kilos, data.pricePerKg),
    };
    this.db.write(
      STORAGE_KEY,
      list.map((x) => (x.id === sale.id ? corrected : x)),
    );
    return delay(corrected);
  }

  async cancel(sale: Sale): Promise<Sale> {
    const id = sale.id;
    const list = this.findAll();
    const v = list.find((x) => x.id === id);
    if (!v) throw new AppError('La venta no existe.', 'NOT_FOUND');
    if (v.cancelled) throw new AppError('La venta ya está anulada.', 'ALREADY_CANCELLED');
    const usedIn = list.find((x) => !x.cancelled && x.origin?.lotIds.includes(id));
    if (usedIn) {
      throw new AppError(
        `No se puede anular: el sobrante de esta venta ya se vendió en la venta ${usedIn.code}. Anula primero esa venta.`,
        'CARRY_OVER_ALREADY_SOLD',
      );
    }
    const cancelled: Sale = { ...v, cancelled: true, editable: false };
    this.db.write(
      STORAGE_KEY,
      list.map((x) => (x.id === id ? cancelled : x)),
    );
    return delay(cancelled);
  }

  /** Stored sales; `editable` is derived: false when cancelled or its carry-over was sold. */
  private findAll(): Sale[] {
    const list = this.db.read<Sale[]>(STORAGE_KEY, []);
    const used = new Set(list.filter((v) => !v.cancelled).flatMap((v) => v.origin?.lotIds ?? []));
    return list.map((v) => ({
      ...v,
      origin: v.origin
        ? { ...v.origin, carriedOverKilos: safeNumber(v.origin.carriedOverKilos) }
        : null,
      editable: !v.cancelled && !used.has(v.id),
    }));
  }
}
