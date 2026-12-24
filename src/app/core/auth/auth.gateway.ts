import { LoginCredentials, SignInResult, SignUpData, Session } from './auth.models';

/** Authentication port. Implemented by the HTTP adapter and the demo adapter. */
export abstract class AuthGateway {
  abstract login(credentials: LoginCredentials): Promise<Session>;
  /** Creates the account and its company, which waits for approval. */
  abstract register(data: SignUpData): Promise<SignInResult>;
  /**
   * Receives the ID token issued by Google Identity Services. A new account needs `acceptTerms`;
   * without it the error code is `TERMS_NOT_ACCEPTED`.
   */
  abstract loginWithGoogle(idToken: string, acceptTerms: boolean): Promise<SignInResult>;
  /** Changes the password of the signed-in user. The current session stays valid. */
  abstract changePassword(currentPassword: string, newPassword: string): Promise<void>;
}
