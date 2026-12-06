import { Contacto, ContactoRepository, DatosContacto } from '../../../shared/domain/contacto';

/** Agricultor que le vende la fruta a la empresa. */
export type Proveedor = Contacto;
export type DatosProveedor = DatosContacto;

export abstract class ProveedorRepository extends ContactoRepository<Proveedor, DatosProveedor> {}
