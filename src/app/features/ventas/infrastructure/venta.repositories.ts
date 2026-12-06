import { urlApi } from '../../../core/config/api';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AppError } from '../../../core/http/api-error';
import { LocalDb, demora, nuevoId } from '../../../core/storage/local-db';
import { CatalogoRepository } from '../../../core/catalogo/catalogo';
import { obtenerTodo } from '../../../core/http/paginacion';
import { numeroSeguro, sumar } from '../../../shared/domain/numeros';
import { Pesaje, totalEnvases } from '../../../shared/domain/pesaje';
import {
  PesajeDto,
  SocioResumenDto,
  envaseDesdeDto,
} from '../../../shared/infrastructure/api-dtos';
import { CompradorRepository } from '../domain/comprador';
import {
  FiltroVentas,
  NuevaVenta,
  Venta,
  VentaRepository,
  calcularTotalVenta,
  cumpleFiltroVenta,
} from '../domain/venta';

/* ---------- DTOs + traductores (capa anticorrupción) ---------- */

interface LoteVentaDto {
  readonly lineaCompraId: string;
  readonly compraId: string;
  readonly numeroCompra: number;
  readonly fechaCompra: string;
  readonly kilos: number;
}

export interface VentaDto {
  readonly id: string;
  readonly numero: number;
  readonly fechaHora: string;
  readonly destino: 'COMPRADOR' | 'FABRICA';
  readonly comprador: SocioResumenDto;
  readonly calidadId: string;
  readonly precioPorKg: number;
  readonly kilos: number;
  readonly montoTotal: number;
  readonly pesajes: readonly PesajeDto[];
  readonly lotes: readonly LoteVentaDto[];
  readonly kilosLotes?: number | null;
  readonly observacion: string | null;
  readonly estado: 'REGISTRADA' | 'ANULADA';
}

export function ventaDesdeDto(dto: VentaDto): Venta {
  const aFabrica = dto.destino === 'FABRICA';
  const pesajes = dto.pesajes.map((p, i): Pesaje => ({
    numero: p.numero ?? i + 1,
    envase: envaseDesdeDto(p.tipoEnvase),
    cantidadEnvases: numeroSeguro(p.cantidadEnvases),
    kilos: numeroSeguro(p.kilos),
  }));
  const recojos = dto.lotes.map((l) => l.fechaCompra).sort();
  return {
    id: dto.id,
    codigo: `${aFabrica ? 'VF' : 'V'}-${String(dto.numero).padStart(6, '0')}`,
    compradorId: dto.comprador.id,
    compradorNombre: dto.comprador.nombre,
    compradorTipo: aFabrica ? 'FABRICA' : 'COMERCIANTE',
    fechaHora: dto.fechaHora,
    // En /ventas no se puede vender una calidad de fábrica, y en /fabrica/ventas solo esa.
    calidad: aFabrica ? 'FABRICA' : 'PRIMERA',
    envase: null,
    cantidadEnvases: totalEnvases(pesajes),
    kilos: numeroSeguro(dto.kilos),
    precioKg: numeroSeguro(dto.precioPorKg),
    total: numeroSeguro(dto.montoTotal),
    pesajes,
    observacion: dto.observacion,
    anulada: dto.estado === 'ANULADA',
    origen:
      dto.lotes.length > 0
        ? {
            loteIds: dto.lotes.map((l) => l.lineaCompraId),
            kilosComprados: numeroSeguro(dto.kilosLotes ?? sumar(dto.lotes.map((l) => l.kilos))),
            primerRecojo: recojos[0] ?? null,
          }
        : null,
  };
}

/** Cuerpo de POST /ventas o /fabrica/ventas. Fecha, hora y total los pone el servidor. */
export function nuevaVentaADto(v: NuevaVenta, calidadId: string): unknown {
  const base = {
    compradorId: v.compradorId,
    calidadId,
    precioPorKg: v.precioKg,
    observacion: v.observacion,
  };
  if (v.origen) return { ...base, kilos: v.kilos, lotes: v.origen.loteIds };
  if (v.pesajes.length > 0) {
    return {
      ...base,
      pesajes: v.pesajes.map((p) => ({
        kilos: p.kilos,
        cantidadEnvases: p.cantidadEnvases,
        tipoEnvase: p.envase,
      })),
    };
  }
  return { ...base, kilos: v.kilos };
}

