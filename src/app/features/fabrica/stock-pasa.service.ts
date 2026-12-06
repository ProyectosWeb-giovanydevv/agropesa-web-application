import { Injectable, inject } from '@angular/core';
import { sumar } from '../../shared/domain/numeros';
import { FILTRO_VENTAS_VACIO, Venta, VentaRepository } from '../ventas/domain/venta';

/** Línea de pasa de una compra que todavía no se vendió a ninguna fábrica. */
export interface LotePasa {
  /** Id del lote que se envía al vender a la fábrica (lineaCompraId en el backend). */
  readonly loteId: string;
  readonly compraId: string;
  readonly codigo: string;
  readonly proveedorNombre: string;
  readonly fechaHora: string;
  readonly kilos: number;
}

export interface StockPasa {
  readonly lotes: readonly LotePasa[];
  readonly kilos: number;
  readonly primerRecojo: string | null;
  readonly diasDesdePrimerRecojo: number | null;
}

export function diasEntre(desdeIso: string, hasta: Date = new Date()): number {
  return Math.max(0, Math.floor((hasta.getTime() - Date.parse(desdeIso)) / 86_400_000));
}

export function resumirLotes(lotes: readonly LotePasa[], ahora: Date = new Date()): StockPasa {
  const ordenados = [...lotes].sort((a, b) => a.fechaHora.localeCompare(b.fechaHora));
  const primer = ordenados[0]?.fechaHora ?? null;
  return {
    lotes: ordenados,
    kilos: sumar(ordenados.map((l) => l.kilos)),
    primerRecojo: primer,
    diasDesdePrimerRecojo: primer ? diasEntre(primer, ahora) : null,
  };
}

/** Puerto: pasa guardada y aún no vendida (GET /fabrica/pendiente en el backend). */
export abstract class PasaPendienteRepository {
  abstract pendiente(): Promise<StockPasa>;
}

/**
 * Servicio de aplicación del contexto Fábrica: stock de pasa pendiente
 * y ventas a fábrica (para la merma).
 */
@Injectable({ providedIn: 'root' })
export class StockPasaService {
  private readonly repo = inject(PasaPendienteRepository);
  private readonly ventas = inject(VentaRepository);

  obtener(): Promise<StockPasa> {
    return this.repo.pendiente();
  }

  ventasAFabrica(): Promise<Venta[]> {
    return this.ventas.listar({ ...FILTRO_VENTAS_VACIO, calidad: 'FABRICA' });
  }
}
