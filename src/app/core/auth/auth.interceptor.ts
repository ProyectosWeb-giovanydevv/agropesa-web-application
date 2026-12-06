import { urlApi } from '../config/api';
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthStore } from './auth.store';

/** Añade el token JWT a las llamadas al backend y cierra sesión si expira (401). */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthStore);
  const token = auth.token();
  const esApi = req.url.startsWith(environment.apiUrl);
  const esAuth = req.url.startsWith(urlApi('auth'));
  const peticion =
    token && esApi && !esAuth
      ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : req;

  return next(peticion).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401 && esApi && !esAuth) {
        auth.cerrarSesion();
      }
      return throwError(() => error);
    }),
  );
};
