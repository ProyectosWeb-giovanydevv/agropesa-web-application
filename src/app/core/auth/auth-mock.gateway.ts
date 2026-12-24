import { Injectable, inject } from '@angular/core';
import { CompanyRepository } from '../company/company.repository';
import { AppError } from '../http/api-error';
import { TERMS_VERSION } from '../legal/legal-info';
import { LocalDb, delay, newId } from '../storage/local-db';
import { AuthGateway } from './auth.gateway';
import { LoginCredentials, SignInResult, SignUpData, Session } from './auth.models';

interface StoredUser {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly passwordHash: string;
  readonly termsVersion?: string;
}

const STORAGE_KEY = 'demo.users';
const CURRENT_USER_KEY = 'demo.current-user';

async function hash(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Demo adapter: stores users in the browser. Only for trying the app without a backend. There is no
 * platform administrator, so new accounts are approved at once.
 */
@Injectable()
export class AuthMockGateway extends AuthGateway {
  private readonly db = inject(LocalDb);
  private readonly company = inject(CompanyRepository);

  async login({ email, password }: LoginCredentials): Promise<Session> {
    const user = this.users().find((x) => x.email === email.trim().toLowerCase());
    if (!user || user.passwordHash !== (await hash(password))) {
      throw new AppError('Correo o contraseña incorrectos.', 'INVALID_CREDENTIALS');
    }
    return delay(await this.session(user));
  }

  async register(data: SignUpData): Promise<SignInResult> {
    requireTerms(data.acceptTerms);
    const users = this.users();
    const email = data.email.trim().toLowerCase();
    if (users.some((x) => x.email === email)) {
      throw new AppError('Ya existe una cuenta con ese correo.', 'EMAIL_ALREADY_REGISTERED');
    }
    const created: StoredUser = {
      id: newId(),
      name: data.name.trim(),
      email,
      passwordHash: await hash(data.password),
      termsVersion: TERMS_VERSION,
    };
    this.db.write(STORAGE_KEY, [...users, created]);
    await this.company.save({
      legalName: data.company.legalName,
      ruc: data.company.ruc,
      phone: data.company.phone,
      address: null,
      email,
      logo: null,
    });
    return delay<SignInResult>({ status: 'SIGNED_IN', session: await this.session(created) });
  }

  async loginWithGoogle(idToken: string): Promise<SignInResult> {
    // Demo mode does not validate the token: a test account is created/used.
    const user = {
      id: 'google-demo',
      name: idToken === 'demo' ? 'Usuario Google (demo)' : 'Usuario Google',
      email: 'google.demo@maracuya.app',
    };
    return delay<SignInResult>({ status: 'SIGNED_IN', session: await this.session(user) });
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const users = this.users();
    const user = users.find((u) => u.id === this.db.read<string>(CURRENT_USER_KEY, ''));
    if (!user || user.passwordHash !== (await hash(currentPassword))) {
      throw new AppError('La contraseña actual no es correcta.', 'CURRENT_PASSWORD_INCORRECT');
    }
    const updated = { ...user, passwordHash: await hash(newPassword) };
    this.db.write(
      STORAGE_KEY,
      users.map((u) => (u.id === user.id ? updated : u)),
    );
    await delay(null);
  }

  private users(): StoredUser[] {
    return this.db.read<StoredUser[]>(STORAGE_KEY, []);
  }

  private async session(
    user: Omit<StoredUser, 'passwordHash'> & Partial<StoredUser>,
  ): Promise<Session> {
    this.db.write(CURRENT_USER_KEY, user.id);
    return {
      token: `demo.${newId()}`,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: 'ADMIN',
        hasPassword: user.passwordHash !== undefined,
        mustChangePassword: false,
        termsVersion: user.termsVersion ?? null,
      },
      company: { name: (await this.company.get()).legalName, status: 'ACTIVE' },
      profileComplete: true,
    };
  }
}

function requireTerms(accepted: boolean): void {
  if (accepted) return;
  throw new AppError(
    'Debes aceptar los Términos y Condiciones y la Política de Privacidad.',
    'TERMS_NOT_ACCEPTED',
  );
}
