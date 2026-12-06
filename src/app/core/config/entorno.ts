/**
 * Forma de la configuración por entorno. Los valores viven en `src/environments/`:
 * `environment.development.ts` (desarrollo, perfil `dev` del backend) y
 * `environment.ts` (producción, perfil `prod` del backend).
 */
export interface Environment {
  readonly production: boolean;
  /** URL base del backend Spring Boot. */
  readonly apiUrl: string;
  /**
   * true: la app funciona sin backend guardando los datos en el navegador (modo demo).
   * false: usa el backend real en `apiUrl`.
   */
  readonly useMock: boolean;
  /** Client ID de Google Identity Services. Vacío = botón de Google en modo demo. */
  readonly googleClientId: string;
  /** Rutas de cada contexto del backend, relativas a `apiUrl`. */
  readonly endpoints: ApiEndpoints;
}

/** Un path por contexto del backend (ver el API.md del backend). */
export interface ApiEndpoints {
  /** Login, registro y Google. */
  readonly auth: string;
  /** Datos y logo de la empresa. */
  readonly empresa: string;
  /** Catálogo: productos y sus calidades. */
  readonly productos: string;
  /** Historial de precios de cada calidad (`/calidades/{id}/precios`). */
  readonly calidades: string;
  /** Corrección de un precio (`/precios/{id}`). */
  readonly precios: string;
  readonly proveedores: string;
  readonly compradores: string;
  readonly fabricas: string;
  readonly compras: string;
  /** Ventas a compradores (mercado). */
  readonly ventas: string;
  /** Ventas a fábrica (pasa). */
  readonly ventasFabrica: string;
  /** Pasa guardada y aún no vendida. */
  readonly pasaPendiente: string;
}
