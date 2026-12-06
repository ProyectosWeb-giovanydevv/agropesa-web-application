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
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { CompanyStore } from '../../../core/company/company.store';
import { AppError } from '../../../core/http/api-error';
import { ToastService } from '../../../core/ui/toast.service';
import { Option, Container, CONTAINERS } from '../../../shared/domain/catalogs';
import {
  fromDateTimeInput,
  nowLocalDateTime,
  toDateTimeInput,
  todayIso,
} from '../../../shared/domain/dates';
import { safeNumber } from '../../../shared/domain/numbers';
import { DateTimePipe } from '../../../shared/pipes/date-time.pipe';
import { KgPipe } from '../../../shared/pipes/kg.pipe';
import { SolesPipe } from '../../../shared/pipes/soles.pipe';
import { Icon } from '../../../shared/ui/icon';
import { notFutureDateTimeValidator } from '../../../shared/ui/validators';
import {
  WeighingsEditor,
  createWeighings,
  fillWeighings,
  readWeighings,
} from '../../../shared/ui/weighings-editor';
import { Format, ReportExporter } from '../../reports/application/report-exporter';
import {
  Purchase,
  PurchaseRepository,
  PurchaseWeighing,
  prepareNewPurchase,
  purchaseLockReason,
  summarizePurchase,
} from '../domain/purchase';
import { PriceRepository, currentPrices } from '../domain/price';
import { Supplier, SupplierRepository } from '../domain/supplier';

const FIRST_GRADE_CONTAINERS: readonly Option<Container>[] = CONTAINERS.filter(
  (e) => e.value === 'BOX' || e.value === 'CRATE',
);

/** Current local date-time in the format of a `datetime-local` input. */
function nowInput(): string {
  return nowLocalDateTime().slice(0, 16);
}

/**
 * Purchase registration: first-grade and factory-grade weighings, each with its price and amount.
 * With an `:id` route parameter the same screen edits a registered purchase.
 */
@Component({
  selector: 'app-register-purchase-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    WeighingsEditor,
    SolesPipe,
    KgPipe,
    DateTimePipe,
    Icon,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './register-purchase.page.html',
  styleUrl: './register-purchase.page.scss',
})
export class RegisterPurchasePage implements OnInit {
  private readonly supplierRepo = inject(SupplierRepository);
  private readonly purchaseRepo = inject(PurchaseRepository);
  private readonly priceRepo = inject(PriceRepository);
  private readonly company = inject(CompanyStore);
  private readonly exporter = inject(ReportExporter);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  /** Id of the purchase being edited; null when registering a new one. */
  protected readonly editingId = inject(ActivatedRoute).snapshot.paramMap.get('id');
  /** Code of the purchase being edited (C-000123), once loaded. */
  protected readonly editingCode = signal<string | null>(null);

  protected readonly firstGradeContainers = FIRST_GRADE_CONTAINERS;
  protected readonly suppliers = signal<Supplier[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly registered = signal<Purchase | null>(null);
  /** Upper limit of the date-time picker: the current minute. */
  protected readonly maxDateTime = signal(nowInput());

  protected readonly form = this.createForm();

  private readonly value = toSignal(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
    {
      initialValue: this.form.getRawValue(),
    },
  );

  /** Price per kilo of each block (each grade has its own). */
  protected readonly prices = computed(() => {
    const v = this.value();
    return { first: safeNumber(v.firstGradePrice), factory: safeNumber(v.factoryGradePrice) };
  });

  protected readonly summary = computed(() =>
    summarizePurchase({ prices: this.prices(), weighings: this.currentWeighings() }),
  );

  async ngOnInit(): Promise<void> {
    try {
      if (this.editingId) await this.loadForEdit(this.editingId);
      else await this.loadForNew();
    } catch (e) {
      this.toast.error(e);
      if (this.editingId) await this.router.navigate(['/purchases']);
    } finally {
      this.loading.set(false);
    }
  }

  protected async save(): Promise<void> {
    this.maxDateTime.set(nowInput());
    this.form.controls.dateTime.updateValueAndValidity();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.info('Revisa los campos marcados.');
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);
    try {
      const data = prepareNewPurchase({
        supplierId: v.supplierId,
        dateTime: fromDateTimeInput(v.dateTime),
        prices: { first: safeNumber(v.firstGradePrice), factory: safeNumber(v.factoryGradePrice) },
        weighings: this.currentWeighings(),
        notes: v.notes,
      });
      if (this.editingId) {
        const purchase = await this.purchaseRepo.update(this.editingId, data);
        this.toast.success(`Compra ${purchase.code} actualizada.`);
        await this.router.navigate(['/purchases']);
        return;
      }
      const purchase = await this.purchaseRepo.register(data);
      this.registered.set(purchase);
      this.toast.success(`Compra ${purchase.code} guardada.`);
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.saving.set(false);
    }
  }

