import { endpointUrl } from '../../../core/config/api';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AppError } from '../../../core/http/api-error';
import { LocalDb, delay, newId } from '../../../core/storage/local-db';
import { CatalogRepository, gradeFromCatalog } from '../../../core/catalog/catalog';
import { fetchAllPages } from '../../../core/http/pagination';
import { Grade } from '../../../shared/domain/catalogs';
import {
  WeighingDto,
  PartnerSummaryDto,
  containerFromDto,
} from '../../../shared/infrastructure/api-dtos';
import type { Sale } from '../../sales/domain/sale';
import { safeNumber } from '../../../shared/domain/numbers';
import { toLocalDateTime } from '../../../shared/domain/dates';
import {
  Purchase,
  PurchaseRepository,
  PurchaseFilter,
  NewPurchase,
  PurchaseWeighing,
  matchesFilterPurchase,
} from '../domain/purchase';
import { Supplier, SupplierRepository } from '../domain/supplier';

/* ---------- Backend DTOs + mappers (anti-corruption layer) ---------- */

interface PurchaseLineDto {
  readonly id: string;
  readonly gradeId: string;
  readonly grade: string;
  readonly factoryDestination: boolean;
  readonly pricePerKg: number | null;
  readonly kilograms: number;
  readonly weighings: readonly WeighingDto[];
}

/** Purchase as returned by the backend. */
export interface PurchaseDto {
  readonly id: string;
  readonly number: number;
  readonly dateTime: string;
  readonly supplier: PartnerSummaryDto;
  readonly lines: readonly PurchaseLineDto[];
  readonly notes: string | null;
  readonly status: 'REGISTERED' | 'CANCELLED';
  readonly editable?: boolean;
}

/** Human-readable purchase code built from its sequence number (C-000123). */
export function purchaseCode(number: number): string {
  return `C-${String(number).padStart(6, '0')}`;
}

/** Maps a backend purchase into the domain {@link Purchase}. */
export function purchaseFromDto(dto: PurchaseDto): Purchase {
  const first = dto.lines.find((l) => !l.factoryDestination);
  const factory = dto.lines.find((l) => l.factoryDestination);
  // Extra grades created by the user are grouped by their destination (first or factory).
  const weighings = dto.lines.flatMap((l) =>
    l.weighings.map((p): Omit<PurchaseWeighing, 'number'> => ({
      grade: gradeFromCatalog(l),
      container: containerFromDto(p.containerType),
      containerCount: safeNumber(p.containerCount),
      kilos: safeNumber(p.kilograms),
    })),
  );
  return {
    id: dto.id,
    code: purchaseCode(dto.number),
    supplierId: dto.supplier.id,
    supplierName: dto.supplier.name,
    dateTime: dto.dateTime,
    prices: {
      first: safeNumber(first?.pricePerKg),
      factory: safeNumber(factory?.pricePerKg),
    },
    weighings: weighings.map((p, i) => ({ ...p, number: i + 1 })),
    notes: dto.notes,
    cancelled: dto.status === 'CANCELLED',
    factoryLotId: factory && factory.kilograms > 0 ? factory.id : null,
    editable: dto.editable ?? true,
  };
}

/**
 * Body of `POST /purchases` and `PUT /purchases/{id}`. The date-time is sent as local Lima time
 * without a zone (yyyy-MM-ddTHH:mm:ss); the totals are computed by the server.
 */
export function newPurchaseToDto(c: NewPurchase, ids: Readonly<Record<Grade, string>>): unknown {
  const dateTime = new Date(c.dateTime);
  const line = (grade: Grade, price: number) => ({
    gradeId: ids[grade],
    pricePerKg: price > 0 ? price : null,
    weighings: c.weighings
      .filter((p) => p.grade === grade)
      .map((p) => ({
        kilograms: p.kilos,
        containerCount: p.containerCount,
        containerType: p.container,
      })),
  });
  return {
    supplierId: c.supplierId,
    dateTime: Number.isNaN(dateTime.getTime()) ? undefined : toLocalDateTime(dateTime),
    notes: c.notes,
    lines: [line('FIRST', c.prices.first), line('FACTORY', c.prices.factory)].filter(
      (l) => l.weighings.length > 0,
    ),
  };
}

/* ---------- HTTP adapter ---------- */

/** HTTP adapter of {@link PurchaseRepository} backed by the purchase endpoints. */
@Injectable()
export class PurchaseHttpRepository extends PurchaseRepository {
  private readonly http = inject(HttpClient);
  private readonly catalog = inject(CatalogRepository);
  private readonly url = endpointUrl('purchases');

  async list(filter: PurchaseFilter): Promise<Purchase[]> {
    let params = new HttpParams();
    if (filter.supplierId) params = params.set('supplierId', filter.supplierId);
    if (filter.from) params = params.set('from', filter.from);
    if (filter.to) params = params.set('to', filter.to);
    if (filter.container) params = params.set('containerType', filter.container);
    if (filter.grade) params = params.set('gradeId', await this.catalog.idOf(filter.grade));
    if (filter.includeCancelled) params = params.set('includeCancelled', 'true');
    const dtos = await fetchAllPages<PurchaseDto>(this.http, this.url, params);
    // Client-side double check (e.g. extra grades grouped as first grade).
    return dtos.map(purchaseFromDto).filter((c) => matchesFilterPurchase(c, filter));
  }

