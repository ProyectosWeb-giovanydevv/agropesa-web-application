import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { LocalDb } from '../storage/local-db';
import { AuthGateway } from './auth.gateway';
import {
  adminGuard,
  authGuard,
  blockedGuard,
  guestGuard,
  pendingGuard,
  sessionGuard,
} from './auth.guard';
import { AccountNotice, Session } from './auth.models';
import { testSession } from './auth.testing';

/** Result of a guard with a stored session or notice: true, or the URL it redirects to. */
function run(
  guard: CanActivateFn,
  session: Session | null,
  status: AccountNotice['status'] | null = null,
): unknown {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: AuthGateway, useValue: {} }],
  });
  const db = TestBed.inject(LocalDb);
  db.write('session', session);
  db.write('account-notice', status && { status, companyName: null, detail: null });
  const result = TestBed.runInInjectionContext(() =>
    guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
  );
  return result instanceof UrlTree ? result.toString() : result;
}

describe('route guards', () => {
  const business = testSession();
  const admin = testSession({ role: 'PLATFORM_ADMIN' }, { company: null });
  const temporary = testSession({ mustChangePassword: true });

  beforeEach(() => localStorage.clear());

  it('keeps the business screens for the users of a company', () => {
    expect(run(authGuard, business)).toBe(true);
    expect(run(authGuard, admin)).toBe('/admin');
    expect(run(authGuard, null)).toBe('/login');
  });

  it('keeps the administration for the platform administrator', () => {
    expect(run(adminGuard, admin)).toBe(true);
    expect(run(adminGuard, business)).toBe('/home');
    expect(run(adminGuard, null)).toBe('/login');
  });

  it('forces the change of a temporary password', () => {
    expect(run(authGuard, temporary)).toBe('/change-password');
    expect(run(adminGuard, testSession({ role: 'PLATFORM_ADMIN', mustChangePassword: true }))).toBe(
      '/change-password',
    );
    expect(run(sessionGuard, temporary)).toBe(true);
    expect(run(sessionGuard, null)).toBe('/login');
  });

  it('sends signed-in users away from the login', () => {
    expect(run(guestGuard, null)).toBe(true);
    expect(run(guestGuard, business)).toBe('/home');
    expect(run(guestGuard, admin)).toBe('/admin');
  });

  it('opens the account screens only in their status', () => {
    expect(run(pendingGuard, null, 'PENDING')).toBe(true);
    expect(run(pendingGuard, null)).toBe('/login');
    expect(run(pendingGuard, null, 'REJECTED')).toBe('/account-blocked');
    expect(run(blockedGuard, null, 'SUSPENDED')).toBe(true);
    expect(run(blockedGuard, business)).toBe('/home');
  });

  it('accepts a session stored by version 1.0, which had no role', () => {
    const old = { token: 'jwt', user: { id: 'u1', name: 'Rosa', email: 'r@c.pe' } };
    expect(run(authGuard, old as unknown as Session)).toBe(true);
  });
});
