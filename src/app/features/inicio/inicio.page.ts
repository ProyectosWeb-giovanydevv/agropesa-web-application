import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthStore } from '../../core/auth/auth.store';
import { ToastService } from '../../core/ui/toast.service';
import { CALIDADES, Calidad } from '../../shared/domain/catalogos';
import { aFechaISO, haceDiasISO, hoyISO, inicioDeMesISO } from '../../shared/domain/fechas';
import { redondear2, sumar } from '../../shared/domain/numeros';
import { FechaHoraPipe } from '../../shared/pipes/fecha-hora.pipe';
import { KgPipe } from '../../shared/pipes/kg.pipe';
import { SolesPipe } from '../../shared/pipes/soles.pipe';
import { Icono, NombreIcono } from '../../shared/ui/icono';
import {
  Compra,
  CompraRepository,
  FILTRO_COMPRAS_VACIO,
  resumirCompra,
} from '../compras/domain/compra';
import { PrecioReferencial, PrecioRepository, precioVigente } from '../compras/domain/precio';
import { StockPasa, StockPasaService } from '../fabrica/stock-pasa.service';
import { FILTRO_VENTAS_VACIO, Venta, VentaRepository } from '../ventas/domain/venta';

const COLOR: Record<'compras' | 'ventas', string> = { compras: '#7d45a8', ventas: '#d9731a' };

interface TarjetaPrecio {
  readonly calidad: Calidad;
  readonly etiqueta: string;
  readonly actual: number | null;
  readonly variacion: number | null;
  readonly sparkline: string;
}

interface Acceso {
  readonly ruta: string;
  readonly texto: string;
  readonly icono: NombreIcono;
  readonly tono: 'morado' | 'amarillo' | 'naranja' | 'verde';
}

