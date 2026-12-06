import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { endpointUrl } from '../../../core/config/api';
import { AppError } from '../../../core/http/api-error';
import { LocalDb, delay, newId } from '../../../core/storage/local-db';
import { CatalogRepository } from '../../../core/catalog/catalog';
import { GRADES, Grade } from '../../../shared/domain/catalogs';
import { safeNumber } from '../../../shared/domain/numbers';
import { NewPrice, ReferencePrice, PriceRepository } from '../domain/price';

interface PriceDto {
  readonly id: string;
  readonly gradeId: string;
  readonly pricePerKg: number;
  readonly effectiveFrom: string;
  readonly note?: string | null;
}

function fromDto(dto: PriceDto, grade: Grade): ReferencePrice {
  return {
    id: dto.id,
    grade,
    pricePerKg: safeNumber(dto.pricePerKg),
    effectiveFrom: dto.effectiveFrom.slice(0, 10),
    note: dto.note ?? null,
  };
}

function toDto(p: NewPrice): unknown {
  return { pricePerKg: p.pricePerKg, effectiveFrom: p.effectiveFrom, note: p.note };
}

function sort(list: ReferencePrice[]): ReferencePrice[] {
  return list.sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
}

/**
 * Prices hang from each catalog grade. The main first grade and the main factory grade
 * are used. There is no DELETE: a mistyped price is corrected instead.
 */
@Injectable()
export class PriceHttpRepository extends PriceRepository {
  private readonly http = inject(HttpClient);
  private readonly catalog = inject(CatalogRepository);

  async list(): Promise<ReferencePrice[]> {
    const lists = await Promise.all(
      GRADES.map(async ({ value }) => {
        const id = await this.catalog.idOf(value);
        const dtos = await firstValueFrom(
          this.http.get<PriceDto[]>(`${endpointUrl('grades')}/${id}/prices`),
        );
        return dtos.map((d) => fromDto(d, value));
      }),
    );
    return sort(lists.flat());
  }

  async register(price: NewPrice): Promise<ReferencePrice> {
    const id = await this.catalog.idOf(price.grade);
    const dto = await firstValueFrom(
      this.http.post<PriceDto>(`${endpointUrl('grades')}/${id}/prices`, toDto(price)),
    );
    return fromDto(dto, price.grade);
  }

  async update(id: string, price: NewPrice): Promise<ReferencePrice> {
    const dto = await firstValueFrom(
      this.http.put<PriceDto>(`${endpointUrl('prices')}/${id}`, toDto(price)),
    );
    return fromDto(dto, price.grade);
  }
}

/** Demo adapter of {@link PriceRepository} that stores the price history in the browser. */
@Injectable()
export class PriceMockRepository extends PriceRepository {
  private readonly db = inject(LocalDb);
  private readonly key = 'demo.prices';

  list(): Promise<ReferencePrice[]> {
    return delay(sort(this.db.read<ReferencePrice[]>(this.key, [])));
  }

  register(price: NewPrice): Promise<ReferencePrice> {
    const created: ReferencePrice = { ...price, id: newId() };
    this.db.write(this.key, [...this.findAll(), created]);
    return delay(created);
  }

  update(id: string, price: NewPrice): Promise<ReferencePrice> {
    const list = this.findAll();
    if (!list.some((p) => p.id === id)) throw new AppError('El precio ya no existe.', 'NOT_FOUND');
    const updated: ReferencePrice = { ...price, id };
    this.db.write(
      this.key,
      list.map((p) => (p.id === id ? updated : p)),
    );
    return delay(updated);
  }

  private findAll(): ReferencePrice[] {
    return this.db.read<ReferencePrice[]>(this.key, []);
  }
}
