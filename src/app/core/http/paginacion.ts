import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

/** Página tal como la devuelve el backend. */
export interface Pagina<T> {
  readonly contenido: readonly T[];
  readonly pagina: number;
  readonly tamanio: number;
  readonly totalElementos: number;
  readonly totalPaginas: number;
}

const TAMANIO = 200;
const MAX_PAGINAS = 50;

/** Recorre todas las páginas de un listado (hasta 10 000 registros). */
export async function obtenerTodo<T>(
  http: HttpClient,
  url: string,
  params: HttpParams,
): Promise<T[]> {
  const resultado: T[] = [];
  for (let pagina = 0; pagina < MAX_PAGINAS; pagina++) {
    const p = await firstValueFrom(
      http.get<Pagina<T>>(url, { params: params.set('pagina', pagina).set('tamanio', TAMANIO) }),
    );
    resultado.push(...p.contenido);
    if (pagina + 1 >= p.totalPaginas || p.contenido.length === 0) break;
  }
  return resultado;
}
