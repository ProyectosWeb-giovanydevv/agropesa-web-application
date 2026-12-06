import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CompanyStore } from '../../../core/company/company.store';
import { ToastService } from '../../../core/ui/toast.service';
import { CONTAINERS, Container } from '../../../shared/domain/catalogs';
import { toIsoDate, daysAgoIso, todayIso, startOfMonthIso } from '../../../shared/domain/dates';
import { Icon, IconName } from '../../../shared/ui/icon';
import { EMPTY_PURCHASE_FILTER, PurchaseRepository } from '../../purchases/domain/purchase';
import { Supplier, SupplierRepository } from '../../purchases/domain/supplier';
import { FactoryStockService } from '../../factory/factory-stock.service';
import { Buyer, BuyerRepository } from '../../sales/domain/buyer';
import { EMPTY_SALE_FILTER, SaleRepository } from '../../sales/domain/sale';
import { ReportExporter, Format } from '../application/report-exporter';

type ReportType = 'purchases-detail' | 'purchases-summary' | 'sales' | 'factory';
type Period = 'today' | 'week' | 'month' | '30' | 'custom';

interface ReportOption {
  readonly value: ReportType;
  readonly title: string;
  readonly description: string;
  readonly icon: IconName;
}

const TYPES: readonly ReportOption[] = [
  {
    value: 'purchases-detail',
    title: 'Compras con pesajes',
    description: 'Cada compra y todas sus pesas. Ideal para hacer cuentas con un agricultor.',
    icon: 'scale',
  },
  {
    value: 'purchases-summary',
    title: 'Resumen de compras',
    description: 'Una fila por compra con kilos de primera, pasa y total pagado.',
    icon: 'list',
  },
  {
    value: 'sales',
    title: 'Ventas',
    description: 'Ventas a comerciantes y mercados con el total cobrado.',
    icon: 'sale',
  },
  {
    value: 'factory',
    title: 'Fábrica y merma',
    description: 'Pasa almacenada vs. vendida, sobrante, merma y días almacenada.',
    icon: 'factory',
  },
];

function startOfWeekIso(): string {
  const d = new Date();
  const day = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - day);
  return toIsoDate(d);
}

/**
 * Reports screen: purchases, sales, factory and farmer settlements by period, exported to PDF
 * or Excel.
 */
@Component({
  selector: 'app-reports-page',
  imports: [FormsModule, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reports.page.html',
  styleUrl: './reports.page.scss',
})
export class ReportsPage implements OnInit {
  private readonly purchases = inject(PurchaseRepository);
  private readonly sales = inject(SaleRepository);
  private readonly supplierRepo = inject(SupplierRepository);
  private readonly buyerRepo = inject(BuyerRepository);
  private readonly stock = inject(FactoryStockService);
  private readonly company = inject(CompanyStore);
  private readonly exporter = inject(ReportExporter);
  private readonly toast = inject(ToastService);

  protected readonly types = TYPES;
  protected readonly containers = CONTAINERS;
  protected readonly type = signal<ReportType>('purchases-detail');
  protected readonly period = signal<Period>('week');
  protected readonly suppliers = signal<Supplier[]>([]);
  protected readonly buyers = signal<Buyer[]>([]);
  protected readonly generating = signal<Format | null>(null);

  protected manualFrom = daysAgoIso(7);
  protected manualTo = todayIso();
  protected partnerId = '';
  protected container: Container | '' = '';

  protected readonly isPurchases = computed(() => this.type().startsWith('purchases'));
  protected readonly partners = computed(() => {
    if (this.isPurchases()) return this.suppliers();
    const type = this.type() === 'factory' ? 'FACTORY' : 'MERCHANT';
    return this.buyers().filter((c) => c.type === type);
  });

  async ngOnInit(): Promise<void> {
    try {
      const [p, c] = await Promise.all([this.supplierRepo.list(), this.buyerRepo.list()]);
      this.suppliers.set(p);
      this.buyers.set(c);
    } catch (e) {
      this.toast.error(e);
    }
  }

  protected chooseType(t: ReportType): void {
    this.type.set(t);
    this.partnerId = '';
  }

  private range(): { from: string | null; to: string | null } {
    switch (this.period()) {
      case 'today':
        return { from: todayIso(), to: todayIso() };
      case 'week':
        return { from: startOfWeekIso(), to: todayIso() };
      case 'month':
        return { from: startOfMonthIso(), to: todayIso() };
      case '30':
        return { from: daysAgoIso(30), to: todayIso() };
      case 'custom':
        return { from: this.manualFrom || null, to: this.manualTo || null };
    }
  }

  protected async generate(format: Format): Promise<void> {
    const { from, to } = this.range();
    const partner = this.partners().find((c) => c.id === this.partnerId)?.name ?? null;
    const text = [
      from || to ? `Del ${from ?? '…'} al ${to ?? '…'}` : 'Todas las fechas',
      partner,
      this.container ? (CONTAINERS.find((e) => e.value === this.container)?.label ?? null) : null,
    ]
      .filter((x): x is string => !!x)
      .join(' · ');

    this.generating.set(format);
    try {
      const company = await this.company.load();
      if (this.isPurchases()) {
        const purchases = await this.purchases.list({
          ...EMPTY_PURCHASE_FILTER,
          from,
          to,
          supplierId: this.partnerId || null,
          container: this.container || null,
        });
        const sorted = [...purchases].sort((a, b) => a.dateTime.localeCompare(b.dateTime));
        await this.exporter.purchaseReport(
          sorted,
          company,
          text,
          this.type() === 'purchases-detail',
          format,
        );
      } else {
        const isFactory = this.type() === 'factory';
        const sales = await this.sales.list({
          ...EMPTY_SALE_FILTER,
          from,
          to,
          buyerId: this.partnerId || null,
          container: this.container || null,
          buyerType: isFactory ? 'FACTORY' : 'MERCHANT',
        });
        const sorted = [...sales].sort((a, b) => a.dateTime.localeCompare(b.dateTime));
        if (isFactory) {
          const stock = await this.stock.get();
          await this.exporter.shrinkageReport(sorted, company, text, stock.kilos, format);
        } else {
          await this.exporter.saleReport(sorted, company, text, format);
        }
      }
      this.toast.success('Reporte generado.');
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.generating.set(null);
    }
  }
}
