import { pedirMotivo } from '../../../shared/ui/motivo';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { EmpresaStore } from '../../../core/empresa/empresa.store';
import { ToastService } from '../../../core/ui/toast.service';
import { ENVASES, Envase } from '../../../shared/domain/catalogos';
import { haceDiasISO, hoyISO } from '../../../shared/domain/fechas';
import { sumar } from '../../../shared/domain/numeros';
import { CalidadPipe, EnvasePipe } from '../../../shared/pipes/etiquetas.pipe';
import { FechaHoraPipe } from '../../../shared/pipes/fecha-hora.pipe';
import { KgPipe } from '../../../shared/pipes/kg.pipe';
import { SolesPipe } from '../../../shared/pipes/soles.pipe';
import { Icono } from '../../../shared/ui/icono';
import { StockPasaService } from '../../fabrica/stock-pasa.service';
import { ExportadorReportes, Formato } from '../../reportes/application/exportador-reportes';
import { Comprador, CompradorRepository } from '../domain/comprador';
import {
  FILTRO_VENTAS_VACIO,
  Venta,
  VentaRepository,
  diasAlmacenado,
  mermaKg,
  mermaPorcentaje,
} from '../domain/venta';

@Component({
  selector: 'app-ventas-lista-page',
  imports: [
    FormsModule,
    RouterLink,
    SolesPipe,
    KgPipe,
    FechaHoraPipe,
    CalidadPipe,
    EnvasePipe,
    Icono,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ventas-lista.page.html',
})
export class VentasListaPage implements OnInit {
  private readonly repo = inject(VentaRepository);
  private readonly compradoresRepo = inject(CompradorRepository);
  private readonly stock = inject(StockPasaService);
  private readonly exportador = inject(ExportadorReportes);
  private readonly empresa = inject(EmpresaStore);
  private readonly toast = inject(ToastService);

  readonly modo = input<'normal' | 'fabrica'>('normal');
  protected readonly esFabrica = computed(() => this.modo() === 'fabrica');

  protected readonly envases = ENVASES;
  protected readonly compradores = signal<Comprador[]>([]);
  protected readonly ventas = signal<Venta[]>([]);
  protected readonly cargando = signal(false);

  protected compradorId = '';
  protected desde = haceDiasISO(30);
  protected hasta = hoyISO();
  protected envase: Envase | '' = '';
  protected incluirAnuladas = false;

  protected readonly mermaKg = mermaKg;
  protected readonly mermaPct = mermaPorcentaje;
  protected readonly dias = diasAlmacenado;

  protected readonly totales = computed(() => {
    const v = this.ventas().filter((x) => !x.anulada);
    return {
      kilos: sumar(v.map((x) => x.kilos)),
      total: sumar(v.map((x) => x.total)),
      comprado: sumar(v.map((x) => x.origen?.kilosComprados ?? 0)),
      merma: sumar(v.map(mermaKg)),
    };
  });

  async ngOnInit(): Promise<void> {
    try {
      const tipo = this.esFabrica() ? 'FABRICA' : 'COMERCIANTE';
      this.compradores.set((await this.compradoresRepo.listar()).filter((c) => c.tipo === tipo));
    } catch (e) {
      this.toast.error(e);
    }
    await this.buscar();
  }

  protected async buscar(): Promise<void> {
    this.cargando.set(true);
    try {
      this.ventas.set(
        await this.repo.listar({
          ...FILTRO_VENTAS_VACIO,
          compradorId: this.compradorId || null,
          desde: this.desde || null,
          hasta: this.hasta || null,
          envase: this.envase || null,
          calidad: this.esFabrica() ? 'FABRICA' : null,
          tipoComprador: this.esFabrica() ? 'FABRICA' : 'COMERCIANTE',
          incluirAnuladas: this.incluirAnuladas,
        }),
      );
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.cargando.set(false);
    }
  }

  protected async limpiar(): Promise<void> {
    this.compradorId = '';
    this.desde = '';
    this.hasta = '';
    this.envase = '';
    this.incluirAnuladas = false;
    await this.buscar();
  }

  protected async exportar(formato: Formato): Promise<void> {
    try {
      const nombre = this.compradores().find((c) => c.id === this.compradorId)?.nombre;
      const texto = [
        this.desde || this.hasta
          ? `Del ${this.desde || '…'} al ${this.hasta || '…'}`
          : 'Todas las fechas',
        nombre ?? null,
      ]
        .filter((x): x is string => !!x)
        .join(' · ');
      const ventas = this.ventas().filter((v) => !v.anulada);
      const empresa = await this.empresa.cargar();
      if (this.esFabrica()) {
        const stock = await this.stock.obtener();
        await this.exportador.reporteMerma(ventas, empresa, texto, stock.kilos, formato);
      } else {
        await this.exportador.reporteVentas(ventas, empresa, texto, formato);
      }
    } catch (e) {
      this.toast.error(e);
    }
  }

  protected async anular(v: Venta): Promise<void> {
    const motivo = pedirMotivo(
      `la venta ${v.codigo}${v.origen ? ' (la pasa vuelve al stock)' : ''}`,
    );
    if (!motivo) return;
    try {
      await this.repo.anular(v, motivo);
      this.toast.exito(`Venta ${v.codigo} anulada.`);
      await this.buscar();
    } catch (e) {
      this.toast.error(e);
    }
  }
}
