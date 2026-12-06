import { LoginCredentials, SignUpData, Session } from './auth.models';

/** Authentication port. Implemented by the HTTP adapter and the demo adapter. */
export abstract class AuthGateway {
  abstract login(credentials: LoginCredentials): Promise<Session>;
  abstract register(data: SignUpData): Promise<Session>;
  /** Receives the ID token issued by Google Identity Services. */
  abstract loginWithGoogle(idToken: string): Promise<Session>;
}
