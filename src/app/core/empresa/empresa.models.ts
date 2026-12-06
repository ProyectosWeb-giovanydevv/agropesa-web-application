/** Datos de la empresa del administrador; se imprimen en la cabecera de los reportes. */
export interface Empresa {
  readonly razonSocial: string;
  readonly ruc: string | null;
  readonly telefono: string | null;
  readonly direccion: string | null;
  readonly email: string | null;
  /** Logo como data URL (png/jpg). Se usa en la barra lateral y en PDF/Excel. */
  readonly logo: string | null;
}

export const EMPRESA_VACIA: Empresa = {
  razonSocial: 'Mi empresa',
  ruc: null,
  telefono: null,
  direccion: null,
  email: null,
  logo: null,
};
