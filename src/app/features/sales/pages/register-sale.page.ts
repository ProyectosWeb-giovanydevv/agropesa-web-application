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
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { AppError } from '../../../core/http/api-error';
import { ToastService } from '../../../core/ui/toast.service';
import { Grade, CONTAINERS, Container } from '../../../shared/domain/catalogs';
import { fromDateTimeInput, nowLocalDateTime, toDateTimeInput } from '../../../shared/domain/dates';
import { safeNumber, round2, sum } from '../../../shared/domain/numbers';
import { totalContainers, totalKilos } from '../../../shared/domain/weighing';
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
import { FactoryLot, FactoryStockService, daysBetween } from '../../factory/factory-stock.service';
import { Buyer, BuyerRepository } from '../domain/buyer';
import {
  Sale,
  SaleRepository,
  calculateSaleTotal,
  prepareNewSale,
  saleLockReason,
  shrinkageKg,
  shrinkagePercentage,
} from '../domain/sale';

/** Current local date-time in the format of a `datetime-local` input. */
function nowInput(): string {
  return nowLocalDateTime().slice(0, 16);
}

/**
 * Sale registration to a merchant or, in factory mode, of stored factory-grade lots to a factory.
 * With an `:id` route parameter the same screen corrects a registered sale.
 */
