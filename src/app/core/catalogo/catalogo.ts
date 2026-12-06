import { urlApi } from '../config/api';
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AppError } from '../http/api-error';
import { Calidad } from '../../shared/domain/catalogos';

/**
 * Calidad tal como existe en el catálogo del backend (dato, no enum).
 * El frontend la traduce a su lenguaje: destinoFabrica = true → 'FABRICA' (pasa); si no → 'PRIMERA'.
 */
export interface CalidadCatalogo {
  readonly id: string;
  readonly productoId: string;
  readonly nombre: string;
  readonly destinoFabrica: boolean;
  readonly activa: boolean;
  readonly orden: number;
}

export function calidadDeCatalogo(c: Pick<CalidadCatalogo, 'destinoFabrica'>): Calidad {
  return c.destinoFabrica ? 'FABRICA' : 'PRIMERA';
}

/** Puerto del catálogo de producto y calidades. */
export abstract class CatalogoRepository {
  abstract calidades(): Promise<CalidadCatalogo[]>;

  /** Id de la calidad principal (menor orden, activa) para Primera o Fábrica. */
  async idDe(calidad: Calidad): Promise<string> {
    const lista = (await this.calidades())
      .filter((c) => c.activa && calidadDeCatalogo(c) === calidad)
      .sort((a, b) => a.orden - b.orden);
    const primera = lista[0];
    if (!primera)
      throw new AppError(
        `No hay una calidad "${calidad === 'FABRICA' ? 'Fábrica' : 'Primera'}" activa en el catálogo.`,
      );
    return primera.id;
  }

  async calidadPorId(id: string): Promise<Calidad | null> {
    const c = (await this.calidades()).find((x) => x.id === id);
    return c ? calidadDeCatalogo(c) : null;
  }
}

interface ProductoDto {
  readonly id: string;
  readonly nombre: string;
  readonly activo: boolean;
}

@Injectable()
export class CatalogoHttpRepository extends CatalogoRepository {
  private readonly http = inject(HttpClient);
  private cache: Promise<CalidadCatalogo[]> | null = null;

  calidades(): Promise<CalidadCatalogo[]> {
    this.cache ??= this.cargar().catch((e: unknown) => {
      this.cache = null;
      throw e;
    });
    return this.cache;
  }

  private async cargar(): Promise<CalidadCatalogo[]> {
    const productos = await firstValueFrom(this.http.get<ProductoDto[]>(urlApi('productos')));
    const producto = productos.find((p) => p.activo) ?? productos[0];
    if (!producto) return [];
    return firstValueFrom(
      this.http.get<CalidadCatalogo[]>(`${urlApi('productos')}/${producto.id}/calidades`),
    );
  }
}

@Injectable()
export class CatalogoMockRepository extends CatalogoRepository {
  private readonly lista: CalidadCatalogo[] = [
    {
      id: 'PRIMERA',
      productoId: 'MARACUYA',
      nombre: 'Primera',
      destinoFabrica: false,
      activa: true,
      orden: 1,
    },
    {
      id: 'FABRICA',
      productoId: 'MARACUYA',
      nombre: 'Fábrica',
      destinoFabrica: true,
      activa: true,
      orden: 2,
    },
  ];

  calidades(): Promise<CalidadCatalogo[]> {
    return Promise.resolve(this.lista);
  }
}
