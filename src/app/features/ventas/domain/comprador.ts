import { Opcion } from '../../../shared/domain/catalogos';
import { Contacto, ContactoRepository, DatosContacto } from '../../../shared/domain/contacto';

/** Tipo de comprador: comerciante/mercado (primera) o fábrica (pasa). */
export type TipoComprador = 'COMERCIANTE' | 'FABRICA';

export const TIPOS_COMPRADOR: readonly Opcion<TipoComprador>[] = [
  { valor: 'COMERCIANTE', etiqueta: 'Comerciante / mercado' },
  { valor: 'FABRICA', etiqueta: 'Fábrica' },
];

export interface DatosComprador extends DatosContacto {
  readonly tipo: TipoComprador;
}

export type Comprador = Contacto & DatosComprador;

export abstract class CompradorRepository extends ContactoRepository<Comprador, DatosComprador> {}
