import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { ToastService } from '../../../core/ui/toast.service';
import { Calidad, ENVASES, Envase } from '../../../shared/domain/catalogos';
import { numeroSeguro, redondear2, sumar } from '../../../shared/domain/numeros';
import { totalEnvases, totalKilos } from '../../../shared/domain/pesaje';
import { FechaHoraPipe } from '../../../shared/pipes/fecha-hora.pipe';
import { KgPipe } from '../../../shared/pipes/kg.pipe';
import { SolesPipe } from '../../../shared/pipes/soles.pipe';
import { Icono } from '../../../shared/ui/icono';
import { PesajesEditor, crearPesajes, leerPesajes } from '../../../shared/ui/pesajes-editor';
import { LotePasa, StockPasaService, diasEntre } from '../../fabrica/stock-pasa.service';
import { Comprador, CompradorRepository } from '../domain/comprador';
import { Venta, VentaRepository, calcularTotalVenta, prepararNuevaVenta } from '../domain/venta';

@Component({
  selector: 'app-registrar-venta-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    PesajesEditor,
    SolesPipe,
    KgPipe,
    FechaHoraPipe,
    Icono,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './registrar-venta.page.html',
  styleUrl: './registrar-venta.page.scss',
})
export class RegistrarVentaPage implements OnInit {
  private readonly compradoresRepo = inject(CompradorRepository);
  private readonly ventasRepo = inject(VentaRepository);
  private readonly stockService = inject(StockPasaService);
  private readonly toast = inject(ToastService);

  /** 'fabrica' viene de `data` de la ruta: venta de pasa a una fábrica. */
  readonly modo = input<'normal' | 'fabrica'>('normal');
  protected readonly esFabrica = computed(() => this.modo() === 'fabrica');
  protected readonly calidad = computed<Calidad>(() => (this.esFabrica() ? 'FABRICA' : 'PRIMERA'));

  protected readonly envases = ENVASES;
  protected readonly compradores = signal<Comprador[]>([]);
  protected readonly lotes = signal<LotePasa[]>([]);
  protected readonly seleccion = signal<ReadonlySet<string>>(new Set());
  protected readonly cargando = signal(true);
  protected readonly guardando = signal(false);
  protected readonly fechaHora = signal(new Date().toISOString());
  protected readonly registrada = signal<Venta | null>(null);

  protected readonly form = new FormGroup({
    compradorId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    precioKg: new FormControl<number | null>(null, [Validators.required, Validators.min(0.01)]),
    envase: new FormControl<Envase | ''>('', { nonNullable: true }),
    cantidadEnvases: new FormControl<number | null>(null, [Validators.min(0)]),
    kilos: new FormControl<number | null>(null, [Validators.min(0)]),
    conPesas: new FormControl(false, { nonNullable: true }),
    observacion: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(300)],
    }),
    pesajes: crearPesajes('JABA'),
  });

  protected readonly valor = toSignal(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
    {
      initialValue: this.form.getRawValue(),
    },
  );

  protected readonly kilosVenta = computed(() => {
    const v = this.valor();
    return v.conPesas
      ? totalKilos(leerPesajes(this.form.controls.pesajes))
      : redondear2(numeroSeguro(v.kilos));
  });
  protected readonly total = computed(() =>
    calcularTotalVenta(this.kilosVenta(), numeroSeguro(this.valor().precioKg)),
  );

  protected readonly lotesElegidos = computed(() =>
    this.lotes().filter((l) => this.seleccion().has(l.loteId)),
  );
  protected readonly kilosAlmacenados = computed(() =>
    sumar(this.lotesElegidos().map((l) => l.kilos)),
  );
  protected readonly primerRecojo = computed(() => this.lotesElegidos()[0]?.fechaHora ?? null);
  protected readonly diasAlmacen = computed(() => {
    const p = this.primerRecojo();
    return p ? diasEntre(p, new Date(this.fechaHora())) : null;
  });
  protected readonly merma = computed(() =>
    redondear2(this.kilosAlmacenados() - this.kilosVenta()),
  );
  protected readonly mermaPct = computed(() =>
    this.kilosAlmacenados() > 0
      ? redondear2((Math.max(0, this.merma()) / this.kilosAlmacenados()) * 100)
      : 0,
  );

  async ngOnInit(): Promise<void> {
    try {
      const tipo = this.esFabrica() ? 'FABRICA' : 'COMERCIANTE';
      this.compradores.set(
        (await this.compradoresRepo.listar()).filter((c) => c.activo && c.tipo === tipo),
      );
      if (this.esFabrica()) await this.cargarStock();
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.cargando.set(false);
    }
  }

  protected alternarLote(id: string): void {
    this.seleccion.update((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  protected seleccionarTodos(todos: boolean): void {
    this.seleccion.set(new Set(todos ? this.lotes().map((l) => l.loteId) : []));
  }

  protected async guardar(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.info('Revisa los campos marcados.');
      return;
    }
    const v = this.form.getRawValue();
    const pesajes = v.conPesas ? leerPesajes(this.form.controls.pesajes) : [];
    this.guardando.set(true);
    try {
      const datos = prepararNuevaVenta({
        compradorId: v.compradorId,
        fechaHora: this.fechaHora(),
        calidad: this.calidad(),
        envase: v.envase || null,
        cantidadEnvases: v.conPesas ? totalEnvases(pesajes) : numeroSeguro(v.cantidadEnvases),
        kilos: this.kilosVenta(),
        precioKg: numeroSeguro(v.precioKg),
        pesajes,
        observacion: v.observacion,
        origen: this.esFabrica()
          ? {
              loteIds: this.lotesElegidos().map((l) => l.loteId),
              kilosComprados: this.kilosAlmacenados(),
              primerRecojo: this.primerRecojo(),
            }
          : null,
      });
      const venta = await this.ventasRepo.registrar(datos);
      this.registrada.set(venta);
      this.toast.exito(`Venta ${venta.codigo} guardada.`);
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.guardando.set(false);
    }
  }

  protected async nuevaVenta(): Promise<void> {
    this.form.setControl('pesajes', crearPesajes('JABA'));
    this.form.reset({
      compradorId: '',
      precioKg: null,
      envase: '',
      cantidadEnvases: null,
      kilos: null,
      conPesas: false,
      observacion: '',
    });
    this.fechaHora.set(new Date().toISOString());
    this.registrada.set(null);
    if (this.esFabrica()) await this.cargarStock();
  }

  private async cargarStock(): Promise<void> {
    const stock = await this.stockService.obtener();
    this.lotes.set([...stock.lotes]);
    this.seleccion.set(new Set(stock.lotes.map((l) => l.loteId)));
  }
}
