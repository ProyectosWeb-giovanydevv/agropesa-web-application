import { HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Contacto, ContactoRepository, DatosContacto, ordenarPorNombre } from '../domain/contacto';

/**
 * Implementación HTTP reutilizable. Cada subclase define la URL y su traductor
 * DTO → dominio (capa anticorrupción), para no filtrar el modelo del backend a la UI.
 */
export abstract class ContactoHttpRepository<
  T extends Contacto,
  D extends DatosContacto,
  Dto,
> extends ContactoRepository<T, D> {
  protected readonly http = inject(HttpClient);
  protected abstract readonly url: string;
  protected abstract desdeDto(dto: Dto): T;
  protected abstract aDto(datos: D): unknown;

  async listar(): Promise<T[]> {
    // Sin `activo` el backend devuelve activos y dados de baja.
    const dtos = await firstValueFrom(this.http.get<Dto[]>(this.url));
    return ordenarPorNombre(dtos.map((d) => this.desdeDto(d)));
  }

  async crear(datos: D): Promise<T> {
    return this.desdeDto(await firstValueFrom(this.http.post<Dto>(this.url, this.aDto(datos))));
  }

  async actualizar(id: string, datos: D): Promise<T> {
    return this.desdeDto(
      await firstValueFrom(this.http.put<Dto>(`${this.url}/${id}`, this.aDto(datos))),
    );
  }

  async cambiarEstado(id: string, activo: boolean): Promise<T> {
    return this.desdeDto(
      await firstValueFrom(
        this.http.patch<Dto>(`${this.url}/${id}/${activo ? 'reactivar' : 'baja'}`, {}),
      ),
    );
  }
}

/** Socio (proveedor, comprador o fábrica) tal como lo envía el backend. */
export interface ContactoDto {
  readonly id: string;
  readonly tipo: 'PROVEEDOR' | 'COMPRADOR' | 'FABRICA';
  readonly nombre: string;
  readonly documento: string | null;
  readonly telefono: string | null;
  readonly direccion: string | null;
  readonly notas?: string | null;
  readonly activo: boolean;
  readonly creadoEn: string;
}

export function contactoDesdeDto(dto: ContactoDto): Contacto {
  return {
    id: dto.id,
    nombre: dto.nombre,
    documento: dto.documento,
    telefono: dto.telefono,
    direccion: dto.direccion,
    activo: dto.activo,
    creadoEn: dto.creadoEn,
  };
}

/** Cuerpo de POST/PUT: `{ nombre, documento?, telefono?, direccion?, notas? }`. */
export function contactoADto(d: DatosContacto): unknown {
  return {
    nombre: d.nombre,
    documento: d.documento,
    telefono: d.telefono,
    direccion: d.direccion,
  };
}
