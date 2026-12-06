import { Envase, esEnvase } from '../domain/catalogos';

/* DTOs compartidos por varios contextos (compras, ventas, fábrica). */

/** Pesa tal como la envía el backend (`TipoEnvase` = CAJA | JABA). */
export interface PesajeDto {
  readonly numero?: number;
  readonly kilos: number;
  readonly cantidadEnvases: number;
  readonly tipoEnvase: string;
}

export interface SocioResumenDto {
  readonly id: string;
  readonly nombre: string;
  readonly documento: string | null;
}

export function envaseDesdeDto(valor: string | null | undefined): Envase {
  return esEnvase(valor ?? '') ? (valor as Envase) : 'JABA';
}
