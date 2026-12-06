import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStore } from './auth.store';

export const autenticadoGuard: CanActivateFn = () => {
  const auth = inject(AuthStore);
  return auth.autenticado() ? true : inject(Router).createUrlTree(['/login']);
};

export const invitadoGuard: CanActivateFn = () => {
  const auth = inject(AuthStore);
  return auth.autenticado() ? inject(Router).createUrlTree(['/inicio']) : true;
};
