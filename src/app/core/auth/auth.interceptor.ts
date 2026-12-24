import { endpointUrl } from '../config/api';
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthStore } from './auth.store';

/**
 * Adds the JWT to backend calls, signs out when it expires (401) and reacts to the 403 errors that
 * stop the whole account (company pending, suspended or rejected, inactive user, temporary password).
 * Sign-in and sign-up calls carry no token, and {@link AuthStore} handles their errors.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthStore);
  const token = auth.token();
  const authUrl = endpointUrl('auth');
  const isSignIn = req.url.startsWith(authUrl) && !req.url.startsWith(`${authUrl}/me`);
  const needsSession = req.url.startsWith(environment.apiUrl) && !isSignIn;
  const request =
    token && needsSession ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(request).pipe(
    catchError((error: unknown) => {
      // Late answers to a session that has already ended are ignored.
      if (error instanceof HttpErrorResponse && needsSession && token === auth.token()) {
        if (error.status === 401) auth.logout();
        else if (error.status === 403) auth.handleAccessError(error);
      }
      return throwError(() => error);
    }),
  );
};
