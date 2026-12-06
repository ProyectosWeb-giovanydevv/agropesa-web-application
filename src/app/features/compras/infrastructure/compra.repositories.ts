import { urlApi } from '../../../core/config/api';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AppError } from '../../../core/http/api-error';
import { LocalDb, demora, nuevoId } from '../../../core/storage/local-db';
import { CatalogoRepository, calidadDeCatalogo } from '../../../core/catalogo/catalogo';
import { obtenerTodo } from '../../../core/http/paginacion';
import { Calidad } from '../../../shared/domain/catalogos';
import {
  PesajeDto,
  SocioResumenDto,
  envaseDesdeDto,
} from '../../../shared/infrastructure/api-dtos';
import type { Venta } from '../../ventas/domain/venta';
import { numeroSeguro } from '../../../shared/domain/numeros';
import {
  Compra,
  CompraRepository,
  FiltroCompras,
  NuevaCompra,
  PesajeCompra,
  cumpleFiltroCompra,
} from '../domain/compra';
import { ProveedorRepository } from '../domain/proveedor';

/* ---------- DTOs del backend + traductores (capa anticorrupción) ---------- */

interface LineaCompraDto {
  readonly id: string;
  readonly calidadId: string;
  readonly calidad: string;
  readonly destinoFabrica: boolean;
  readonly precioPorKg: number | null;
  readonly kilos: number;
  readonly pesajes: readonly PesajeDto[];
}

export interface CompraDto {
  readonly id: string;
  readonly numero: number;
  readonly fechaHora: string;
  readonly proveedor: SocioResumenDto;
  readonly lineas: readonly LineaCompraDto[];
  readonly observacion: string | null;
  readonly estado: 'REGISTRADA' | 'ANULADA';
  readonly editable?: boolean;
}

export function codigoCompra(numero: number): string {
  return `C-${String(numero).padStart(6, '0')}`;
}

export function compraDesdeDto(dto: CompraDto): Compra {
  const primera = dto.lineas.find((l) => !l.destinoFabrica);
  const fabrica = dto.lineas.find((l) => l.destinoFabrica);
  // Las calidades extra que cree el usuario se agrupan según su destino (Primera o Fábrica).
  const pesajes = dto.lineas.flatMap((l) =>
    l.pesajes.map((p): Omit<PesajeCompra, 'numero'> => ({
      calidad: calidadDeCatalogo(l),
      envase: envaseDesdeDto(p.tipoEnvase),
      cantidadEnvases: numeroSeguro(p.cantidadEnvases),
      kilos: numeroSeguro(p.kilos),
    })),
  );
  return {
    id: dto.id,
    codigo: codigoCompra(dto.numero),
    proveedorId: dto.proveedor.id,
    proveedorNombre: dto.proveedor.nombre,
    fechaHora: dto.fechaHora,
    precios: {
      primera: numeroSeguro(primera?.precioPorKg),
      fabrica: numeroSeguro(fabrica?.precioPorKg),
    },
    pesajes: pesajes.map((p, i) => ({ ...p, numero: i + 1 })),
    observacion: dto.observacion,
    anulada: dto.estado === 'ANULADA',
    lotePasaId: fabrica && fabrica.kilos > 0 ? fabrica.id : null,
    editable: dto.editable ?? true,
  };
}

/** La fecha y la hora las pone el servidor; los totales también. */
export function nuevaCompraADto(c: NuevaCompra, ids: Readonly<Record<Calidad, string>>): unknown {
  const linea = (calidad: Calidad, precio: number) => ({
    calidadId: ids[calidad],
    precioPorKg: precio > 0 ? precio : null,
    pesajes: c.pesajes
      .filter((p) => p.calidad === calidad)
      .map((p) => ({ kilos: p.kilos, cantidadEnvases: p.cantidadEnvases, tipoEnvase: p.envase })),
  });
  return {
    proveedorId: c.proveedorId,
    observacion: c.observacion,
    lineas: [linea('PRIMERA', c.precios.primera), linea('FABRICA', c.precios.fabrica)].filter(
      (l) => l.pesajes.length > 0,
    ),
  };
}

/* ---------- Adaptador HTTP ---------- */

@Injectable()
export class CompraHttpRepository extends CompraRepository {
  private readonly http = inject(HttpClient);
  private readonly catalogo = inject(CatalogoRepository);
  private readonly url = urlApi('compras');

