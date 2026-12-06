import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStore } from './auth.store';

/** Route guard that only lets signed-in users through; otherwise redirects to the login screen. */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthStore);
  return auth.authenticated() ? true : inject(Router).createUrlTree(['/login']);
};

/** Route guard for login and sign-up: signed-in users are sent to the home screen. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthStore);
  return auth.authenticated() ? inject(Router).createUrlTree(['/home']) : true;
};