@Injectable()
export class VentaHttpRepository extends VentaRepository {
  private readonly http = inject(HttpClient);
  private readonly catalogo = inject(CatalogoRepository);
  private readonly urlVentas = urlApi('ventas');
  private readonly urlFabrica = urlApi('ventasFabrica');

  async listar(filtro: FiltroVentas): Promise<Venta[]> {
    let params = new HttpParams();
    if (filtro.compradorId) params = params.set('compradorId', filtro.compradorId);
    if (filtro.desde) params = params.set('desde', filtro.desde);
    if (filtro.hasta) params = params.set('hasta', filtro.hasta);
    if (filtro.incluirAnuladas) params = params.set('incluirAnuladas', 'true');
    const soloFabrica = filtro.tipoComprador === 'FABRICA' || filtro.calidad === 'FABRICA';
    const soloMercado = filtro.tipoComprador === 'COMERCIANTE' || filtro.calidad === 'PRIMERA';
    const urls = [
      ...(soloFabrica ? [] : [this.urlVentas]),
      ...(soloMercado ? [] : [this.urlFabrica]),
    ];
    const listas = await Promise.all(urls.map((u) => obtenerTodo<VentaDto>(this.http, u, params)));
    return listas
      .flat()
      .map(ventaDesdeDto)
      .filter((v) => cumpleFiltroVenta(v, filtro))
      .sort((a, b) => b.fechaHora.localeCompare(a.fechaHora));
  }

  async registrar(venta: NuevaVenta): Promise<Venta> {
    const url = venta.origen ? this.urlFabrica : this.urlVentas;
    const calidadId = await this.catalogo.idDe(venta.origen ? 'FABRICA' : venta.calidad);
    return ventaDesdeDto(
      await firstValueFrom(this.http.post<VentaDto>(url, nuevaVentaADto(venta, calidadId))),
    );
  }

  async anular(venta: Venta, motivo: string): Promise<Venta> {
    const url = venta.compradorTipo === 'FABRICA' ? this.urlFabrica : this.urlVentas;
    return ventaDesdeDto(
      await firstValueFrom(this.http.patch<VentaDto>(`${url}/${venta.id}/anular`, { motivo })),
    );
  }
}

const CLAVE = 'demo.ventas';

@Injectable()
export class VentaMockRepository extends VentaRepository {
  private readonly db = inject(LocalDb);
  private readonly compradores = inject(CompradorRepository);

  listar(filtro: FiltroVentas): Promise<Venta[]> {
    return demora(
      this.todas()
        .filter((v) => cumpleFiltroVenta(v, filtro))
        .sort((a, b) => b.fechaHora.localeCompare(a.fechaHora)),
    );
  }

  async registrar(datos: NuevaVenta): Promise<Venta> {
    const comprador = (await this.compradores.listar()).find((c) => c.id === datos.compradorId);
    if (!comprador) throw new AppError('El comprador no existe.', 'NO_ENCONTRADO');
    if (!comprador.activo)
      throw new AppError('El comprador está dado de baja.', 'COMPRADOR_INACTIVO');
    const lista = this.todas();
    const venta: Venta = {
      ...datos,
      id: nuevoId(),
      codigo: `V-${String(lista.length + 1).padStart(6, '0')}`,
      compradorNombre: comprador.nombre,
      compradorTipo: comprador.tipo,
      total: calcularTotalVenta(datos.kilos, datos.precioKg),
      anulada: false,
    };
    this.db.escribir(CLAVE, [...lista, venta]);
    return demora(venta);
  }

  async anular(venta: Venta): Promise<Venta> {
    const id = venta.id;
    const lista = this.todas();
    const v = lista.find((x) => x.id === id);
    if (!v) throw new AppError('La venta no existe.', 'NO_ENCONTRADO');
    const anulada: Venta = { ...v, anulada: true };
    this.db.escribir(
      CLAVE,
      lista.map((x) => (x.id === id ? anulada : x)),
    );
    return demora(anulada);
  }

  private todas(): Venta[] {
    return this.db.leer<Venta[]>(CLAVE, []);
  }
}
