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
}
