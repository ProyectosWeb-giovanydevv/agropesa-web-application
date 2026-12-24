import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStore } from './auth.store';

/** Lets the user through when `allowed`; otherwise redirects to the first screen of the account. */
function allowOrLand(allowed: (auth: AuthStore) => boolean): CanActivateFn {
  return () => {
    const auth = inject(AuthStore);
    return allowed(auth) || inject(Router).createUrlTree([auth.landingUrl()]);
  };
}

/** Business screens: signed-in users of a company, once a temporary password has been changed. */
export const authGuard: CanActivateFn = allowOrLand(
  (auth) => auth.authenticated() && !auth.mustChangePassword() && !auth.platformAdmin(),
);

/** Administration area: only the platform administrator. */
export const adminGuard: CanActivateFn = allowOrLand(
  (auth) => auth.authenticated() && !auth.mustChangePassword() && auth.platformAdmin(),
);

/** Any signed-in user, even one who still has to change a temporary password. */
export const sessionGuard: CanActivateFn = allowOrLand((auth) => auth.authenticated());

/** Login and sign-up: signed-in users are sent to their first screen. */
export const guestGuard: CanActivateFn = allowOrLand((auth) => !auth.authenticated());

/** Account under review: only while the company waits for approval. */
export const pendingGuard: CanActivateFn = allowOrLand(
  (auth) => auth.notice()?.status === 'PENDING',
);

/** Blocked account: only while the company is suspended or rejected. */
export const blockedGuard: CanActivateFn = allowOrLand((auth) => {
  const status = auth.notice()?.status;
  return status === 'SUSPENDED' || status === 'REJECTED';
});
