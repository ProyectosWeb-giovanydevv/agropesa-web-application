/** Signed-in user as the app knows it. */
export interface User {
  readonly id: string;
  readonly name: string;
  readonly email: string;
}

/** Authenticated session: bearer token plus the signed-in user. */
export interface Session {
  readonly token: string;
  readonly user: User;
  /** false on the first Google sign-in: the company data still has to be completed. */
  readonly profileComplete?: boolean;
}

/** E-mail and password typed on the login screen. */
export interface LoginCredentials {
  readonly email: string;
  readonly password: string;
}

/** Data requested when signing up the administrator and their company. */
export interface SignUpData {
  readonly name: string;
  readonly email: string;
  readonly password: string;
  readonly company: {
    readonly legalName: string;
    readonly ruc: string | null;
    readonly phone: string | null;
    readonly logo: string | null;
  };
}
