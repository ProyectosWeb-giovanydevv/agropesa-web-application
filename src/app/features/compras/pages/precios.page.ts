import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ToastService } from '../../../core/ui/toast.service';
import { CALIDADES, Calidad } from '../../../shared/domain/catalogos';
import { hoyISO } from '../../../shared/domain/fechas';
import { numeroSeguro } from '../../../shared/domain/numeros';
import { CalidadPipe } from '../../../shared/pipes/etiquetas.pipe';
import { SolesPipe } from '../../../shared/pipes/soles.pipe';
import { GraficoPrecios, SeriePrecio } from '../../../shared/ui/grafico-precios';
import { Icono } from '../../../shared/ui/icono';
import {
  PrecioReferencial,
  PrecioRepository,
  precioVigente,
  prepararNuevoPrecio,
} from '../domain/precio';

/** Colores validados (contraste y daltonismo) para las dos series. */
const COLOR_SERIE: Record<Calidad, string> = { PRIMERA: '#7d45a8', FABRICA: '#d9731a' };

@Component({
  selector: 'app-precios-page',
  imports: [ReactiveFormsModule, SolesPipe, CalidadPipe, GraficoPrecios, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './precios.page.html',
  styles: `
    .vigentes {
      display: grid;
      gap: 12px;
      grid-template-columns: repeat(auto-fit, minmax(min(200px, 100%), 1fr));
    }
    .vigente {
      padding: 16px;
      border-radius: var(--radio);
    }
    .vigente--PRIMERA {
      background: var(--amarillo-100);
    }
    .vigente--FABRICA {
      background: var(--naranja-100);
    }
    .vigente__valor {
      font-size: 28px;
      font-weight: 800;
      color: var(--morado-800);
    }
    .tendencia {
      font-size: 13px;
      font-weight: 700;
    }
    .sube {
      color: var(--verde-700);
    }
    .baja {
      color: var(--rojo-600);
    }
  `,
})
export class PreciosPage implements OnInit {
  private readonly repo = inject(PrecioRepository);
  private readonly toast = inject(ToastService);

  protected readonly calidades = CALIDADES;
  protected readonly historial = signal<PrecioReferencial[]>([]);
  protected readonly editando = signal<PrecioReferencial | null>(null);
  protected readonly guardando = signal(false);

  protected readonly form = new FormGroup({
    calidad: new FormControl<Calidad>('PRIMERA', { nonNullable: true }),
    precioKg: new FormControl<number | null>(null, [Validators.required, Validators.min(0.01)]),
    vigenteDesde: new FormControl(hoyISO(), {
      nonNullable: true,
      validators: [Validators.required],
    }),
    nota: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(120)] }),
  });

  protected readonly vigentes = computed(() =>
    CALIDADES.map((c) => {
      const actual = precioVigente(this.historial(), c.valor, hoyISO());
      const anterior = actual
        ? precioVigente(
            this.historial().filter((p) => p.id !== actual.id),
            c.valor,
            actual.vigenteDesde,
          )
        : null;
      const cambio = actual && anterior ? actual.precioKg - anterior.precioKg : 0;
      const pct =
        actual && anterior && anterior.precioKg > 0
          ? Math.round((cambio / anterior.precioKg) * 1000) / 10
          : 0;
      return { calidad: c.valor, etiqueta: c.etiqueta, actual, cambio, pct };
    }),
  );

  protected readonly series = computed<SeriePrecio[]>(() =>
    CALIDADES.map((c) => ({
      nombre: c.valor === 'PRIMERA' ? 'Primera' : 'Pasa',
      color: COLOR_SERIE[c.valor],
      puntos: this.historial()
        .filter((p) => p.calidad === c.valor)
        .map((p) => ({ fecha: p.vigenteDesde, valor: p.precioKg }))
        .sort((a, b) => a.fecha.localeCompare(b.fecha)),
    })),
  );

  async ngOnInit(): Promise<void> {
    await this.cargar();
  }

  protected editar(p: PrecioReferencial): void {
    this.editando.set(p);
    this.form.setValue({
      calidad: p.calidad,
      precioKg: p.precioKg,
      vigenteDesde: p.vigenteDesde,
      nota: p.nota ?? '',
    });
  }

  protected cancelar(): void {
    this.editando.set(null);
    this.form.reset({
      calidad: this.form.controls.calidad.value,
      precioKg: null,
      vigenteDesde: hoyISO(),
      nota: '',
    });
  }

  protected async guardar(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.guardando.set(true);
    try {
      const datos = prepararNuevoPrecio({
        calidad: v.calidad,
        precioKg: numeroSeguro(v.precioKg),
        vigenteDesde: v.vigenteDesde,
        nota: v.nota,
      });
      const actual = this.editando();
      if (actual) await this.repo.actualizar(actual.id, datos);
      else await this.repo.registrar(datos);
      this.toast.exito(actual ? 'Precio actualizado.' : 'Precio registrado.');
      this.cancelar();
      await this.cargar();
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.guardando.set(false);
    }
  }

  private async cargar(): Promise<void> {
    try {
      this.historial.set(await this.repo.listar());
    } catch (e) {
      this.toast.error(e);
    }
  }
}
