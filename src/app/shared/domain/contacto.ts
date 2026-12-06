/**
 * Datos de contacto comunes a proveedores (agricultores) y compradores.
 * Cada contexto define su propia entidad; esto solo evita repetir campos.
 */
export interface DatosContacto {
  readonly nombre: string;
  /** DNI, RUC o carné de extranjería, opcional. */
  readonly documento: string | null;
  readonly telefono: string | null;
  readonly direccion: string | null;
}

export interface EntidadActivable {
  readonly id: string;
  readonly activo: boolean;
  readonly creadoEn: string;
}

export type Contacto = DatosContacto & EntidadActivable;

export function normalizarTexto(valor: string | null | undefined): string | null {
  const limpio = (valor ?? '').trim();
  return limpio.length > 0 ? limpio : null;
}

/** Puerto genérico para catálogos de contactos (proveedores, compradores). */
export abstract class ContactoRepository<T extends Contacto, D extends DatosContacto> {
  abstract listar(): Promise<T[]>;
  abstract crear(datos: D): Promise<T>;
  abstract actualizar(id: string, datos: D): Promise<T>;
  abstract cambiarEstado(id: string, activo: boolean): Promise<T>;
}

export function ordenarPorNombre<T extends DatosContacto>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}
