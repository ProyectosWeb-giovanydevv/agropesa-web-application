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
import { Container, CONTAINERS, Option } from '../domain/catalogs';
import { safeNumber } from '../domain/numbers';
import { INITIAL_WEIGHINGS, Weighing, totalContainers, totalKilos } from '../domain/weighing';
import { KgPipe } from '../pipes/kg.pipe';
import { SolesPipe } from '../pipes/soles.pipe';
import { Icon } from './icon';

/** Typed form group for one weighing row. */
export type WeighingRow = FormGroup<{
  container: FormControl<Container>;
  containerCount: FormControl<number | null>;
  kilos: FormControl<number | null>;
}>;

/** Creates an empty weighing row with the given number and container. */
export function createWeighingRow(container: Container): WeighingRow {
  return new FormGroup({
    container: new FormControl<Container>(container, { nonNullable: true }),
    containerCount: new FormControl<number | null>(null, [
      Validators.min(0),
      Validators.max(10000),
    ]),
    kilos: new FormControl<number | null>(null, [Validators.min(0), Validators.max(100000)]),
  });
}

/** Creates the initial weighing rows of a record. */
export function createWeighings(
  container: Container,
  quantity = INITIAL_WEIGHINGS,
): FormArray<WeighingRow> {
  return new FormArray(Array.from({ length: quantity }, () => createWeighingRow(container)));
}

/**
 * Replaces the rows with the given weighings (e.g. when editing a record), keeping the same
 * form array so the editor stays subscribed. Empty rows are added up to the initial count.
 */
export function fillWeighings(
  rows: FormArray<WeighingRow>,
  weighings: readonly Weighing[],
  defaultContainer: Container,
): void {
  rows.clear({ emitEvent: false });
  for (const w of weighings) {
    const row = createWeighingRow(w.container);
    row.setValue({ container: w.container, containerCount: w.containerCount, kilos: w.kilos });
    rows.push(row, { emitEvent: false });
  }
  const lastContainer = weighings.at(-1)?.container ?? defaultContainer;
  while (rows.length < INITIAL_WEIGHINGS) {
    rows.push(createWeighingRow(lastContainer), { emitEvent: false });
  }
  rows.updateValueAndValidity();
}

/** Converts the form rows into weighings (only rows that have kilos). */
export function readWeighings(rows: FormArray<WeighingRow>): Weighing[] {
  return rows
    .getRawValue()
    .map((f, i) => ({
      number: i + 1,
      container: f.container,
      containerCount: Math.trunc(safeNumber(f.containerCount)),
      kilos: safeNumber(f.kilos),
    }))
    .filter((p) => p.kilos > 0);
}

/**
 * Self-growing weighings table: it starts with 5 rows and, when the last one is filled,
 * a new one appears (6, 7, 8...).
 */
@Component({
  selector: 'app-weighings-editor',
  imports: [ReactiveFormsModule, KgPipe, SolesPipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './weighings-editor.html',
  styleUrl: './weighings-editor.scss',
})
export class WeighingsEditor implements OnInit {
  private readonly destroyRef = inject(DestroyRef);

  readonly rows = input.required<FormArray<WeighingRow>>();
  readonly heading = input('Pesajes');
  readonly tone = input<'first' | 'factory' | 'neutral'>('neutral');
  readonly containers = input<readonly Option<Container>[]>(CONTAINERS);
  readonly defaultContainer = input<Container>('BOX');
  /** Block amount (kilos × price). When provided it is shown next to the kilos. */
  readonly amount = input<number | null>(null);
  /** Price per kilo used in the calculation (rendered as «kilos × price = amount»). */
  readonly price = input<number | null>(null);
  readonly totalLabel = input('Subtotal');

  private readonly values = signal<Weighing[]>([]);
  protected readonly kilos = computed(() => totalKilos(this.values()));
  protected readonly quantity = computed(() => totalContainers(this.values()));
  protected readonly filledWeighings = computed(() => this.values().length);

  ngOnInit(): void {
    const rows = this.rows();
    this.sync();
    rows.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.sync());
  }

  protected remove(index: number): void {
    const rows = this.rows();
    if (rows.length <= INITIAL_WEIGHINGS) {
      rows.at(index).reset({
        container: rows.at(index).controls.container.value,
        containerCount: null,
        kilos: null,
      });
      return;
    }
    rows.removeAt(index);
  }

  private sync(): void {
    const rows = this.rows();
    const last = rows.at(rows.length - 1);
    // When the last weighing already has kilos, the next one appears with the same container.
    if (last && safeNumber(last.controls.kilos.value) > 0) {
      rows.push(createWeighingRow(last.controls.container.value ?? this.defaultContainer()), {
        emitEvent: false,
      });
    }
    this.values.set(readWeighings(rows));
  }
}
