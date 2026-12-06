import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { urlApi } from '../../../core/config/api';
import { AppError } from '../../../core/http/api-error';
import { LocalDb, demora, nuevoId } from '../../../core/storage/local-db';
import { CatalogoRepository } from '../../../core/catalogo/catalogo';
import { CALIDADES, Calidad } from '../../../shared/domain/catalogos';
import { numeroSeguro } from '../../../shared/domain/numeros';
import { NuevoPrecio, PrecioReferencial, PrecioRepository } from '../domain/precio';

interface PrecioDto {
  readonly id: string;
  readonly calidadId: string;
  readonly precioPorKg: number;
  readonly vigenteDesde: string;
  readonly nota?: string | null;
}

function desdeDto(dto: PrecioDto, calidad: Calidad): PrecioReferencial {
  return {
    id: dto.id,
    calidad,
    precioKg: numeroSeguro(dto.precioPorKg),
    vigenteDesde: dto.vigenteDesde.slice(0, 10),
    nota: dto.nota ?? null,
  };
}

function aDto(p: NuevoPrecio): unknown {
  return { precioPorKg: p.precioKg, vigenteDesde: p.vigenteDesde, nota: p.nota };
}

function ordenar(lista: PrecioReferencial[]): PrecioReferencial[] {
  return lista.sort((a, b) => b.vigenteDesde.localeCompare(a.vigenteDesde));
}

/**
 * Los precios cuelgan de cada calidad del catálogo. Se usa la calidad principal
 * de Primera y la de Fábrica (pasa). No hay DELETE: un precio mal digitado se corrige.
 */
@Injectable()
export class PrecioHttpRepository extends PrecioRepository {
  private readonly http = inject(HttpClient);
  private readonly catalogo = inject(CatalogoRepository);

  async listar(): Promise<PrecioReferencial[]> {
    const listas = await Promise.all(
      CALIDADES.map(async ({ valor }) => {
        const id = await this.catalogo.idDe(valor);
        const dtos = await firstValueFrom(
          this.http.get<PrecioDto[]>(`${urlApi('calidades')}/${id}/precios`),
        );
        return dtos.map((d) => desdeDto(d, valor));
      }),
    );
    return ordenar(listas.flat());
  }

  async registrar(precio: NuevoPrecio): Promise<PrecioReferencial> {
    const id = await this.catalogo.idDe(precio.calidad);
    const dto = await firstValueFrom(
      this.http.post<PrecioDto>(`${urlApi('calidades')}/${id}/precios`, aDto(precio)),
    );
    return desdeDto(dto, precio.calidad);
  }

  async actualizar(id: string, precio: NuevoPrecio): Promise<PrecioReferencial> {
    const dto = await firstValueFrom(
      this.http.put<PrecioDto>(`${urlApi('precios')}/${id}`, aDto(precio)),
    );
    return desdeDto(dto, precio.calidad);
  }
}

@Injectable()
export class PrecioMockRepository extends PrecioRepository {
  private readonly db = inject(LocalDb);
  private readonly clave = 'demo.precios';

  listar(): Promise<PrecioReferencial[]> {
    return demora(ordenar(this.db.leer<PrecioReferencial[]>(this.clave, [])));
  }

  registrar(precio: NuevoPrecio): Promise<PrecioReferencial> {
    const nuevo: PrecioReferencial = { ...precio, id: nuevoId() };
    this.db.escribir(this.clave, [...this.todos(), nuevo]);
    return demora(nuevo);
  }

  actualizar(id: string, precio: NuevoPrecio): Promise<PrecioReferencial> {
    const lista = this.todos();
    if (!lista.some((p) => p.id === id))
      throw new AppError('El precio ya no existe.', 'NO_ENCONTRADO');
    const actualizado: PrecioReferencial = { ...precio, id };
    this.db.escribir(
      this.clave,
      lista.map((p) => (p.id === id ? actualizado : p)),
    );
    return demora(actualizado);
  }

  private todos(): PrecioReferencial[] {
    return this.db.leer<PrecioReferencial[]>(this.clave, []);
  }
}
