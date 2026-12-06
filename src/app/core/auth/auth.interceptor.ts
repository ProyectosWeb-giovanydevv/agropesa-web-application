import { endpointUrl } from '../config/api';
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthStore } from './auth.store';

/** Adds the JWT to backend calls and signs out when it expires (401). */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthStore);
  const token = auth.token();
  const isApi = req.url.startsWith(environment.apiUrl);
  const isAuth = req.url.startsWith(endpointUrl('auth'));
  const request =
    token && isApi && !isAuth
      ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : req;

  return next(request).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401 && isApi && !isAuth) {
        auth.logout();
      }
      return throwError(() => error);
    }),
  );
};
