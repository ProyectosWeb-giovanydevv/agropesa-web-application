import { askReason } from '../../../shared/ui/reason-prompt';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CompanyStore } from '../../../core/company/company.store';
import { ToastService } from '../../../core/ui/toast.service';
import { CONTAINERS, Container } from '../../../shared/domain/catalogs';
import { daysAgoIso, todayIso } from '../../../shared/domain/dates';
import { sum } from '../../../shared/domain/numbers';
import { GradePipe, ContainerPipe } from '../../../shared/pipes/labels.pipe';
import { DateTimePipe } from '../../../shared/pipes/date-time.pipe';
import { KgPipe } from '../../../shared/pipes/kg.pipe';
import { SolesPipe } from '../../../shared/pipes/soles.pipe';
import { Icon } from '../../../shared/ui/icon';
import { FactoryStockService } from '../../factory/factory-stock.service';
import { ReportExporter, Format } from '../../reports/application/report-exporter';
import { Buyer, BuyerRepository } from '../domain/buyer';
import {
  EMPTY_SALE_FILTER,
  Sale,
  SaleRepository,
  carriedOverKg,
  daysStored,
  saleLockReason,
  shrinkageKg,
  shrinkagePercentage,
} from '../domain/sale';

/** Sale history with filters, shrinkage details and cancellation. */
@Component({
  selector: 'app-sale-list-page',
  imports: [
    FormsModule,
    RouterLink,
    SolesPipe,
    KgPipe,
    DateTimePipe,
    GradePipe,
    ContainerPipe,
    Icon,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sale-list.page.html',
})
export class SaleListPage implements OnInit {
  private readonly repo = inject(SaleRepository);
  private readonly buyerRepo = inject(BuyerRepository);
  private readonly stock = inject(FactoryStockService);
  private readonly exporter = inject(ReportExporter);
  private readonly company = inject(CompanyStore);
  private readonly toast = inject(ToastService);

  readonly mode = input<'normal' | 'factory'>('normal');
  protected readonly isFactory = computed(() => this.mode() === 'factory');

  protected readonly containers = CONTAINERS;
  protected readonly buyers = signal<Buyer[]>([]);
  protected readonly sales = signal<Sale[]>([]);
  protected readonly loading = signal(false);

  protected buyerId = '';
  protected from = daysAgoIso(30);
  protected to = todayIso();
  protected container: Container | '' = '';
  protected includeCancelled = false;

  protected readonly shrinkageKg = shrinkageKg;
  protected readonly carriedOverKg = carriedOverKg;
  protected readonly lockReason = saleLockReason;
  protected readonly shrinkagePct = shrinkagePercentage;
  protected readonly days = daysStored;

  protected readonly totals = computed(() => {
    const v = this.sales().filter((x) => !x.cancelled);
    return {
      kilos: sum(v.map((x) => x.kilos)),
      total: sum(v.map((x) => x.total)),
      purchased: sum(v.map((x) => x.origin?.purchasedKilos ?? 0)),
      carriedOver: sum(v.map(carriedOverKg)),
      shrinkage: sum(v.map(shrinkageKg)),
    };
  });

  async ngOnInit(): Promise<void> {
    try {
      const type = this.isFactory() ? 'FACTORY' : 'MERCHANT';
      this.buyers.set((await this.buyerRepo.list()).filter((c) => c.type === type));
    } catch (e) {
      this.toast.error(e);
    }
    await this.search();
  }

  protected async search(): Promise<void> {
    this.loading.set(true);
    try {
      this.sales.set(
        await this.repo.list({
          ...EMPTY_SALE_FILTER,
          buyerId: this.buyerId || null,
          from: this.from || null,
          to: this.to || null,
          container: this.container || null,
          grade: this.isFactory() ? 'FACTORY' : null,
          buyerType: this.isFactory() ? 'FACTORY' : 'MERCHANT',
          includeCancelled: this.includeCancelled,
        }),
      );
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.loading.set(false);
    }
  }

  protected async clear(): Promise<void> {
    this.buyerId = '';
    this.from = '';
    this.to = '';
    this.container = '';
    this.includeCancelled = false;
    await this.search();
  }

  protected async exportAs(format: Format): Promise<void> {
    try {
      const name = this.buyers().find((c) => c.id === this.buyerId)?.name;
      const text = [
        this.from || this.to ? `Del ${this.from || '…'} al ${this.to || '…'}` : 'Todas las fechas',
        name ?? null,
      ]
        .filter((x): x is string => !!x)
        .join(' · ');
      const sales = this.sales().filter((v) => !v.cancelled);
      const company = await this.company.load();
      if (this.isFactory()) {
        const stock = await this.stock.get();
        await this.exporter.shrinkageReport(sales, company, text, stock.kilos, format);
      } else {
        await this.exporter.saleReport(sales, company, text, format);
      }
    } catch (e) {
      this.toast.error(e);
    }
  }

  /** Route of the correction screen of a sale (buyer sale or factory sale). */
  protected editLink(v: Sale): string[] {
    return v.buyerType === 'FACTORY' ? ['/factory/sales', v.id, 'edit'] : ['/sales', v.id, 'edit'];
  }

  protected async cancel(v: Sale): Promise<void> {
    const locked = saleLockReason(v);
    if (locked) {
      this.toast.info(locked);
      return;
    }
    const note = !v.origin
      ? ''
      : carriedOverKg(v) > 0
        ? ' (la pasa vuelve al stock y su sobrante sale de Pasa por vender)'
        : ' (la pasa vuelve al stock)';
    const reason = askReason(`la venta ${v.code}${note}`);
    if (!reason) return;
    try {
      await this.repo.cancel(v, reason);
      this.toast.success(`Venta ${v.code} anulada.`);
      await this.search();
    } catch (e) {
      this.toast.error(e);
    }
  }
}
