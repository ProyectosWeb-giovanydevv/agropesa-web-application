import { AppError } from '../../../core/http/api-error';
import { Calidad, Envase } from '../../../shared/domain/catalogos';
import { RangoFechas, enRango } from '../../../shared/domain/fechas';
import { numeroSeguro, redondear2 } from '../../../shared/domain/numeros';
import {
  Pesaje,
  normalizarPesajes,
  totalEnvases,
  totalKilos,
  validarNoNegativo,
  validarPesajes,
} from '../../../shared/domain/pesaje';
import { TipoComprador } from './comprador';

/** Agregado raíz del contexto Ventas. */
export interface Venta {
  readonly id: string;
  readonly codigo: string;
  readonly compradorId: string;
  readonly compradorNombre: string;
  readonly compradorTipo: TipoComprador;
  readonly fechaHora: string;
  readonly calidad: Calidad;
  readonly envase: Envase | null;
  readonly cantidadEnvases: number;
  readonly kilos: number;
  readonly precioKg: number;
  readonly total: number;
  /** Opcional: solo si se marcó "registrar pesas por separado". */
  readonly pesajes: readonly Pesaje[];
  readonly observacion: string | null;
  readonly anulada: boolean;
  /** Solo ventas a fábrica: compras de pasa que se despachan en esta venta. */
  readonly origen: OrigenVenta | null;
}

/** Trazabilidad: de qué compras salió la pasa vendida y cuántos kilos se compraron. */
export interface OrigenVenta {
  readonly loteIds: readonly string[];
  readonly kilosComprados: number;
  /** Fecha-hora de la compra más antigua incluida (primer recojo). */
  readonly primerRecojo: string | null;
}

/** Días transcurridos entre el primer recojo y la venta. */
export function diasAlmacenado(venta: Pick<Venta, 'origen' | 'fechaHora'>): number | null {
  if (!venta.origen?.primerRecojo) return null;
  const ms = Date.parse(venta.fechaHora) - Date.parse(venta.origen.primerRecojo);
  return Math.max(0, Math.floor(ms / 86_400_000));
}

/** Merma = kilos comprados − kilos que la fábrica recibió (nunca negativa). */
export function mermaKg(venta: Pick<Venta, 'origen' | 'kilos'>): number {
  if (!venta.origen) return 0;
  return Math.max(0, redondear2(venta.origen.kilosComprados - venta.kilos));
}

export function mermaPorcentaje(venta: Pick<Venta, 'origen' | 'kilos'>): number {
  if (!venta.origen || venta.origen.kilosComprados <= 0) return 0;
  return redondear2((mermaKg(venta) / venta.origen.kilosComprados) * 100);
}

export interface NuevaVenta {
  readonly compradorId: string;
  readonly fechaHora: string;
  readonly calidad: Calidad;
  readonly envase: Envase | null;
  readonly cantidadEnvases: number;
  readonly kilos: number;
  readonly precioKg: number;
  readonly pesajes: readonly Pesaje[];
  readonly observacion: string | null;
  readonly origen: OrigenVenta | null;
}

export function calcularTotalVenta(kilos: number, precioKg: number): number {
  return redondear2(numeroSeguro(kilos) * numeroSeguro(precioKg));
}

/** Reglas de negocio: si hay pesas, el kilaje y los envases salen de su suma. */
export function prepararNuevaVenta(datos: NuevaVenta): NuevaVenta {
  if (!datos.compradorId) throw new AppError('Selecciona el comprador.');
  validarPesajes(datos.pesajes);
  validarNoNegativo(datos.kilos, 'El total de kilos');
  validarNoNegativo(datos.cantidadEnvases, 'La cantidad de envases');
  validarNoNegativo(datos.precioKg, 'El precio');
  const pesajes = normalizarPesajes(datos.pesajes);
  const kilos = pesajes.length > 0 ? totalKilos(pesajes) : redondear2(numeroSeguro(datos.kilos));
  const cantidadEnvases =
    pesajes.length > 0 ? totalEnvases(pesajes) : Math.trunc(numeroSeguro(datos.cantidadEnvases));
  if (kilos <= 0) throw new AppError('El total de kilos debe ser mayor a 0.');
  if (numeroSeguro(datos.precioKg) <= 0)
    throw new AppError('Ingresa el precio por kilo de la venta.');
  if (datos.origen && datos.origen.loteIds.length === 0) {
    throw new AppError('Selecciona al menos una compra de pasa para esta venta a fábrica.');
  }
  return {
    ...datos,
    pesajes,
    kilos,
    cantidadEnvases,
    precioKg: redondear2(datos.precioKg),
    observacion: datos.observacion?.trim() || null,
  };
}

export interface FiltroVentas extends RangoFechas {
  readonly compradorId: string | null;
  readonly calidad: Calidad | null;
  readonly envase: Envase | null;
  readonly tipoComprador: TipoComprador | null;
  readonly incluirAnuladas: boolean;
}

export const FILTRO_VENTAS_VACIO: FiltroVentas = {
  compradorId: null,
  desde: null,
  hasta: null,
  calidad: null,
  envase: null,
  tipoComprador: null,
  incluirAnuladas: false,
};

export function cumpleFiltroVenta(v: Venta, f: FiltroVentas): boolean {
  if (!f.incluirAnuladas && v.anulada) return false;
  if (f.compradorId && v.compradorId !== f.compradorId) return false;
  if (f.calidad && v.calidad !== f.calidad) return false;
  if (f.envase && v.envase !== f.envase && !v.pesajes.some((p) => p.envase === f.envase))
    return false;
  if (f.tipoComprador && v.compradorTipo !== f.tipoComprador) return false;
  return enRango(v.fechaHora, f);
}

export abstract class VentaRepository {
  abstract listar(filtro: FiltroVentas): Promise<Venta[]>;
  abstract registrar(venta: NuevaVenta): Promise<Venta>;
  abstract anular(venta: Venta, motivo: string): Promise<Venta>;
}