  async listar(filtro: FiltroCompras): Promise<Compra[]> {
    let params = new HttpParams();
    if (filtro.proveedorId) params = params.set('proveedorId', filtro.proveedorId);
    if (filtro.desde) params = params.set('desde', filtro.desde);
    if (filtro.hasta) params = params.set('hasta', filtro.hasta);
    if (filtro.envase) params = params.set('tipoEnvase', filtro.envase);
    if (filtro.calidad) params = params.set('calidadId', await this.catalogo.idDe(filtro.calidad));
    if (filtro.incluirAnuladas) params = params.set('incluirAnuladas', 'true');
    const dtos = await obtenerTodo<CompraDto>(this.http, this.url, params);
    // Doble chequeo en el cliente (p. ej. calidades extra agrupadas como Primera).
    return dtos.map(compraDesdeDto).filter((c) => cumpleFiltroCompra(c, filtro));
  }

  async obtener(id: string): Promise<Compra> {
    return compraDesdeDto(await firstValueFrom(this.http.get<CompraDto>(`${this.url}/${id}`)));
  }

  async registrar(compra: NuevaCompra): Promise<Compra> {
    const ids = {
      PRIMERA: await this.catalogo.idDe('PRIMERA'),
      FABRICA: await this.catalogo.idDe('FABRICA'),
    };
    return compraDesdeDto(
      await firstValueFrom(this.http.post<CompraDto>(this.url, nuevaCompraADto(compra, ids))),
    );
  }

  async anular(id: string, motivo: string): Promise<Compra> {
    return compraDesdeDto(
      await firstValueFrom(this.http.patch<CompraDto>(`${this.url}/${id}/anular`, { motivo })),
    );
  }
}

/* ---------- Adaptador demo ---------- */

const CLAVE = 'demo.compras';

@Injectable()
export class CompraMockRepository extends CompraRepository {
  private readonly db = inject(LocalDb);
  private readonly proveedores = inject(ProveedorRepository);

  async listar(filtro: FiltroCompras): Promise<Compra[]> {
    const lista = this.todas()
      .filter((c) => cumpleFiltroCompra(c, filtro))
      .sort((a, b) => b.fechaHora.localeCompare(a.fechaHora));
    return demora(lista);
  }

  async obtener(id: string): Promise<Compra> {
    const c = this.todas().find((x) => x.id === id);
    if (!c) throw new AppError('La compra no existe.', 'NO_ENCONTRADO');
    return demora(c);
  }

  async registrar(datos: NuevaCompra): Promise<Compra> {
    const proveedor = (await this.proveedores.listar()).find((p) => p.id === datos.proveedorId);
    if (!proveedor) throw new AppError('El proveedor no existe.', 'NO_ENCONTRADO');
    if (!proveedor.activo)
      throw new AppError('El proveedor está dado de baja.', 'PROVEEDOR_INACTIVO');
    const lista = this.todas();
    const compra: Compra = {
      ...datos,
      id: nuevoId(),
      codigo: `C-${String(lista.length + 1).padStart(6, '0')}`,
      proveedorNombre: proveedor.nombre,
      anulada: false,
      lotePasaId: null,
      editable: true,
    };
    this.db.escribir(CLAVE, [...lista, compra]);
    return demora(compra);
  }

  async anular(id: string): Promise<Compra> {
    const lista = this.todas();
    const c = lista.find((x) => x.id === id);
    if (!c) throw new AppError('La compra no existe.', 'NO_ENCONTRADO');
    if (!c.editable)
      throw new AppError('La pasa de esta compra ya se vendió a una fábrica.', 'LOTE_YA_VENDIDO');
    const anulada: Compra = { ...c, anulada: true };
    this.db.escribir(
      CLAVE,
      lista.map((x) => (x.id === id ? anulada : x)),
    );
    return demora(anulada);
  }

  /** En el modo demo el lote de pasa es la propia compra; se bloquea si ya se vendió. */
  private todas(): Compra[] {
    const vendidos = new Set(
      this.db
        .leer<Venta[]>('demo.ventas', [])
        .filter((v) => !v.anulada)
        .flatMap((v) => v.origen?.loteIds ?? []),
    );
    return this.db.leer<Compra[]>(CLAVE, []).map((c) => ({
      ...c,
      lotePasaId: c.pesajes.some((p) => p.calidad === 'FABRICA') ? c.id : null,
      editable: !vendidos.has(c.id),
    }));
  }
}