  async get(id: string): Promise<Purchase> {
    return purchaseFromDto(await firstValueFrom(this.http.get<PurchaseDto>(`${this.url}/${id}`)));
  }

  async register(purchase: NewPurchase): Promise<Purchase> {
    const body = newPurchaseToDto(purchase, await this.gradeIds());
    return purchaseFromDto(await firstValueFrom(this.http.post<PurchaseDto>(this.url, body)));
  }

  async update(id: string, purchase: NewPurchase): Promise<Purchase> {
    const body = newPurchaseToDto(purchase, await this.gradeIds());
    return purchaseFromDto(
      await firstValueFrom(this.http.put<PurchaseDto>(`${this.url}/${id}`, body)),
    );
  }

  async cancel(id: string, reason: string): Promise<Purchase> {
    return purchaseFromDto(
      await firstValueFrom(this.http.post<PurchaseDto>(`${this.url}/${id}/cancel`, { reason })),
    );
  }

  /** Catalog ids of the first and factory grades. */
  private async gradeIds(): Promise<Record<Grade, string>> {
    const [first, factory] = await Promise.all([
      this.catalog.idOf('FIRST'),
      this.catalog.idOf('FACTORY'),
    ]);
    return { FIRST: first, FACTORY: factory };
  }
}

/* ---------- Demo adapter ---------- */

const STORAGE_KEY = 'demo.purchases';

/** Demo adapter of {@link PurchaseRepository} that stores purchases in the browser. */
@Injectable()
export class PurchaseMockRepository extends PurchaseRepository {
  private readonly db = inject(LocalDb);
  private readonly suppliers = inject(SupplierRepository);

  async list(filter: PurchaseFilter): Promise<Purchase[]> {
    const list = this.findAll()
      .filter((c) => matchesFilterPurchase(c, filter))
      .sort((a, b) => b.dateTime.localeCompare(a.dateTime));
    return delay(list);
  }

  async get(id: string): Promise<Purchase> {
    const c = this.findAll().find((x) => x.id === id);
    if (!c) throw new AppError('La compra no existe.', 'NOT_FOUND');
    return delay(c);
  }

  async register(data: NewPurchase): Promise<Purchase> {
    const supplier = await this.supplierFor(data.supplierId, null);
    const list = this.findAll();
    const purchase: Purchase = {
      ...data,
      id: newId(),
      code: `C-${String(list.length + 1).padStart(6, '0')}`,
      supplierName: supplier.name,
      cancelled: false,
      factoryLotId: null,
      editable: true,
    };
    this.db.write(STORAGE_KEY, [...list, purchase]);
    return delay(purchase);
  }

  async update(id: string, data: NewPurchase): Promise<Purchase> {
    const list = this.findAll();
    const current = list.find((x) => x.id === id);
    if (!current) throw new AppError('La compra no existe.', 'NOT_FOUND');
    if (current.cancelled) {
      throw new AppError('La compra está anulada: no se puede editar.', 'PURCHASE_CANCELLED');
    }
    if (!current.editable) {
      throw new AppError('La pasa de esta compra ya se vendió a una fábrica.', 'LOT_ALREADY_SOLD');
    }
    const supplier = await this.supplierFor(data.supplierId, current.supplierId);
    const updated: Purchase = { ...current, ...data, supplierName: supplier.name };
    this.db.write(
      STORAGE_KEY,
      list.map((x) => (x.id === id ? updated : x)),
    );
    return delay(updated);
  }

  async cancel(id: string): Promise<Purchase> {
    const list = this.findAll();
    const c = list.find((x) => x.id === id);
    if (!c) throw new AppError('La compra no existe.', 'NOT_FOUND');
    if (!c.editable)
      throw new AppError('La pasa de esta compra ya se vendió a una fábrica.', 'LOT_ALREADY_SOLD');
    const cancelled: Purchase = { ...c, cancelled: true };
    this.db.write(
      STORAGE_KEY,
      list.map((x) => (x.id === id ? cancelled : x)),
    );
    return delay(cancelled);
  }

  /**
   * Supplier of the purchase. It must exist and be active, unless it is the supplier the
   * purchase already had (`keptId`), which may have been deactivated since.
   */
  private async supplierFor(id: string, keptId: string | null): Promise<Supplier> {
    const supplier = (await this.suppliers.list()).find((p) => p.id === id);
    if (!supplier) throw new AppError('El proveedor no existe.', 'NOT_FOUND');
    if (!supplier.active && supplier.id !== keptId) {
      throw new AppError('El proveedor está dado de baja.', 'INACTIVE_SUPPLIER');
    }
    return supplier;
  }

  /** In demo mode the factory lot is the purchase itself; it is locked once sold. */
  private findAll(): Purchase[] {
    const sold = new Set(
      this.db
        .read<Sale[]>('demo.sales', [])
        .filter((v) => !v.cancelled)
        .flatMap((v) => v.origin?.lotIds ?? []),
    );
    return this.db.read<Purchase[]>(STORAGE_KEY, []).map((c) => ({
      ...c,
      factoryLotId: c.weighings.some((p) => p.grade === 'FACTORY') ? c.id : null,
      editable: !sold.has(c.id),
    }));
  }
}
