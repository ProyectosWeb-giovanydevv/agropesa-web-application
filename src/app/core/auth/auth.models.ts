export interface Usuario {
  readonly id: string;
  readonly nombre: string;
  readonly email: string;
}

export interface Sesion {
  readonly token: string;
  readonly usuario: Usuario;
  /** false en el primer ingreso con Google: falta completar los datos de la empresa. */
  readonly perfilCompleto?: boolean;
}

export interface CredencialesLogin {
  readonly email: string;
  readonly password: string;
}

/** Datos que pide el registro del administrador y de su empresa. */
export interface DatosRegistro {
  readonly nombre: string;
  readonly email: string;
  readonly password: string;
  readonly empresa: {
    readonly razonSocial: string;
    readonly ruc: string | null;
    readonly telefono: string | null;
    readonly logo: string | null;
  };
}
