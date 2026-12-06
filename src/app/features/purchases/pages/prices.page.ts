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
import { GRADES, Grade } from '../../../shared/domain/catalogs';
import { todayIso } from '../../../shared/domain/dates';
import { safeNumber } from '../../../shared/domain/numbers';
import { GradePipe } from '../../../shared/pipes/labels.pipe';
import { SolesPipe } from '../../../shared/pipes/soles.pipe';
import { PriceChart, PriceSeries } from '../../../shared/ui/price-chart';
import { Icon } from '../../../shared/ui/icon';
import { ReferencePrice, PriceRepository, currentPrice, prepareNewPrice } from '../domain/price';

/** Colours validated for contrast and colour blindness for both series. */
const SERIES_COLOR: Record<Grade, string> = { FIRST: '#7d45a8', FACTORY: '#d9731a' };

/** Prices screen: records the price per kilo of each grade and charts its history. */
@Component({
  selector: 'app-prices-page',
  imports: [ReactiveFormsModule, SolesPipe, GradePipe, PriceChart, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './prices.page.html',
  styles: `
    .current {
      display: grid;
      gap: 12px;
      grid-template-columns: repeat(auto-fit, minmax(min(200px, 100%), 1fr));
    }
    .current {
      padding: 16px;
      border-radius: var(--radius);
    }
    .current--FIRST {
      background: var(--yellow-100);
    }
    .current--FACTORY {
      background: var(--orange-100);
    }
    .current__value {
      font-size: 28px;
      font-weight: 800;
      color: var(--purple-800);
    }
    .trend {
      font-size: 13px;
      font-weight: 700;
    }
    .up {
      color: var(--green-700);
    }
    .deactivate {
      color: var(--red-600);
    }
  `,
})
export class PricesPage implements OnInit {
  private readonly repo = inject(PriceRepository);
  private readonly toast = inject(ToastService);

  protected readonly grades = GRADES;
  protected readonly history = signal<ReferencePrice[]>([]);
  protected readonly editing = signal<ReferencePrice | null>(null);
  protected readonly saving = signal(false);

  protected readonly form = new FormGroup({
    grade: new FormControl<Grade>('FIRST', { nonNullable: true }),
    pricePerKg: new FormControl<number | null>(null, [Validators.required, Validators.min(0.01)]),
    effectiveFrom: new FormControl(todayIso(), {
      nonNullable: true,
      validators: [Validators.required],
    }),
    note: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(120)] }),
  });

  protected readonly current = computed(() =>
    GRADES.map((c) => {
      const current = currentPrice(this.history(), c.value, todayIso());
      const previous = current
        ? currentPrice(
            this.history().filter((p) => p.id !== current.id),
            c.value,
            current.effectiveFrom,
          )
        : null;
      const change = current && previous ? current.pricePerKg - previous.pricePerKg : 0;
      const pct =
        current && previous && previous.pricePerKg > 0
          ? Math.round((change / previous.pricePerKg) * 1000) / 10
          : 0;
      return { grade: c.value, label: c.label, current, change, pct };
    }),
  );

  protected readonly series = computed<PriceSeries[]>(() =>
    GRADES.map((c) => ({
      name: c.value === 'FIRST' ? 'Primera' : 'Pasa',
      color: SERIES_COLOR[c.value],
      dots: this.history()
        .filter((p) => p.grade === c.value)
        .map((p) => ({ date: p.effectiveFrom, value: p.pricePerKg }))
        .sort((a, b) => a.date.localeCompare(b.date)),
    })),
  );

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  protected edit(p: ReferencePrice): void {
    this.editing.set(p);
    this.form.setValue({
      grade: p.grade,
      pricePerKg: p.pricePerKg,
      effectiveFrom: p.effectiveFrom,
      note: p.note ?? '',
    });
  }

  protected cancel(): void {
    this.editing.set(null);
    this.form.reset({
      grade: this.form.controls.grade.value,
      pricePerKg: null,
      effectiveFrom: todayIso(),
      note: '',
    });
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);
    try {
      const data = prepareNewPrice({
        grade: v.grade,
        pricePerKg: safeNumber(v.pricePerKg),
        effectiveFrom: v.effectiveFrom,
        note: v.note,
      });
      const current = this.editing();
      if (current) await this.repo.update(current.id, data);
      else await this.repo.register(data);
      this.toast.success(current ? 'Precio actualizado.' : 'Precio registrado.');
      this.cancel();
      await this.load();
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.saving.set(false);
    }
  }

  private async load(): Promise<void> {
    try {
      this.history.set(await this.repo.list());
    } catch (e) {
      this.toast.error(e);
    }
  }
}
