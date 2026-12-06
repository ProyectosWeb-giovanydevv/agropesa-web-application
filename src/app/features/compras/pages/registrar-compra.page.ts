import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { EmpresaStore } from '../../../core/empresa/empresa.store';
import { ToastService } from '../../../core/ui/toast.service';
import { Opcion, Envase, ENVASES } from '../../../shared/domain/catalogos';
import { hoyISO } from '../../../shared/domain/fechas';
import { numeroSeguro } from '../../../shared/domain/numeros';
import { FechaHoraPipe } from '../../../shared/pipes/fecha-hora.pipe';
import { KgPipe } from '../../../shared/pipes/kg.pipe';
import { SolesPipe } from '../../../shared/pipes/soles.pipe';
import { Icono } from '../../../shared/ui/icono';
import { PesajesEditor, crearPesajes, leerPesajes } from '../../../shared/ui/pesajes-editor';
import { ExportadorReportes } from '../../reportes/application/exportador-reportes';
import {
  Compra,
  CompraRepository,
  PesajeCompra,
  prepararNuevaCompra,
  resumirCompra,
} from '../domain/compra';
import { PrecioRepository, preciosVigentes } from '../domain/precio';
import { Proveedor, ProveedorRepository } from '../domain/proveedor';

const ENVASES_PRIMERA: readonly Opcion<Envase>[] = ENVASES.filter(
  (e) => e.valor === 'CAJA' || e.valor === 'JABA',
);

@Component({
  selector: 'app-registrar-compra-page',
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
  templateUrl: './registrar-compra.page.html',
  styleUrl: './registrar-compra.page.scss',
})
export class RegistrarCompraPage implements OnInit {
  private readonly proveedoresRepo = inject(ProveedorRepository);
  private readonly comprasRepo = inject(CompraRepository);
  private readonly preciosRepo = inject(PrecioRepository);
  private readonly empresa = inject(EmpresaStore);
  private readonly exportador = inject(ExportadorReportes);
  private readonly toast = inject(ToastService);

  protected readonly envasesPrimera = ENVASES_PRIMERA;
  protected readonly proveedores = signal<Proveedor[]>([]);
  protected readonly cargando = signal(true);
  protected readonly guardando = signal(false);
  protected readonly fechaHora = signal(new Date().toISOString());
  protected readonly registrada = signal<Compra | null>(null);

  protected readonly form = this.crearFormulario();

  private readonly valor = toSignal(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
    {
      initialValue: this.form.getRawValue(),
    },
  );

  /** Precio por kilo de cada bloque (cada calidad tiene el suyo). */
  protected readonly precios = computed(() => {
    const v = this.valor();
    return { primera: numeroSeguro(v.precioPrimera), fabrica: numeroSeguro(v.precioFabrica) };
  });

  protected readonly resumen = computed(() =>
    resumirCompra({ precios: this.precios(), pesajes: this.pesajesActuales() }),
  );

  async ngOnInit(): Promise<void> {
    try {
      const [proveedores, precios] = await Promise.all([
        this.proveedoresRepo.listar(),
        this.preciosRepo.listar(),
      ]);
      this.proveedores.set(proveedores.filter((p) => p.activo));
      const vigentes = preciosVigentes(precios, hoyISO());
      this.form.patchValue({
        precioPrimera: vigentes.primera || null,
        precioFabrica: vigentes.fabrica || null,
      });
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.cargando.set(false);
    }
  }

  protected async guardar(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.info('Revisa los campos marcados.');
      return;
    }
    const v = this.form.getRawValue();
    this.guardando.set(true);
    try {
      const datos = prepararNuevaCompra({
        proveedorId: v.proveedorId,
        fechaHora: this.fechaHora(),
        precios: { primera: numeroSeguro(v.precioPrimera), fabrica: numeroSeguro(v.precioFabrica) },
        pesajes: this.pesajesActuales(),
        observacion: v.observacion,
      });
      const compra = await this.comprasRepo.registrar(datos);
      this.registrada.set(compra);
      this.toast.exito(`Compra ${compra.codigo} guardada.`);
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.guardando.set(false);
    }
  }

  protected nuevaCompra(): void {
    const precios = {
      precioPrimera: this.form.controls.precioPrimera.value,
      precioFabrica: this.form.controls.precioFabrica.value,
    };
    this.form.setControl('primera', crearPesajes('CAJA'));
    this.form.setControl('fabrica', crearPesajes('JABA'));
    this.form.reset({ proveedorId: '', observacion: '', ...precios });
    this.fechaHora.set(new Date().toISOString());
    this.registrada.set(null);
  }

  protected async exportar(formato: 'pdf' | 'excel'): Promise<void> {
    const compra = this.registrada();
    if (!compra) return;
    try {
      await this.exportador.comprobanteCompra(compra, await this.empresa.cargar(), formato);
    } catch (e) {
      this.toast.error(e);
    }
  }

  private pesajesActuales(): PesajeCompra[] {
    const primera = leerPesajes(this.form.controls.primera).map((p): PesajeCompra => ({
      ...p,
      calidad: 'PRIMERA',
    }));
    const fabrica = leerPesajes(this.form.controls.fabrica).map((p): PesajeCompra => ({
      ...p,
      calidad: 'FABRICA',
    }));
    return [...primera, ...fabrica];
  }

  private crearFormulario() {
    return new FormGroup({
      proveedorId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
      precioPrimera: new FormControl<number | null>(null, [Validators.min(0)]),
      precioFabrica: new FormControl<number | null>(null, [Validators.min(0)]),
      observacion: new FormControl('', {
        nonNullable: true,
        validators: [Validators.maxLength(300)],
      }),
      primera: crearPesajes('CAJA'),
      fabrica: crearPesajes('JABA'),
    });
  }
}
