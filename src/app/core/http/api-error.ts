import { HttpErrorResponse } from '@angular/common/http';

/** Domain/application error with a message suitable for the user. */
export class AppError extends Error {
  constructor(
    message: string,
    readonly code = 'ERROR',
  ) {
    super(message);
    this.name = 'AppError';
  }
}

/** 403 codes that open a full screen or sign the user out, so they are not repeated in a toast. */
const ACCOUNT_ACCESS_CODES: ReadonlySet<string> = new Set([
  'COMPANY_PENDING',
  'COMPANY_SUSPENDED',
  'COMPANY_REJECTED',
  'USER_INACTIVE',
  'PASSWORD_CHANGE_REQUIRED',
]);

/** Whether the error stops the whole account and `AuthStore.handleAccessError` already explains it. */
export function isAccountAccessError(error: AppError): boolean {
  return ACCOUNT_ACCESS_CODES.has(error.code);
}

/** Backend ProblemDetail (RFC 9457) with its own error code and field errors. */
interface BackendErrorBody {
  readonly message?: unknown;
  readonly detail?: unknown;
  readonly code?: unknown;
  readonly fields?: unknown;
}

/** Maps any error (HTTP, network or domain) into a readable AppError. */
export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof HttpErrorResponse) {
    const body = (
      typeof error.error === 'object' && error.error !== null ? error.error : {}
    ) as BackendErrorBody;
    const msg = [body.detail, body.message].find(
      (m): m is string => typeof m === 'string' && m.length > 0,
    );
    const code = typeof body.code === 'string' ? body.code : `HTTP_${error.status}`;
    if (msg) return new AppError(msg, code);
    switch (error.status) {
      case 0:
        return new AppError(
          'No se pudo conectar con el servidor. Revisa tu conexión.',
          'NO_CONNECTION',
        );
      case 400:
        return new AppError('Hay datos inválidos en el formulario.', code);
      case 401:
        return new AppError('Tu sesión expiró. Vuelve a iniciar sesión.', code);
      case 403:
        return new AppError('No tienes permiso para esta acción.', code);
      case 404:
        return new AppError('No se encontró el recurso solicitado.', code);
      case 409:
        return new AppError('El registro ya existe o está en conflicto.', code);
      default:
        return new AppError('Ocurrió un error en el servidor. Intenta de nuevo.', code);
    }
  }
  if (error instanceof Error) return new AppError(error.message);
  return new AppError('Ocurrió un error inesperado.');
}
