import { endpointUrl } from '../config/api';
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AppError } from '../http/api-error';
import { Grade } from '../../shared/domain/catalogs';

/**
 * Grade as it exists in the backend catalog (data, not an enum).
 * The frontend maps it to its own language: factory destination → 'FACTORY'; otherwise → 'FIRST'.
 */
export interface GradeCatalog {
  readonly id: string;
  readonly productId: string;
  readonly name: string;
  readonly factoryDestination: boolean;
  readonly active: boolean;
  readonly sortOrder: number;
}

/**
 * Maps a catalog grade into the app {@link Grade}: factory-destination grades are `'FACTORY'`,
 * the rest `'FIRST'`.
 */
export function gradeFromCatalog(c: Pick<GradeCatalog, 'factoryDestination'>): Grade {
  return c.factoryDestination ? 'FACTORY' : 'FIRST';
}

/** Port for the product and grade catalog. */
export abstract class CatalogRepository {
  abstract grades(): Promise<GradeCatalog[]>;

  /** Id of the main grade (lowest order, active) for first or factory grade. */
  async idOf(grade: Grade): Promise<string> {
    const list = (await this.grades())
      .filter((c) => c.active && gradeFromCatalog(c) === grade)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const first = list[0];
    if (!first)
      throw new AppError(
        `No hay una calidad "${grade === 'FACTORY' ? 'Fábrica' : 'Primera'}" activa en el catálogo.`,
      );
    return first.id;
  }

  async gradeById(id: string): Promise<Grade | null> {
    const c = (await this.grades()).find((x) => x.id === id);
    return c ? gradeFromCatalog(c) : null;
  }
}

interface ProductDto {
  readonly id: string;
  readonly name: string;
  readonly active: boolean;
}

/** HTTP adapter of {@link CatalogRepository} backed by the product and grade endpoints. */
@Injectable()
export class CatalogHttpRepository extends CatalogRepository {
  private readonly http = inject(HttpClient);
  private cache: Promise<GradeCatalog[]> | null = null;

  grades(): Promise<GradeCatalog[]> {
    this.cache ??= this.load().catch((e: unknown) => {
      this.cache = null;
      throw e;
    });
    return this.cache;
  }

  private async load(): Promise<GradeCatalog[]> {
    const products = await firstValueFrom(this.http.get<ProductDto[]>(endpointUrl('products')));
    const product = products.find((p) => p.active) ?? products[0];
    if (!product) return [];
    return firstValueFrom(
      this.http.get<GradeCatalog[]>(`${endpointUrl('products')}/${product.id}/grades`),
    );
  }
}

/** Demo adapter of {@link CatalogRepository} with the default passion fruit catalog. */
@Injectable()
export class CatalogMockRepository extends CatalogRepository {
  private readonly list: GradeCatalog[] = [
    {
      id: 'FIRST',
      productId: 'PASSION_FRUIT',
      name: 'Primera',
      factoryDestination: false,
      active: true,
      sortOrder: 1,
    },
    {
      id: 'FACTORY',
      productId: 'PASSION_FRUIT',
      name: 'Fábrica',
      factoryDestination: true,
      active: true,
      sortOrder: 2,
    },
  ];

  grades(): Promise<GradeCatalog[]> {
    return Promise.resolve(this.list);
  }
}
