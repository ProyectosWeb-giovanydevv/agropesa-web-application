import { HttpErrorResponse } from '@angular/common/http';

/** Error de dominio/aplicación con un mensaje apto para mostrar al usuario. */
export class AppError extends Error {
  constructor(
    message: string,
    readonly codigo = 'ERROR',
  ) {
    super(message);
    this.name = 'AppError';
  }
}

/** ProblemDetail (RFC 9457) del backend, con `codigo` y `campos` propios. */
interface CuerpoErrorBackend {
  readonly message?: unknown;
  readonly mensaje?: unknown;
  readonly detail?: unknown;
  readonly code?: unknown;
  readonly codigo?: unknown;
  readonly campos?: unknown;
}

/** Traduce cualquier error (HTTP, de red o de dominio) a un AppError legible. */
export function aAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof HttpErrorResponse) {
    const cuerpo = (
      typeof error.error === 'object' && error.error !== null ? error.error : {}
    ) as CuerpoErrorBackend;
    const msg = [cuerpo.detail, cuerpo.mensaje, cuerpo.message].find(
      (m): m is string => typeof m === 'string' && m.length > 0,
    );
    const codigo =
      typeof cuerpo.codigo === 'string'
        ? cuerpo.codigo
        : typeof cuerpo.code === 'string'
          ? cuerpo.code
          : `HTTP_${error.status}`;
    if (msg) return new AppError(msg, codigo);
    switch (error.status) {
      case 0:
        return new AppError(
          'No se pudo conectar con el servidor. Revisa tu conexión.',
          'SIN_CONEXION',
        );
      case 400:
        return new AppError('Hay datos inválidos en el formulario.', codigo);
      case 401:
        return new AppError('Tu sesión expiró. Vuelve a iniciar sesión.', codigo);
      case 403:
        return new AppError('No tienes permiso para esta acción.', codigo);
      case 404:
        return new AppError('No se encontró el recurso solicitado.', codigo);
      case 409:
        return new AppError('El registro ya existe o está en conflicto.', codigo);
      default:
        return new AppError('Ocurrió un error en el servidor. Intenta de nuevo.', codigo);
    }
  }
  if (error instanceof Error) return new AppError(error.message);
  return new AppError('Ocurrió un error inesperado.');
}
