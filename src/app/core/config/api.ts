import { environment } from '../../../environments/environment';
import { ApiEndpoints } from './entorno';

/** URL completa de un contexto del backend: `apiUrl` + su path del environment. */
export function urlApi(contexto: keyof ApiEndpoints): string {
  return `${environment.apiUrl}${environment.endpoints[contexto]}`;
}
