import { CredencialesLogin, DatosRegistro, Sesion } from './auth.models';

/** Puerto de autenticación. Lo implementan el adaptador HTTP y el adaptador demo. */
export abstract class AuthGateway {
  abstract login(credenciales: CredencialesLogin): Promise<Sesion>;
  abstract registrar(datos: DatosRegistro): Promise<Sesion>;
  /** Recibe el ID token que entrega Google Identity Services. */
  abstract loginConGoogle(idToken: string): Promise<Sesion>;
}
