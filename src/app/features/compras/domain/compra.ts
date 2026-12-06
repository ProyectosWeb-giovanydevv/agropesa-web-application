import { AppError } from '../../../core/http/api-error';
import { Calidad, Envase } from '../../../shared/domain/catalogos';
import { RangoFechas, enRango } from '../../../shared/domain/fechas';
import { numeroSeguro, redondear2, sumar } from '../../../shared/domain/numeros';
import {
  Pesaje,
  normalizarPesajes,
  totalEnvases,
  validarNoNegativo,
  validarPesajes,
} from '../../../shared/domain/pesaje';

/** En la compra cada pesa indica su calidad: primera o fábrica (pasa). */
export interface PesajeCompra extends Pesaje {
  readonly calidad: Calidad;
}

/** Precio por kilo acordado ese día para cada calidad. */
export interface PreciosCompra {
  readonly primera: number;
  readonly fabrica: number;
}

/** Agregado raíz del contexto Compras. */
export interface Compra {
  readonly id: string;
  /** Correlativo legible (C-000123). */
  readonly codigo: string;
  readonly proveedorId: string;
  readonly proveedorNombre: string;
  readonly fechaHora: string;
  readonly precios: PreciosCompra;
  readonly pesajes: readonly PesajeCompra[];
  readonly observacion: string | null;
  readonly anulada: boolean;
  /** Id del lote de pasa (línea de fábrica) que se vende a la fábrica; null si no hubo pasa. */
  readonly lotePasaId: string | null;
  /** false cuando su pasa ya se vendió a una fábrica: no se puede corregir ni anular. */
  readonly editable: boolean;
}

export interface NuevaCompra {
  readonly proveedorId: string;
  readonly fechaHora: string;
  readonly precios: PreciosCompra;
  readonly pesajes: readonly PesajeCompra[];
  readonly observacion: string | null;
}

export interface FiltroCompras extends RangoFechas {
  readonly proveedorId: string | null;
  readonly envase: Envase | null;
  readonly calidad: Calidad | null;
  readonly incluirAnuladas: boolean;
}

export const FILTRO_COMPRAS_VACIO: FiltroCompras = {
  proveedorId: null,
  desde: null,
  hasta: null,
  envase: null,
  calidad: null,
  incluirAnuladas: false,
};

export interface DetalleCalidad {
  readonly kilos: number;
  readonly envases: number;
  readonly pesas: number;
  readonly importe: number;
}

export interface ResumenCompra {
  readonly primera: DetalleCalidad;
  readonly fabrica: DetalleCalidad;
  readonly kilos: number;
  readonly envases: number;
  readonly total: number;
  readonly envasesPorTipo: Readonly<Record<Envase, number>>;
}

function detalle(pesajes: readonly PesajeCompra[], precio: number): DetalleCalidad {
  const kilos = sumar(pesajes.map((p) => p.kilos));
  return {
    kilos,
    envases: totalEnvases(pesajes),
    pesas: pesajes.length,
    importe: redondear2(kilos * precio),
  };
}

/** Totales de una compra (kilos, envases e importe a pagar por calidad). */
export function resumirCompra(compra: Pick<Compra, 'pesajes' | 'precios'>): ResumenCompra {
  const primera = detalle(
    compra.pesajes.filter((p) => p.calidad === 'PRIMERA'),
    numeroSeguro(compra.precios.primera),
  );
  const fabrica = detalle(
    compra.pesajes.filter((p) => p.calidad === 'FABRICA'),
    numeroSeguro(compra.precios.fabrica),
  );
  const envasesPorTipo: Record<Envase, number> = { CAJA: 0, JABA: 0 };
  for (const p of compra.pesajes) envasesPorTipo[p.envase] += p.cantidadEnvases;
  return {
    primera,
    fabrica,
    kilos: sumar([primera.kilos, fabrica.kilos]),
    envases: primera.envases + fabrica.envases,
    total: sumar([primera.importe, fabrica.importe]),
    envasesPorTipo,
  };
}

/** Reglas de negocio de una compra nueva; devuelve la compra lista para guardar. */
export function prepararNuevaCompra(datos: NuevaCompra): NuevaCompra {
  if (!datos.proveedorId) throw new AppError('Selecciona el proveedor de la compra.');
  validarPesajes(datos.pesajes);
  validarNoNegativo(datos.precios.primera, 'El precio de primera');
  validarNoNegativo(datos.precios.fabrica, 'El precio de pasa');
  const pesajes = normalizarPesajes(datos.pesajes);
  if (pesajes.length === 0) throw new AppError('Registra al menos una pesa con kilos mayores a 0.');
  const usaPrimera = pesajes.some((p) => p.calidad === 'PRIMERA');
  const usaFabrica = pesajes.some((p) => p.calidad === 'FABRICA');
  if (usaPrimera && numeroSeguro(datos.precios.primera) <= 0) {
    throw new AppError('Ingresa el precio por kilo de primera.');
  }
  if (usaFabrica && numeroSeguro(datos.precios.fabrica) <= 0) {
    throw new AppError('Ingresa el precio por kilo de fábrica (pasa).');
  }
  return {
    ...datos,
    precios: {
      primera: usaPrimera ? redondear2(datos.precios.primera) : 0,
      fabrica: usaFabrica ? redondear2(datos.precios.fabrica) : 0,
    },
    pesajes,
    observacion: datos.observacion?.trim() || null,
  };
}

export function cumpleFiltroCompra(compra: Compra, f: FiltroCompras): boolean {
  if (!f.incluirAnuladas && compra.anulada) return false;
  if (f.proveedorId && compra.proveedorId !== f.proveedorId) return false;
  if (!enRango(compra.fechaHora, f)) return false;
  if (f.envase && !compra.pesajes.some((p) => p.envase === f.envase)) return false;
  if (f.calidad && !compra.pesajes.some((p) => p.calidad === f.calidad)) return false;
  return true;
}

export abstract class CompraRepository {
  abstract listar(filtro: FiltroCompras): Promise<Compra[]>;
  abstract obtener(id: string): Promise<Compra>;
  abstract registrar(compra: NuevaCompra): Promise<Compra>;
  abstract anular(id: string, motivo: string): Promise<Compra>;
}