@Component({
  selector: 'app-register-sale-page',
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
  templateUrl: './register-sale.page.html',
  styleUrl: './register-sale.page.scss',
})
export class RegisterSalePage implements OnInit {
  private readonly buyerRepo = inject(BuyerRepository);
  private readonly saleRepo = inject(SaleRepository);
  private readonly stockService = inject(FactoryStockService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  /** Id of the sale being corrected; null when registering a new one. */
  protected readonly editingId = inject(ActivatedRoute).snapshot.paramMap.get('id');
  /** Sale being corrected, once loaded. */
  protected readonly editingSale = signal<Sale | null>(null);

  /** 'factory' comes from the route `data`: a factory-grade sale to a factory. */
  readonly mode = input<'normal' | 'factory'>('normal');
  protected readonly isFactory = computed(() => this.mode() === 'factory');
  protected readonly grade = computed<Grade>(() => (this.isFactory() ? 'FACTORY' : 'FIRST'));

  protected readonly containers = CONTAINERS;
  protected readonly buyers = signal<Buyer[]>([]);
  protected readonly lots = signal<FactoryLot[]>([]);
  protected readonly selection = signal<ReadonlySet<string>>(new Set());
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  /** Upper limit of the date-time picker: the current minute. */
  protected readonly maxDateTime = signal(nowInput());
  protected readonly registered = signal<Sale | null>(null);
  protected readonly shrinkageKg = shrinkageKg;
  protected readonly shrinkagePercentage = shrinkagePercentage;

  protected readonly form = new FormGroup({
    buyerId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    dateTime: new FormControl(nowInput(), {
      nonNullable: true,
      validators: [Validators.required, notFutureDateTimeValidator],
    }),
    pricePerKg: new FormControl<number | null>(null, [Validators.required, Validators.min(0.01)]),
    container: new FormControl<Container | ''>('', { nonNullable: true }),
    containerCount: new FormControl<number | null>(null, [Validators.min(0)]),
    kilos: new FormControl<number | null>(null, [Validators.min(0)]),
    /** Factory mode: kilos that did not fit in the truck (back to pending stock, not shrinkage). */
    carriedOverKilos: new FormControl<number | null>(null, [Validators.min(0)]),
    withWeighings: new FormControl(false, { nonNullable: true }),
    notes: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(300)],
    }),
    weighings: createWeighings('CRATE'),
  });

  protected readonly value = toSignal(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
    {
      initialValue: this.form.getRawValue(),
    },
  );

  protected readonly saleKilos = computed(() => {
    const v = this.value();
    return v.withWeighings
      ? totalKilos(readWeighings(this.form.controls.weighings))
      : round2(safeNumber(v.kilos));
  });
  protected readonly total = computed(() =>
    calculateSaleTotal(this.saleKilos(), safeNumber(this.value().pricePerKg)),
  );

  protected readonly selectedLots = computed(() =>
    this.lots().filter((l) => this.selection().has(l.lotId)),
  );
  protected readonly storedKilos = computed(() => sum(this.selectedLots().map((l) => l.kilos)));
  protected readonly firstPickup = computed(() => this.selectedLots()[0]?.dateTime ?? null);
  protected readonly daysInStorage = computed(() => {
    const p = this.firstPickup();
    const soldAt = new Date(this.value().dateTime);
    return p ? daysBetween(p, Number.isNaN(soldAt.getTime()) ? new Date() : soldAt) : null;
  });
  protected readonly carriedOver = computed(() =>
    round2(safeNumber(this.value().carriedOverKilos)),
  );
  /** Stored − sold − carry-over; negative when more kilos were sold than stored. */
  protected readonly shrinkage = computed(() =>
    round2(this.storedKilos() - this.saleKilos() - this.carriedOver()),
  );
  protected readonly shrinkagePct = computed(() =>
    this.storedKilos() > 0 ? round2((Math.max(0, this.shrinkage()) / this.storedKilos()) * 100) : 0,
  );
  /** Carry-over must be less than the kilos stored in the selected lots. */
  protected readonly carryOverTooLarge = computed(
    () => this.carriedOver() > 0 && this.carriedOver() >= this.storedKilos(),
  );

  /** Sale list this screen comes from. */
  protected readonly listUrl = computed(() => (this.isFactory() ? '/factory/sales' : '/sales'));

  async ngOnInit(): Promise<void> {
    try {
      if (this.editingId) await this.loadForEdit(this.editingId);
      else await this.loadForNew();
    } catch (e) {
      this.toast.error(e);
      if (this.editingId) await this.router.navigate([this.listUrl()]);
    } finally {
      this.loading.set(false);
    }
  }

  protected toggleLot(id: string): void {
    this.selection.update((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  protected selectAll(findAll: boolean): void {
    this.selection.set(new Set(findAll ? this.lots().map((l) => l.lotId) : []));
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
    const weighings = v.withWeighings ? readWeighings(this.form.controls.weighings) : [];
    this.saving.set(true);
    try {
      const data = prepareNewSale({
        buyerId: v.buyerId,
        dateTime: fromDateTimeInput(v.dateTime),
        grade: this.grade(),
        container: v.container || null,
        containerCount: v.withWeighings ? totalContainers(weighings) : safeNumber(v.containerCount),
        kilos: this.saleKilos(),
        pricePerKg: safeNumber(v.pricePerKg),
        weighings,
        notes: v.notes,
        origin: this.isFactory()
          ? {
              lotIds: this.selectedLots().map((l) => l.lotId),
              purchasedKilos: this.storedKilos(),
              firstPickup: this.firstPickup(),
              carriedOverKilos: v.carriedOverKilos ?? 0,
            }
          : null,
      });
      const editing = this.editingSale();
      if (editing) {
        const sale = await this.saleRepo.correct(editing, data);
        this.toast.success(`Venta ${sale.code} corregida.`);
        await this.router.navigate([this.listUrl()]);
        return;
      }
      const sale = await this.saleRepo.register(data);
      this.registered.set(sale);
      this.toast.success(`Venta ${sale.code} guardada.`);
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.saving.set(false);
    }
  }

  protected async newSale(): Promise<void> {
    this.form.setControl('weighings', createWeighings('CRATE'));
    this.maxDateTime.set(nowInput());
    this.form.reset({
      buyerId: '',
      dateTime: nowInput(),
      pricePerKg: null,
      container: '',
      containerCount: null,
      kilos: null,
      carriedOverKilos: null,
      withWeighings: false,
      notes: '',
    });
    this.registered.set(null);
    if (this.isFactory()) await this.loadStock();
  }

  /** New sale: active buyers (or factories) and, in factory mode, the pending lots. */
  private async loadForNew(): Promise<void> {
    const type = this.isFactory() ? 'FACTORY' : 'MERCHANT';
    this.buyers.set((await this.buyerRepo.list()).filter((c) => c.active && c.type === type));
    if (this.isFactory()) await this.loadStock();
  }

  /**
   * Correction: the sale's own buyer, date-time, price, kilos or weighings and notes; in factory
   * mode also its lots (pending ones plus the ones it settled) and its carry-over.
   */
  private async loadForEdit(id: string): Promise<void> {
    const type = this.isFactory() ? 'FACTORY' : 'MERCHANT';
    const [buyers, sale] = await Promise.all([this.buyerRepo.list(), this.saleRepo.get(id, type)]);
    const lock = saleLockReason(sale);
    if (lock)
      throw new AppError(`No se puede corregir la venta ${sale.code}. ${lock}`, 'NOT_EDITABLE');
    // Its buyer stays selectable even if it was deactivated after the sale.
    this.buyers.set(buyers.filter((c) => c.type === type && (c.active || c.id === sale.buyerId)));
    if (sale.origin) {
      this.lots.set(await this.stockService.lotsForCorrection(sale));
      this.selection.set(new Set(sale.origin.lotIds));
    }
    const withWeighings = sale.weighings.length > 0;
    if (withWeighings) fillWeighings(this.form.controls.weighings, sale.weighings, 'CRATE');
    this.form.patchValue({
      buyerId: sale.buyerId,
      dateTime: toDateTimeInput(sale.dateTime),
      pricePerKg: sale.pricePerKg,
      container: sale.container ?? '',
      containerCount: sale.containerCount || null,
      kilos: sale.kilos,
      carriedOverKilos: sale.origin?.carriedOverKilos || null,
      withWeighings,
      notes: sale.notes ?? '',
    });
    this.editingSale.set(sale);
  }

  private async loadStock(): Promise<void> {
    const stock = await this.stockService.get();
    this.lots.set([...stock.lots]);
    this.selection.set(new Set(stock.lots.map((l) => l.lotId)));
  }
}
