import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AppError, toAppError } from '../http/api-error';
import { LocalDb } from '../storage/local-db';
import { ToastService } from '../ui/toast.service';
import { AuthGateway } from './auth.gateway';
import {
  AccountNotice,
  LoginCredentials,
  SignInResult,
  SignUpData,
  Session,
  restoreSession,
} from './auth.models';

const SESSION_KEY = 'session';
const NOTICE_KEY = 'account-notice';

const BLOCKED_STATUS: Partial<Record<string, AccountNotice['status']>> = {
  COMPANY_PENDING: 'PENDING',
  COMPANY_SUSPENDED: 'SUSPENDED',
  COMPANY_REJECTED: 'REJECTED',
};

/** Session state (application facade for the UI). */
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly gateway = inject(AuthGateway);
  private readonly db = inject(LocalDb);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  private readonly _session = signal<Session | null>(
    restoreSession(this.db.read<Session | null>(SESSION_KEY, null)),
  );
  private readonly _notice = signal<AccountNotice | null>(
    this.db.read<AccountNotice | null>(NOTICE_KEY, null),
  );
  readonly session = this._session.asReadonly();
  /** Set while the account waits for approval or is blocked: there is no session. */
  readonly notice = this._notice.asReadonly();
  readonly user = computed(() => this._session()?.user ?? null);
  readonly authenticated = computed(() => this._session() !== null);
  readonly token = computed(() => this._session()?.token ?? null);
  readonly platformAdmin = computed(() => this.user()?.role === 'PLATFORM_ADMIN');
  readonly mustChangePassword = computed(() => this.user()?.mustChangePassword === true);
  /** After the first Google sign-in the company data must be completed. */
  readonly profileComplete = computed(() => this._session()?.profileComplete !== false);
  /** First screen of the user, according to the state of the account. */
  readonly landingUrl = computed(() => {
    const notice = this._notice();
    if (notice) return notice.status === 'PENDING' ? '/account-pending' : '/account-blocked';
    if (!this.authenticated()) return '/login';
    if (this.mustChangePassword()) return '/change-password';
    return this.platformAdmin() ? '/admin' : '/home';
  });

  async login(credentials: LoginCredentials): Promise<void> {
    this.setSession(await this.signIn(() => this.gateway.login(credentials)));
  }

  async register(data: SignUpData): Promise<void> {
    this.accept(await this.signIn(() => this.gateway.register(data)));
  }

  async loginWithGoogle(idToken: string, acceptTerms = false): Promise<void> {
    this.accept(await this.signIn(() => this.gateway.loginWithGoogle(idToken, acceptTerms)));
  }

  /** Opens the first screen after a sign-in, a sign-up or a password change. */
  async enter(): Promise<void> {
    const url = this.landingUrl();
    if (url === '/home' && !this.profileComplete()) {
      await this.router.navigate(['/company']);
      this.toast.info('Completa los datos de tu empresa para los reportes.');
      return;
    }
    await this.router.navigate([url]);
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await this.gateway.changePassword(currentPassword, newPassword);
    this.setMustChangePassword(false);
  }

  logout(): void {
    this.clear();
    void this.router.navigate(['/login']);
  }

  /**
   * Reacts to the errors that stop the whole account: opens the pending or blocked screen, signs
   * out a deactivated user, or forces the password change. Returns whether the error was handled.
   */
  handleAccessError(error: unknown): boolean {
    const { code, message } = toAppError(error);
    const status = BLOCKED_STATUS[code];
    if (status) {
      const companyName = this._session()?.company?.name ?? this._notice()?.companyName ?? null;
      this.setNotice({ status, companyName, detail: message });
    } else if (code === 'USER_INACTIVE') {
      this.clear();
      this.toast.error(new AppError(message));
    } else if (code === 'PASSWORD_CHANGE_REQUIRED') {
      this.setMustChangePassword(true);
    } else {
      return false;
    }
    void this.router.navigate([this.landingUrl()]);
    return true;
  }

  private async signIn<T>(action: () => Promise<T>): Promise<T> {
    try {
      return await action();
    } catch (e) {
      this.handleAccessError(e);
      throw e;
    }
  }

  private accept(result: SignInResult): void {
    if (result.status === 'SIGNED_IN') this.setSession(result.session);
    else this.setNotice({ status: 'PENDING', companyName: result.companyName, detail: null });
  }

  private setSession(session: Session): void {
    this._session.set(session);
    this.db.write(SESSION_KEY, session);
    this._notice.set(null);
    this.db.remove(NOTICE_KEY);
  }

  private setNotice(notice: AccountNotice): void {
    this.clear();
    this._notice.set(notice);
    this.db.write(NOTICE_KEY, notice);
  }

  private setMustChangePassword(mustChangePassword: boolean): void {
    const session = this._session();
    if (session) this.setSession({ ...session, user: { ...session.user, mustChangePassword } });
  }

  private clear(): void {
    this._session.set(null);
    this.db.remove(SESSION_KEY);
    this._notice.set(null);
    this.db.remove(NOTICE_KEY);
  }
}
