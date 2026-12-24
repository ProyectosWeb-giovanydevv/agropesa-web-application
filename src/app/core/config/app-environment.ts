/**
 * Shape of the per-environment configuration. Values live in `src/environments/`:
 * `environment.development.ts` (development, backend `dev` profile) and
 * `environment.ts` (production, backend `prod` profile).
 */
export interface Environment {
  readonly production: boolean;
  /** Base URL of the Spring Boot backend. */
  readonly apiUrl: string;
  /**
   * true: the app runs without a backend and stores data in the browser (demo mode).
   * false: uses the real backend at `apiUrl`.
   */
  readonly useMock: boolean;
  /** Google Identity Services Client ID. Empty = Google button in demo mode. */
  readonly googleClientId: string;
  /** Path of each backend context, relative to `apiUrl`. */
  readonly endpoints: ApiEndpoints;
}

/** One path per backend context (see the backend API.md). */
export interface ApiEndpoints {
  /** Login, sign-up, Google and password. */
  readonly auth: string;
  /** Company data and logo. */
  readonly company: string;
  /** Administration of the platform. */
  readonly admin: string;
  /** Catalog: products and their grades. */
  readonly products: string;
  /** Price history of each grade. */
  readonly grades: string;
  /** Price correction. */
  readonly prices: string;
  readonly suppliers: string;
  readonly buyers: string;
  readonly factories: string;
  readonly purchases: string;
  /** Sales to buyers (market). */
  readonly sales: string;
  /** Sales to factories (factory grade). */
  readonly factorySales: string;
  /** Factory grade stored and not sold yet. */
  readonly factoryStock: string;
}