  protected newPurchase(): void {
    const prices = {
      firstGradePrice: this.form.controls.firstGradePrice.value,
      factoryGradePrice: this.form.controls.factoryGradePrice.value,
    };
    this.form.setControl('first', createWeighings('BOX'));
    this.form.setControl('factory', createWeighings('CRATE'));
    this.maxDateTime.set(nowInput());
    this.form.reset({ supplierId: '', notes: '', dateTime: nowInput(), ...prices });
    this.registered.set(null);
  }

  protected async exportAs(format: Format): Promise<void> {
    const purchase = this.registered();
    if (!purchase) return;
    try {
      await this.exporter.purchaseReceipt(purchase, await this.company.load(), format);
    } catch (e) {
      this.toast.error(e);
    }
  }

  /** New purchase: active suppliers and today's prices. */
  private async loadForNew(): Promise<void> {
    const [suppliers, prices] = await Promise.all([
      this.supplierRepo.list(),
      this.priceRepo.list(),
    ]);
    this.suppliers.set(suppliers.filter((p) => p.active));
    const current = currentPrices(prices, todayIso());
    this.form.patchValue({
      firstGradePrice: current.first || null,
      factoryGradePrice: current.factory || null,
    });
  }

  /** Edit mode: the purchase's own supplier, date-time, prices and weighings. */
  private async loadForEdit(id: string): Promise<void> {
    const [suppliers, purchase] = await Promise.all([
      this.supplierRepo.list(),
      this.purchaseRepo.get(id),
    ]);
    const lock = purchaseLockReason(purchase);
    if (lock)
      throw new AppError(`No se puede editar la compra ${purchase.code}. ${lock}`, 'NOT_EDITABLE');
    this.editingCode.set(purchase.code);
    // Its supplier stays selectable even if it was deactivated after the purchase.
    this.suppliers.set(suppliers.filter((p) => p.active || p.id === purchase.supplierId));
    this.form.patchValue({
      supplierId: purchase.supplierId,
      dateTime: toDateTimeInput(purchase.dateTime),
      firstGradePrice: purchase.prices.first || null,
      factoryGradePrice: purchase.prices.factory || null,
      notes: purchase.notes ?? '',
    });
    fillWeighings(
      this.form.controls.first,
      purchase.weighings.filter((p) => p.grade === 'FIRST'),
      'BOX',
    );
    fillWeighings(
      this.form.controls.factory,
      purchase.weighings.filter((p) => p.grade === 'FACTORY'),
      'CRATE',
    );
  }

  private currentWeighings(): PurchaseWeighing[] {
    const first = readWeighings(this.form.controls.first).map((p): PurchaseWeighing => ({
      ...p,
      grade: 'FIRST',
    }));
    const factory = readWeighings(this.form.controls.factory).map((p): PurchaseWeighing => ({
      ...p,
      grade: 'FACTORY',
    }));
    return [...first, ...factory];
  }

  private createForm() {
    return new FormGroup({
      supplierId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
      dateTime: new FormControl(nowInput(), {
        nonNullable: true,
        validators: [Validators.required, notFutureDateTimeValidator],
      }),
      firstGradePrice: new FormControl<number | null>(null, [Validators.min(0)]),
      factoryGradePrice: new FormControl<number | null>(null, [Validators.min(0)]),
      notes: new FormControl('', {
        nonNullable: true,
        validators: [Validators.maxLength(300)],
      }),
      first: createWeighings('BOX'),
      factory: createWeighings('CRATE'),
    });
  }
}
