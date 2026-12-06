import { environment } from '../../../environments/environment';
import { ApiEndpoints } from './app-environment';

/** Full URL of a backend context: `apiUrl` + its path from the environment. */
export function endpointUrl(context: keyof ApiEndpoints): string {
  return `${environment.apiUrl}${environment.endpoints[context]}`;
}
