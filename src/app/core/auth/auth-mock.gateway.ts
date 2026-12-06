import { Injectable, inject } from '@angular/core';
import { AppError } from '../http/api-error';
import { LocalDb, delay, newId } from '../storage/local-db';
import { CompanyRepository } from '../company/company.repository';
import { AuthGateway } from './auth.gateway';
import { LoginCredentials, SignUpData, Session, User } from './auth.models';

interface StoredUser extends User {
  readonly passwordHash: string;
}

const STORAGE_KEY = 'demo.users';

async function hash(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Demo adapter: stores users in the browser. Only for trying the app without a backend. */
@Injectable()
export class AuthMockGateway extends AuthGateway {
  private readonly db = inject(LocalDb);
  private readonly company = inject(CompanyRepository);

  async login({ email, password }: LoginCredentials): Promise<Session> {
    const users = this.db.read<StoredUser[]>(STORAGE_KEY, []);
    const u = users.find((x) => x.email === email.trim().toLowerCase());
    if (!u || u.passwordHash !== (await hash(password))) {
      throw new AppError('Correo o contraseña incorrectos.', 'INVALID_CREDENTIALS');
    }
    return delay(this.session(u));
  }

  async register(data: SignUpData): Promise<Session> {
    const users = this.db.read<StoredUser[]>(STORAGE_KEY, []);
    const email = data.email.trim().toLowerCase();
    if (users.some((x) => x.email === email)) {
      throw new AppError('Ya existe una cuenta con ese correo.', 'EMAIL_ALREADY_REGISTERED');
    }
    const created: StoredUser = {
      id: newId(),
      name: data.name.trim(),
      email,
      passwordHash: await hash(data.password),
    };
    this.db.write(STORAGE_KEY, [...users, created]);
    await this.company.save({
      legalName: data.company.legalName,
      ruc: data.company.ruc,
      phone: data.company.phone,
      address: null,
      email,
      logo: data.company.logo,
    });
    return delay(this.session(created));
  }

  async loginWithGoogle(idToken: string): Promise<Session> {
    // Demo mode does not validate the token: a test account is created/used.
    const user: User = {
      id: 'google-demo',
      name: idToken === 'demo' ? 'Usuario Google (demo)' : 'Usuario Google',
      email: 'google.demo@maracuya.app',
    };
    return delay(this.session(user));
  }

  private session(u: User): Session {
    return {
      token: `demo.${newId()}`,
      user: { id: u.id, name: u.name, email: u.email },
      profileComplete: true,
    };
  }
}
