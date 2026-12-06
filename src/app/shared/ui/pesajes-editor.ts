import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Envase, ENVASES, Opcion } from '../domain/catalogos';
import { numeroSeguro } from '../domain/numeros';
import { PESAS_INICIALES, Pesaje, totalEnvases, totalKilos } from '../domain/pesaje';
import { KgPipe } from '../pipes/kg.pipe';
import { SolesPipe } from '../pipes/soles.pipe';
import { Icono } from './icono';

export type FilaPesaje = FormGroup<{
  envase: FormControl<Envase>;
  cantidadEnvases: FormControl<number | null>;
  kilos: FormControl<number | null>;
}>;

export function crearFilaPesaje(envase: Envase): FilaPesaje {
  return new FormGroup({
    envase: new FormControl<Envase>(envase, { nonNullable: true }),
    cantidadEnvases: new FormControl<number | null>(null, [
      Validators.min(0),
      Validators.max(10000),
    ]),
    kilos: new FormControl<number | null>(null, [Validators.min(0), Validators.max(100000)]),
  });
}

export function crearPesajes(envase: Envase, cantidad = PESAS_INICIALES): FormArray<FilaPesaje> {
  return new FormArray(Array.from({ length: cantidad }, () => crearFilaPesaje(envase)));
}

/** Convierte las filas del formulario en pesajes (solo las que tienen kilos). */
export function leerPesajes(filas: FormArray<FilaPesaje>): Pesaje[] {
  return filas
    .getRawValue()
    .map((f, i) => ({
      numero: i + 1,
      envase: f.envase,
      cantidadEnvases: Math.trunc(numeroSeguro(f.cantidadEnvases)),
      kilos: numeroSeguro(f.kilos),
    }))
    .filter((p) => p.kilos > 0);
}

/**
 * Tabla de pesas que crece sola: empieza con 5 y, cuando se llena la última,
 * aparece una nueva (6, 7, 8...).
 */
@Component({
  selector: 'app-pesajes-editor',
  imports: [ReactiveFormsModule, KgPipe, SolesPipe, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pesajes-editor.html',
  styleUrl: './pesajes-editor.scss',
})
export class PesajesEditor implements OnInit {
  private readonly destroyRef = inject(DestroyRef);

  readonly filas = input.required<FormArray<FilaPesaje>>();
  readonly titulo = input('Pesajes');
  readonly tono = input<'primera' | 'fabrica' | 'neutro'>('neutro');
  readonly envases = input<readonly Opcion<Envase>[]>(ENVASES);
  readonly envasePorDefecto = input<Envase>('CAJA');
  /** Importe del bloque (kilos × precio). Si se pasa, se muestra junto a los kilos. */
  readonly importe = input<number | null>(null);
  /** Precio por kilo usado en el cálculo (se muestra como «kilos × precio = importe»). */
  readonly precio = input<number | null>(null);
  readonly etiquetaTotal = input('Subtotal');

  private readonly valores = signal<Pesaje[]>([]);
  protected readonly kilos = computed(() => totalKilos(this.valores()));
  protected readonly cantidad = computed(() => totalEnvases(this.valores()));
  protected readonly pesasLlenas = computed(() => this.valores().length);

  ngOnInit(): void {
    const filas = this.filas();
    this.sincronizar();
    filas.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.sincronizar());
  }

  protected quitar(indice: number): void {
    const filas = this.filas();
    if (filas.length <= PESAS_INICIALES) {
      filas.at(indice).reset({
        envase: filas.at(indice).controls.envase.value,
        cantidadEnvases: null,
        kilos: null,
      });
      return;
    }
    filas.removeAt(indice);
  }

  private sincronizar(): void {
    const filas = this.filas();
    const ultima = filas.at(filas.length - 1);
    // Si la última pesa ya tiene kilos, aparece la siguiente con el mismo envase.
    if (ultima && numeroSeguro(ultima.controls.kilos.value) > 0) {
      filas.push(crearFilaPesaje(ultima.controls.envase.value ?? this.envasePorDefecto()), {
        emitEvent: false,
      });
    }
    this.valores.set(leerPesajes(filas));
  }
}