@Component({
  selector: 'app-inicio-page',
  imports: [RouterLink, SolesPipe, KgPipe, FechaHoraPipe, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './inicio.page.html',
  styleUrl: './inicio.page.scss',
})
export class InicioPage implements OnInit {
  private readonly compras = inject(CompraRepository);
  private readonly ventas = inject(VentaRepository);
  private readonly precios = inject(PrecioRepository);
  private readonly stockService = inject(StockPasaService);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthStore);

  protected readonly color = COLOR;
  protected readonly cargando = signal(true);
  private readonly comprasMes = signal<Compra[]>([]);
  private readonly ventasMes = signal<Venta[]>([]);
  private readonly comprasSemana = signal<Compra[]>([]);
  private readonly ventasSemana = signal<Venta[]>([]);
  private readonly historialPrecios = signal<PrecioReferencial[]>([]);
  protected readonly stock = signal<StockPasa | null>(null);
  protected readonly ultimaCompra = signal<Compra | null>(null);
  protected readonly ultimaVenta = signal<Venta | null>(null);
  protected readonly diaHover = signal<number | null>(null);

  protected readonly hoy = ((t: string) => t.charAt(0).toUpperCase() + t.slice(1))(
    new Date().toLocaleDateString('es-PE', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }),
  );

  protected readonly accesos: readonly Acceso[] = [
    { ruta: '/compras/nueva', texto: 'Registrar compra', icono: 'balanza', tono: 'morado' },
    { ruta: '/ventas/nueva', texto: 'Registrar venta', icono: 'venta', tono: 'amarillo' },
    { ruta: '/fabrica/nueva', texto: 'Venta a fábrica', icono: 'fabrica', tono: 'naranja' },
    { ruta: '/reportes', texto: 'Sacar reporte', icono: 'reporte', tono: 'verde' },
  ];

  protected readonly tarjetasPrecio = computed<TarjetaPrecio[]>(() =>
    CALIDADES.map((c) => {
      const lista = this.historialPrecios()
        .filter((p) => p.calidad === c.valor && p.vigenteDesde <= hoyISO())
        .sort((a, b) => a.vigenteDesde.localeCompare(b.vigenteDesde));
      const actual = precioVigente(lista, c.valor, hoyISO());
      const anterior = lista.length >= 2 ? lista[lista.length - 2] : undefined;
      const variacion =
        actual && anterior && anterior.precioKg > 0
          ? redondear2(((actual.precioKg - anterior.precioKg) / anterior.precioKg) * 100)
          : null;
      return {
        calidad: c.valor,
        etiqueta: c.valor === 'PRIMERA' ? 'Primera' : 'Pasa',
        actual: actual?.precioKg ?? null,
        variacion,
        sparkline: this.sparkline(lista.slice(-8).map((p) => p.precioKg)),
      };
    }),
  );

  protected readonly kpis = computed(() => {
    const compras = this.comprasMes().map(resumirCompra);
    const ventas = this.ventasMes();
    const gastado = sumar(compras.map((r) => r.total));
    const cobrado = sumar(ventas.map((v) => v.total));
    return {
      kgComprados: sumar(compras.map((r) => r.kilos)),
      gastado,
      kgVendidos: sumar(ventas.map((v) => v.kilos)),
      cobrado,
      diferencia: redondear2(cobrado - gastado),
      nCompras: compras.length,
      nVentas: ventas.length,
    };
  });

  /** Soles comprados vs. vendidos en los últimos 7 días (barras agrupadas). */
  protected readonly semana = computed(() => {
    const dias = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      return d;
    });
    const filas = dias.map((d) => {
      const iso = aFechaISO(d);
      const compras = sumar(
        this.comprasSemana()
          .filter((c) => aFechaISO(new Date(c.fechaHora)) === iso)
          .map((c) => resumirCompra(c).total),
      );
      const ventas = sumar(
        this.ventasSemana()
          .filter((v) => aFechaISO(new Date(v.fechaHora)) === iso)
          .map((v) => v.total),
      );
      return {
        etiqueta: d.toLocaleDateString('es-PE', { weekday: 'short', day: 'numeric' }),
        compras,
        ventas,
      };
    });
    const max = Math.max(1, ...filas.flatMap((f) => [f.compras, f.ventas]));
    return filas.map((f) => ({
      ...f,
      altoCompras: (f.compras / max) * 100,
      altoVentas: (f.ventas / max) * 100,
    }));
  });

  protected readonly semanaVacia = computed(() =>
    this.semana().every((d) => d.compras === 0 && d.ventas === 0),
  );

  async ngOnInit(): Promise<void> {
    try {
      const [
        comprasMes,
        ventasMes,
        comprasSemana,
        ventasSemana,
        precios,
        stock,
        recientesC,
        recientesV,
      ] = await Promise.all([
        this.compras.listar({ ...FILTRO_COMPRAS_VACIO, desde: inicioDeMesISO(), hasta: hoyISO() }),
        this.ventas.listar({ ...FILTRO_VENTAS_VACIO, desde: inicioDeMesISO(), hasta: hoyISO() }),
        this.compras.listar({ ...FILTRO_COMPRAS_VACIO, desde: haceDiasISO(6), hasta: hoyISO() }),
        this.ventas.listar({ ...FILTRO_VENTAS_VACIO, desde: haceDiasISO(6), hasta: hoyISO() }),
        this.precios.listar(),
        this.stockService.obtener(),
        this.compras.listar(FILTRO_COMPRAS_VACIO),
        this.ventas.listar(FILTRO_VENTAS_VACIO),
      ]);
      this.comprasMes.set(comprasMes);
      this.ventasMes.set(ventasMes);
      this.comprasSemana.set(comprasSemana);
      this.ventasSemana.set(ventasSemana);
      this.historialPrecios.set(precios);
      this.stock.set(stock);
      this.ultimaCompra.set(recientesC[0] ?? null);
      this.ultimaVenta.set(recientesV[0] ?? null);
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.cargando.set(false);
    }
  }

  protected resumen(c: Compra) {
    return resumirCompra(c);
  }

  protected abs(n: number): number {
    return Math.abs(n);
  }

  private sparkline(valores: readonly number[]): string {
    if (valores.length < 2) return '';
    const min = Math.min(...valores);
    const max = Math.max(...valores);
    const rango = max - min || 1;
    return valores
      .map(
        (v, i) =>
          `${i === 0 ? 'M' : 'L'}${((i / (valores.length - 1)) * 100).toFixed(1)},${(28 - ((v - min) / rango) * 24).toFixed(1)}`,
      )
      .join(' ');
  }
}
