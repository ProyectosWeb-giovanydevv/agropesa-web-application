import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { endpointUrl } from '../config/api';
import { LocalDb } from '../storage/local-db';
import { ToastService } from '../ui/toast.service';
import { AuthHttpGateway } from './auth-http.gateway';
import { AuthGateway } from './auth.gateway';
import { authInterceptor } from './auth.interceptor';
import { AuthStore } from './auth.store';
import { testSession } from './auth.testing';

describe('authInterceptor and account errors', () => {
  let http: HttpTestingController;
  let store: AuthStore;
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthGateway, useClass: AuthHttpGateway },
      ],
    });
    TestBed.inject(LocalDb).write('session', testSession());
    http = TestBed.inject(HttpTestingController);
    store = TestBed.inject(AuthStore);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  const toasts = () =>
    TestBed.inject(ToastService)
      .toasts()
      .map((t) => t.message);

  /** Calls a business endpoint that answers 403 with the given code. */
  async function forbidden(code: string, detail: string): Promise<void> {
    const url = endpointUrl('purchases');
    const call = firstValueFrom(TestBed.inject(HttpClient).get(url)).catch((e: unknown) =>
      TestBed.inject(ToastService).error(e),
    );
    http.expectOne(url).flush({ code, detail }, { status: 403, statusText: 'Forbidden' });
    await call;
  }

  it('opens the pending screen with the name of the company and without a toast', async () => {
    await forbidden('COMPANY_PENDING', 'Tu cuenta está en revisión');
    expect(store.notice()).toEqual({
      status: 'PENDING',
      companyName: 'Frutos del Valle',
      detail: 'Tu cuenta está en revisión',
    });
    expect(store.authenticated()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/account-pending']);
    expect(toasts()).toEqual([]);
  });

  it('opens the blocked screen with the explanation of the backend', async () => {
    await forbidden('COMPANY_REJECTED', 'Tu solicitud fue rechazada. Motivo: RUC falso');
    expect(store.notice()?.detail).toContain('RUC falso');
    expect(navigate).toHaveBeenCalledWith(['/account-blocked']);
  });

  it('signs out a deactivated user with a single message', async () => {
    await forbidden('USER_INACTIVE', 'Tu usuario está desactivado');
    expect(store.authenticated()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/login']);
    expect(toasts()).toEqual(['Tu usuario está desactivado']);
  });

  it('forces the password change and keeps the session', async () => {
    await forbidden('PASSWORD_CHANGE_REQUIRED', 'Debes cambiar tu contraseña');
    expect(store.mustChangePassword()).toBe(true);
    expect(navigate).toHaveBeenCalledWith(['/change-password']);
  });

  it('leaves the other 403 errors to the screen', async () => {
    await forbidden('ACCESS_DENIED', 'No tienes permiso');
    expect(store.authenticated()).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
    expect(toasts()).toEqual(['No tienes permiso']);
  });

  it('sends the token to change the password, but not to sign in', async () => {
    const change = store.changePassword('vieja123', 'nueva1234');
    const patch = http.expectOne(`${endpointUrl('auth')}/me/password`);
    expect(patch.request.headers.get('Authorization')).toBe('Bearer jwt');
    patch.flush(null, { status: 204, statusText: 'No Content' });
    await change;

    const login = store.login({ email: 'a@b.pe', password: 'x' }).catch(() => null);
    const post = http.expectOne(`${endpointUrl('auth')}/login`);
    expect(post.request.headers.has('Authorization')).toBe(false);
    post.flush(
      { code: 'COMPANY_SUSPENDED', detail: 'Suspendida' },
      { status: 403, statusText: 'Forbidden' },
    );
    await login;
    expect(store.notice()?.status).toBe('SUSPENDED');
  });

  it('treats a sign-up without a token as pending', async () => {
    const register = store.register({
      name: 'Rosa',
      email: 'rosa@correo.pe',
      password: 'maracuya2026',
      acceptTerms: true,
      company: { legalName: 'Frutos', ruc: null, phone: null },
    });
    const request = http.expectOne(`${endpointUrl('auth')}/register`);
    expect(request.request.body).toMatchObject({ acceptTerms: true, companyName: 'Frutos' });
    request.flush({ token: null, user: {}, company: { companyName: 'Frutos', status: 'PENDING' } });
    await register;
    expect(store.landingUrl()).toBe('/account-pending');
    expect(store.notice()?.companyName).toBe('Frutos');
  });
});
