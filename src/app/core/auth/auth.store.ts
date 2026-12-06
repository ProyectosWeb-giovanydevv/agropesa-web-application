import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { LocalDb } from '../storage/local-db';
import { AuthGateway } from './auth.gateway';
import { LoginCredentials, SignUpData, Session } from './auth.models';

const SESSION_KEY = 'session';

/** Session state (application facade for the UI). */
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly gateway = inject(AuthGateway);
  private readonly db = inject(LocalDb);
  private readonly router = inject(Router);

  private readonly _session = signal<Session | null>(
    this.db.read<Session | null>(SESSION_KEY, null),
  );
  readonly session = this._session.asReadonly();
  readonly user = computed(() => this._session()?.user ?? null);
  readonly authenticated = computed(() => this._session() !== null);
  readonly token = computed(() => this._session()?.token ?? null);
  /** After the first Google sign-in the company data must be completed. */
  readonly profileComplete = computed(() => this._session()?.profileComplete !== false);

  async login(credentials: LoginCredentials): Promise<void> {
    this.setSession(await this.gateway.login(credentials));
  }

  async register(data: SignUpData): Promise<void> {
    this.setSession(await this.gateway.register(data));
  }

  async loginWithGoogle(idToken: string): Promise<void> {
    this.setSession(await this.gateway.loginWithGoogle(idToken));
  }

  logout(): void {
    this._session.set(null);
    this.db.remove(SESSION_KEY);
    void this.router.navigate(['/login']);
  }

  private setSession(session: Session): void {
    this._session.set(session);
    this.db.write(SESSION_KEY, session);
  }
}
