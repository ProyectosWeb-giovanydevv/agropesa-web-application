import { pedirMotivo } from '../../../shared/ui/motivo';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { EmpresaStore } from '../../../core/empresa/empresa.store';
import { ToastService } from '../../../core/ui/toast.service';
import { CALIDADES, Calidad, ENVASES, Envase } from '../../../shared/domain/catalogos';
import { haceDiasISO, hoyISO } from '../../../shared/domain/fechas';
import { sumar } from '../../../shared/domain/numeros';
import { EnvasePipe } from '../../../shared/pipes/etiquetas.pipe';
import { FechaHoraPipe } from '../../../shared/pipes/fecha-hora.pipe';
import { KgPipe } from '../../../shared/pipes/kg.pipe';
import { SolesPipe } from '../../../shared/pipes/soles.pipe';
import { Icono } from '../../../shared/ui/icono';
import { ExportadorReportes, Formato } from '../../reportes/application/exportador-reportes';
import {
  Compra,
  CompraRepository,
  FILTRO_COMPRAS_VACIO,
  FiltroCompras,
  ResumenCompra,
  resumirCompra,
} from '../domain/compra';
import { Proveedor, ProveedorRepository } from '../domain/proveedor';

interface FilaCompra {
  readonly compra: Compra;
  readonly resumen: ResumenCompra;
}

@Component({
  selector: 'app-compras-lista-page',
  imports: [FormsModule, RouterLink, SolesPipe, KgPipe, FechaHoraPipe, EnvasePipe, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './compras-lista.page.html',
})
export class ComprasListaPage implements OnInit {
  private readonly repo = inject(CompraRepository);
  private readonly proveedoresRepo = inject(ProveedorRepository);
  private readonly exportador = inject(ExportadorReportes);
  private readonly empresa = inject(EmpresaStore);
  private readonly toast = inject(ToastService);
  private readonly dialogo = viewChild<ElementRef<HTMLDialogElement>>('dialogo');

  protected readonly calidades = CALIDADES;
  protected readonly envases = ENVASES;
  protected readonly proveedores = signal<Proveedor[]>([]);
  protected readonly cargando = signal(false);
  protected readonly filas = signal<FilaCompra[]>([]);
  protected readonly seleccionada = signal<FilaCompra | null>(null);

  protected proveedorId = '';
  protected desde = haceDiasISO(30);
  protected hasta = hoyISO();
  protected envase: Envase | '' = '';
  protected calidad: Calidad | '' = '';
  protected incluirAnuladas = false;

  protected readonly totales = computed(() => {
    const f = this.filas().filter((x) => !x.compra.anulada);
    return {
      kgPrimera: sumar(f.map((x) => x.resumen.primera.kilos)),
      kgFabrica: sumar(f.map((x) => x.resumen.fabrica.kilos)),
      kilos: sumar(f.map((x) => x.resumen.kilos)),
      total: sumar(f.map((x) => x.resumen.total)),
    };
  });

  async ngOnInit(): Promise<void> {
    try {
      this.proveedores.set(await this.proveedoresRepo.listar());
    } catch (e) {
      this.toast.error(e);
    }
    await this.buscar();
  }

  protected filtro(): FiltroCompras {
    return {
      ...FILTRO_COMPRAS_VACIO,
      proveedorId: this.proveedorId || null,
      desde: this.desde || null,
      hasta: this.hasta || null,
      envase: this.envase || null,
      calidad: this.calidad || null,
      incluirAnuladas: this.incluirAnuladas,
    };
  }

  protected async buscar(): Promise<void> {
    this.cargando.set(true);
    try {
      const compras = await this.repo.listar(this.filtro());
      this.filas.set(compras.map((compra) => ({ compra, resumen: resumirCompra(compra) })));
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.cargando.set(false);
    }
  }

  protected async limpiar(): Promise<void> {
    this.proveedorId = '';
    this.desde = '';
    this.hasta = '';
    this.envase = '';
    this.calidad = '';
    this.incluirAnuladas = false;
    await this.buscar();
  }

  protected ver(fila: FilaCompra): void {
    this.seleccionada.set(fila);
    this.dialogo()?.nativeElement.showModal();
  }

  protected cerrar(): void {
    this.dialogo()?.nativeElement.close();
  }

  protected pesajesDe(compra: Compra, calidad: Calidad) {
    return compra.pesajes.filter((p) => p.calidad === calidad);
  }

  protected async liquidacion(compra: Compra, formato: Formato): Promise<void> {
    try {
      await this.exportador.comprobanteCompra(compra, await this.empresa.cargar(), formato);
    } catch (e) {
      this.toast.error(e);
    }
  }

  protected async exportarLista(formato: Formato): Promise<void> {
    try {
      const nombreProv = this.proveedores().find((p) => p.id === this.proveedorId)?.nombre;
      const texto = [
        this.desde || this.hasta
          ? `Del ${this.desde || '…'} al ${this.hasta || '…'}`
          : 'Todas las fechas',
        nombreProv ? `Proveedor: ${nombreProv}` : null,
        this.envase ? `Envase: ${this.envase}` : null,
      ]
        .filter((x): x is string => !!x)
        .join(' · ');
      const compras = this.filas()
        .map((f) => f.compra)
        .filter((c) => !c.anulada);
      await this.exportador.reporteCompras(
        compras,
        await this.empresa.cargar(),
        texto,
        true,
        formato,
      );
    } catch (e) {
      this.toast.error(e);
    }
  }

  protected async anular(compra: Compra): Promise<void> {
    const motivo = pedirMotivo(`la compra ${compra.codigo}`);
    if (!motivo) return;
    try {
      await this.repo.anular(compra.id, motivo);
      this.toast.exito(`Compra ${compra.codigo} anulada.`);
      this.cerrar();
      await this.buscar();
    } catch (e) {
      this.toast.error(e);
    }
  }
}
