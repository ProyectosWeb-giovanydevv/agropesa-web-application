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
import { Grade, CONTAINERS, Container } from '../../../shared/domain/catalogs';
import { safeNumber, round2, sum } from '../../../shared/domain/numbers';
import { totalContainers, totalKilos } from '../../../shared/domain/weighing';
import { DateTimePipe } from '../../../shared/pipes/date-time.pipe';
import { KgPipe } from '../../../shared/pipes/kg.pipe';
import { SolesPipe } from '../../../shared/pipes/soles.pipe';
import { Icon } from '../../../shared/ui/icon';
import {
  WeighingsEditor,
  createWeighings,
  readWeighings,
} from '../../../shared/ui/weighings-editor';
import { FactoryLot, FactoryStockService, daysBetween } from '../../factory/factory-stock.service';
import { Buyer, BuyerRepository } from '../domain/buyer';
import {
  Sale,
  SaleRepository,
  calculateSaleTotal,
  prepareNewSale,
  shrinkageKg,
  shrinkagePercentage,
} from '../domain/sale';

/** Sale registration to a merchant or, in factory mode, of stored factory-grade lots to a factory. */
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
  protected readonly dateTime = signal(new Date().toISOString());
  protected readonly registered = signal<Sale | null>(null);
  protected readonly shrinkageKg = shrinkageKg;
  protected readonly shrinkagePercentage = shrinkagePercentage;

  protected readonly form = new FormGroup({
    buyerId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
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
    return p ? daysBetween(p, new Date(this.dateTime())) : null;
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

  async ngOnInit(): Promise<void> {
    try {
      const type = this.isFactory() ? 'FACTORY' : 'MERCHANT';
      this.buyers.set((await this.buyerRepo.list()).filter((c) => c.active && c.type === type));
      if (this.isFactory()) await this.loadStock();
    } catch (e) {
      this.toast.error(e);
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
        dateTime: this.dateTime(),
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
    this.form.reset({
      buyerId: '',
      pricePerKg: null,
      container: '',
      containerCount: null,
      kilos: null,
      carriedOverKilos: null,
      withWeighings: false,
      notes: '',
    });
    this.dateTime.set(new Date().toISOString());
    this.registered.set(null);
    if (this.isFactory()) await this.loadStock();
  }

  private async loadStock(): Promise<void> {
    const stock = await this.stockService.get();
    this.lots.set([...stock.lots]);
    this.selection.set(new Set(stock.lots.map((l) => l.lotId)));
  }
}
