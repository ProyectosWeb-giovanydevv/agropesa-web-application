import { urlApi } from '../../../core/config/api';
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { numeroSeguro } from '../../../shared/domain/numeros';
import { SocioResumenDto } from '../../../shared/infrastructure/api-dtos';
import { CompraRepository, FILTRO_COMPRAS_VACIO, resumirCompra } from '../../compras/domain/compra';
import { FILTRO_VENTAS_VACIO, VentaRepository } from '../../ventas/domain/venta';
import { LotePasa, PasaPendienteRepository, StockPasa, resumirLotes } from '../stock-pasa.service';

interface LotePendienteDto {
  readonly lineaCompraId: string;
  readonly compraId: string;
  readonly numeroCompra: number;
  readonly fechaCompra: string;
  readonly proveedor: SocioResumenDto;
  readonly kilos: number;
}

interface PasaPendienteDto {
  readonly lotes: readonly LotePendienteDto[];
  readonly kilosTotales: number;
  readonly primerRecojo: string | null;
  readonly diasDesdePrimerRecojo: number | null;
}

export function pasaPendienteDesdeDto(dto: PasaPendienteDto): StockPasa {
  const lotes = dto.lotes
    .map((l): LotePasa => ({
      loteId: l.lineaCompraId,
      compraId: l.compraId,
      codigo: `C-${String(l.numeroCompra).padStart(6, '0')}`,
      proveedorNombre: l.proveedor.nombre,
      fechaHora: l.fechaCompra,
      kilos: numeroSeguro(l.kilos),
    }))
    .sort((a, b) => a.fechaHora.localeCompare(b.fechaHora));
  return {
    lotes,
    kilos: numeroSeguro(dto.kilosTotales),
    primerRecojo: dto.primerRecojo,
    diasDesdePrimerRecojo: dto.diasDesdePrimerRecojo,
  };
}

@Injectable()
export class PasaPendienteHttpRepository extends PasaPendienteRepository {
  private readonly http = inject(HttpClient);

  async pendiente(): Promise<StockPasa> {
    return pasaPendienteDesdeDto(
      await firstValueFrom(this.http.get<PasaPendienteDto>(urlApi('pasaPendiente'))),
    );
  }
}

/** Modo demo: cruza compras con pasa y ventas a fábrica; el lote es la propia compra. */
@Injectable()
export class PasaPendienteMockRepository extends PasaPendienteRepository {
  private readonly compras = inject(CompraRepository);
  private readonly ventas = inject(VentaRepository);

  async pendiente(): Promise<StockPasa> {
    const [compras, ventasFabrica] = await Promise.all([
      this.compras.listar({ ...FILTRO_COMPRAS_VACIO, calidad: 'FABRICA' }),
      this.ventas.listar({ ...FILTRO_VENTAS_VACIO, calidad: 'FABRICA' }),
    ]);
    const usadas = new Set(ventasFabrica.flatMap((v) => v.origen?.loteIds ?? []));
    const lotes = compras
      .filter((c) => !c.anulada && !usadas.has(c.id))
      .map((c): LotePasa => ({
        loteId: c.id,
        compraId: c.id,
        codigo: c.codigo,
        proveedorNombre: c.proveedorNombre,
        fechaHora: c.fechaHora,
        kilos: resumirCompra(c).fabrica.kilos,
      }))
      .filter((l) => l.kilos > 0);
    return resumirLotes(lotes);
  }
}
