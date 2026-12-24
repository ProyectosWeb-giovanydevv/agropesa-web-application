/** `ADMIN`: user of a company. `PLATFORM_ADMIN`: owner of the platform, who only uses the admin area. */
export type AccountRole = 'ADMIN' | 'PLATFORM_ADMIN';

/** Approval status of a company. Only the users of an `ACTIVE` company can work. */
export type CompanyStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'REJECTED';

/** Signed-in user as the app knows it. */
export interface User {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: AccountRole;
  /** false for accounts that only sign in with Google: they have no password to change. */
  readonly hasPassword: boolean;
  /** true with a temporary password: nothing else works until it is changed. */
  readonly mustChangePassword: boolean;
  /** Version of the legal texts the user accepted, or null if it was never recorded. */
  readonly termsVersion: string | null;
}

/** Company of the session. */
export interface SessionCompany {
  readonly name: string;
  readonly status: CompanyStatus;
}

/** Authenticated session: bearer token plus the signed-in user. */
export interface Session {
  readonly token: string;
  readonly user: User;
  /** null for the platform administrator. */
  readonly company: SessionCompany | null;
  /** false on the first Google sign-in: the company data still has to be completed. */
  readonly profileComplete?: boolean;
}

/** Answer to a sign-up or a Google sign-in: a session, or a company that waits for approval. */
export type SignInResult =
  | { readonly status: 'SIGNED_IN'; readonly session: Session }
  | { readonly status: 'PENDING'; readonly companyName: string | null };

/** Why an account cannot be used; shown on a full screen. */
export interface AccountNotice {
  readonly status: Exclude<CompanyStatus, 'ACTIVE'>;
  readonly companyName: string | null;
  /** Explanation sent by the backend (it includes the reason of a rejection). */
  readonly detail: string | null;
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
  /** Acceptance of the Terms and Conditions and the Privacy Policy. */
  readonly acceptTerms: boolean;
  readonly company: {
    readonly legalName: string;
    readonly ruc: string | null;
    readonly phone: string | null;
  };
}

/** Completes a session stored by a version earlier than 1.1.0, which had fewer fields. */
export function restoreSession(stored: Session | null): Session | null {
  if (!stored) return null;
  return {
    ...stored,
    company: stored.company ?? null,
    user: {
      ...stored.user,
      role: stored.user.role ?? 'ADMIN',
      hasPassword: stored.user.hasPassword ?? true,
      mustChangePassword: stored.user.mustChangePassword ?? false,
      termsVersion: stored.user.termsVersion ?? null,
    },
  };
}
