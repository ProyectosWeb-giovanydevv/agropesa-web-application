import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EmpresaStore } from '../../../core/empresa/empresa.store';
import { ToastService } from '../../../core/ui/toast.service';
import { ENVASES, Envase } from '../../../shared/domain/catalogos';
import { aFechaISO, haceDiasISO, hoyISO, inicioDeMesISO } from '../../../shared/domain/fechas';
import { Icono, NombreIcono } from '../../../shared/ui/icono';
import { FILTRO_COMPRAS_VACIO, CompraRepository } from '../../compras/domain/compra';
import { Proveedor, ProveedorRepository } from '../../compras/domain/proveedor';
import { StockPasaService } from '../../fabrica/stock-pasa.service';
import { Comprador, CompradorRepository } from '../../ventas/domain/comprador';
import { FILTRO_VENTAS_VACIO, VentaRepository } from '../../ventas/domain/venta';
import { ExportadorReportes, Formato } from '../application/exportador-reportes';

type TipoReporte = 'compras-detalle' | 'compras-resumen' | 'ventas' | 'fabrica';
type Periodo = 'hoy' | 'semana' | 'mes' | '30' | 'personalizado';

interface OpcionReporte {
  readonly valor: TipoReporte;
  readonly titulo: string;
  readonly descripcion: string;
  readonly icono: NombreIcono;
}

const TIPOS: readonly OpcionReporte[] = [
  {
    valor: 'compras-detalle',
    titulo: 'Compras con pesajes',
    descripcion: 'Cada compra y todas sus pesas. Ideal para hacer cuentas con un agricultor.',
    icono: 'balanza',
  },
  {
    valor: 'compras-resumen',
    titulo: 'Resumen de compras',
    descripcion: 'Una fila por compra con kilos de primera, pasa y total pagado.',
    icono: 'lista',
  },
  {
    valor: 'ventas',
    titulo: 'Ventas',
    descripcion: 'Ventas a comerciantes y mercados con el total cobrado.',
    icono: 'venta',
  },
  {
    valor: 'fabrica',
    titulo: 'Fábrica y merma',
    descripcion: 'Pasa comprada vs. vendida, merma y días almacenada.',
    icono: 'fabrica',
  },
];

function inicioSemanaISO(): string {
  const d = new Date();
  const dia = (d.getDay() + 6) % 7; // lunes = 0
  d.setDate(d.getDate() - dia);
  return aFechaISO(d);
}

@Component({
  selector: 'app-reportes-page',
  imports: [FormsModule, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reportes.page.html',
  styleUrl: './reportes.page.scss',
})
export class ReportesPage implements OnInit {
  private readonly compras = inject(CompraRepository);
  private readonly ventas = inject(VentaRepository);
  private readonly proveedoresRepo = inject(ProveedorRepository);
  private readonly compradoresRepo = inject(CompradorRepository);
  private readonly stock = inject(StockPasaService);
  private readonly empresa = inject(EmpresaStore);
  private readonly exportador = inject(ExportadorReportes);
  private readonly toast = inject(ToastService);

  protected readonly tipos = TIPOS;
  protected readonly envases = ENVASES;
  protected readonly tipo = signal<TipoReporte>('compras-detalle');
  protected readonly periodo = signal<Periodo>('semana');
  protected readonly proveedores = signal<Proveedor[]>([]);
  protected readonly compradores = signal<Comprador[]>([]);
  protected readonly generando = signal<Formato | null>(null);

  protected desdeManual = haceDiasISO(7);
  protected hastaManual = hoyISO();
  protected contactoId = '';
  protected envase: Envase | '' = '';

  protected readonly esCompras = computed(() => this.tipo().startsWith('compras'));
  protected readonly contactos = computed(() => {
    if (this.esCompras()) return this.proveedores();
    const tipo = this.tipo() === 'fabrica' ? 'FABRICA' : 'COMERCIANTE';
    return this.compradores().filter((c) => c.tipo === tipo);
  });

  async ngOnInit(): Promise<void> {
    try {
      const [p, c] = await Promise.all([
        this.proveedoresRepo.listar(),
        this.compradoresRepo.listar(),
      ]);
      this.proveedores.set(p);
      this.compradores.set(c);
    } catch (e) {
      this.toast.error(e);
    }
  }

  protected elegirTipo(t: TipoReporte): void {
    this.tipo.set(t);
    this.contactoId = '';
  }

  private rango(): { desde: string | null; hasta: string | null } {
    switch (this.periodo()) {
      case 'hoy':
        return { desde: hoyISO(), hasta: hoyISO() };
      case 'semana':
        return { desde: inicioSemanaISO(), hasta: hoyISO() };
      case 'mes':
        return { desde: inicioDeMesISO(), hasta: hoyISO() };
      case '30':
        return { desde: haceDiasISO(30), hasta: hoyISO() };
      case 'personalizado':
        return { desde: this.desdeManual || null, hasta: this.hastaManual || null };
    }
  }

  protected async generar(formato: Formato): Promise<void> {
    const { desde, hasta } = this.rango();
    const contacto = this.contactos().find((c) => c.id === this.contactoId)?.nombre ?? null;
    const texto = [
      desde || hasta ? `Del ${desde ?? '…'} al ${hasta ?? '…'}` : 'Todas las fechas',
      contacto,
      this.envase ? (ENVASES.find((e) => e.valor === this.envase)?.etiqueta ?? null) : null,
    ]
      .filter((x): x is string => !!x)
      .join(' · ');

    this.generando.set(formato);
    try {
      const empresa = await this.empresa.cargar();
      if (this.esCompras()) {
        const compras = await this.compras.listar({
          ...FILTRO_COMPRAS_VACIO,
          desde,
          hasta,
          proveedorId: this.contactoId || null,
          envase: this.envase || null,
        });
        const ordenadas = [...compras].sort((a, b) => a.fechaHora.localeCompare(b.fechaHora));
        await this.exportador.reporteCompras(
          ordenadas,
          empresa,
          texto,
          this.tipo() === 'compras-detalle',
          formato,
        );
      } else {
        const esFabrica = this.tipo() === 'fabrica';
        const ventas = await this.ventas.listar({
          ...FILTRO_VENTAS_VACIO,
          desde,
          hasta,
          compradorId: this.contactoId || null,
          envase: this.envase || null,
          tipoComprador: esFabrica ? 'FABRICA' : 'COMERCIANTE',
        });
        const ordenadas = [...ventas].sort((a, b) => a.fechaHora.localeCompare(b.fechaHora));
        if (esFabrica) {
          const stock = await this.stock.obtener();
          await this.exportador.reporteMerma(ordenadas, empresa, texto, stock.kilos, formato);
        } else {
          await this.exportador.reporteVentas(ordenadas, empresa, texto, formato);
        }
      }
      this.toast.exito('Reporte generado.');
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.generando.set(null);
    }
  }
}
