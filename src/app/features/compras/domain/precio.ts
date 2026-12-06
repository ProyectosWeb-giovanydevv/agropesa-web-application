import { AppError } from '../../../core/http/api-error';
import { Calidad } from '../../../shared/domain/catalogos';
import { numeroSeguro, redondear2 } from '../../../shared/domain/numeros';
import { PreciosCompra } from './compra';

/**
 * Precio por kilo de compra para una calidad, vigente desde una fecha.
 * El historial permite saber a cuánto se pagaba cada semana.
 */
export interface PrecioReferencial {
  readonly id: string;
  readonly calidad: Calidad;
  readonly precioKg: number;
  readonly vigenteDesde: string;
  readonly nota: string | null;
}

export interface NuevoPrecio {
  readonly calidad: Calidad;
  readonly precioKg: number;
  readonly vigenteDesde: string;
  readonly nota: string | null;
}

export function prepararNuevoPrecio(p: NuevoPrecio): NuevoPrecio {
  const precioKg = numeroSeguro(p.precioKg);
  if (precioKg <= 0) throw new AppError('El precio por kilo debe ser mayor a 0.');
  if (!p.vigenteDesde) throw new AppError('Indica desde qué fecha rige el precio.');
  return { ...p, precioKg: redondear2(precioKg), nota: p.nota?.trim() || null };
}

/** Precio vigente a una fecha: el último registrado con vigenteDesde <= fecha. */
export function precioVigente(
  historial: readonly PrecioReferencial[],
  calidad: Calidad,
  fechaISO: string,
): PrecioReferencial | null {
  return (
    historial
      .filter((p) => p.calidad === calidad && p.vigenteDesde <= fechaISO)
      .sort((a, b) => b.vigenteDesde.localeCompare(a.vigenteDesde))[0] ?? null
  );
}

export function preciosVigentes(
  historial: readonly PrecioReferencial[],
  fechaISO: string,
): PreciosCompra {
  return {
    primera: precioVigente(historial, 'PRIMERA', fechaISO)?.precioKg ?? 0,
    fabrica: precioVigente(historial, 'FABRICA', fechaISO)?.precioKg ?? 0,
  };
}

export abstract class PrecioRepository {
  abstract listar(): Promise<PrecioReferencial[]>;
  abstract registrar(precio: NuevoPrecio): Promise<PrecioReferencial>;
  abstract actualizar(id: string, precio: NuevoPrecio): Promise<PrecioReferencial>;
}
