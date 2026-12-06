import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthStore } from '../../core/auth/auth.store';
import { ToastService } from '../../core/ui/toast.service';
import { GRADES, Grade } from '../../shared/domain/catalogs';
import { toIsoDate, daysAgoIso, todayIso, startOfMonthIso } from '../../shared/domain/dates';
import { round2, sum } from '../../shared/domain/numbers';
import { DateTimePipe } from '../../shared/pipes/date-time.pipe';
import { KgPipe } from '../../shared/pipes/kg.pipe';
import { SolesPipe } from '../../shared/pipes/soles.pipe';
import { Icon, IconName } from '../../shared/ui/icon';
import {
  Purchase,
  PurchaseRepository,
  EMPTY_PURCHASE_FILTER,
  summarizePurchase,
} from '../purchases/domain/purchase';
import { ReferencePrice, PriceRepository, currentPrice } from '../purchases/domain/price';
import { FactoryStock, FactoryStockService } from '../factory/factory-stock.service';
import { EMPTY_SALE_FILTER, Sale, SaleRepository } from '../sales/domain/sale';

const COLOR: Record<'purchases' | 'sales', string> = { purchases: '#7d45a8', sales: '#d9731a' };

interface PriceCard {
  readonly grade: Grade;
  readonly label: string;
  readonly current: number | null;
  readonly change: number | null;
  readonly sparkline: string;
}

interface Shortcut {
  readonly route: string;
  readonly text: string;
  readonly icon: IconName;
  readonly tone: 'purple' | 'yellow' | 'orange' | 'green';
}

/** Home dashboard: today's totals, stock by grade and the last 7 days of purchases and sales. */
@Component({
  selector: 'app-home-page',
  imports: [RouterLink, SolesPipe, KgPipe, DateTimePipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.page.html',
  styleUrl: './home.page.scss',
})
export class HomePage implements OnInit {
  private readonly purchases = inject(PurchaseRepository);
  private readonly sales = inject(SaleRepository);
  private readonly prices = inject(PriceRepository);
  private readonly stockService = inject(FactoryStockService);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthStore);

  protected readonly color = COLOR;
  protected readonly loading = signal(true);
  private readonly monthPurchases = signal<Purchase[]>([]);
  private readonly monthSales = signal<Sale[]>([]);
  private readonly weekPurchases = signal<Purchase[]>([]);
  private readonly weekSales = signal<Sale[]>([]);
  private readonly priceHistory = signal<ReferencePrice[]>([]);
  protected readonly stock = signal<FactoryStock | null>(null);
  protected readonly lastPurchase = signal<Purchase | null>(null);
  protected readonly lastSale = signal<Sale | null>(null);
  protected readonly hoveredDay = signal<number | null>(null);

  protected readonly today = ((t: string) => t.charAt(0).toUpperCase() + t.slice(1))(
    new Date().toLocaleDateString('es-PE', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }),
  );

  protected readonly shortcuts: readonly Shortcut[] = [
    { route: '/purchases/new', text: 'Registrar compra', icon: 'scale', tone: 'purple' },
    { route: '/sales/new', text: 'Registrar venta', icon: 'sale', tone: 'yellow' },
    { route: '/factory/new', text: 'Venta a fábrica', icon: 'factory', tone: 'orange' },
    { route: '/reports', text: 'Sacar reporte', icon: 'report', tone: 'green' },
  ];

  protected readonly priceCards = computed<PriceCard[]>(() =>
    GRADES.map((c) => {
      const list = this.priceHistory()
        .filter((p) => p.grade === c.value && p.effectiveFrom <= todayIso())
        .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
      const current = currentPrice(list, c.value, todayIso());
      const previous = list.length >= 2 ? list[list.length - 2] : undefined;
      const change =
        current && previous && previous.pricePerKg > 0
          ? round2(((current.pricePerKg - previous.pricePerKg) / previous.pricePerKg) * 100)
          : null;
      return {
        grade: c.value,
        label: c.value === 'FIRST' ? 'Primera' : 'Pasa',
        current: current?.pricePerKg ?? null,
        change,
        sparkline: this.sparkline(list.slice(-8).map((p) => p.pricePerKg)),
      };
    }),
  );

  protected readonly kpis = computed(() => {
    const purchases = this.monthPurchases().map(summarizePurchase);
    const sales = this.monthSales();
    const spent = sum(purchases.map((r) => r.total));
    const collected = sum(sales.map((v) => v.total));
    return {
      purchasedKg: sum(purchases.map((r) => r.kilos)),
      spent,
      soldKg: sum(sales.map((v) => v.kilos)),
      collected,
      difference: round2(collected - spent),
      purchaseCount: purchases.length,
      saleCount: sales.length,
    };
  });

  /** Soles bought vs. sold over the last 7 days (grouped bars). */
  protected readonly week = computed(() => {
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      return d;
    });
    const rows = days.map((d) => {
      const iso = toIsoDate(d);
      const purchases = sum(
        this.weekPurchases()
          .filter((c) => toIsoDate(new Date(c.dateTime)) === iso)
          .map((c) => summarizePurchase(c).total),
      );
      const sales = sum(
        this.weekSales()
          .filter((v) => toIsoDate(new Date(v.dateTime)) === iso)
          .map((v) => v.total),
      );
      return {
        label: d.toLocaleDateString('es-PE', { weekday: 'short', day: 'numeric' }),
        purchases,
        sales,
      };
    });
    const max = Math.max(1, ...rows.flatMap((f) => [f.purchases, f.sales]));
    return rows.map((f) => ({
      ...f,
      purchasesHeight: (f.purchases / max) * 100,
      salesHeight: (f.sales / max) * 100,
    }));
  });

  protected readonly emptyWeek = computed(() =>
    this.week().every((d) => d.purchases === 0 && d.sales === 0),
  );

  async ngOnInit(): Promise<void> {
    try {
      const [
        monthPurchases,
        monthSales,
        weekPurchases,
        weekSales,
        prices,
        stock,
        recentPurchases,
        recentSales,
      ] = await Promise.all([
        this.purchases.list({ ...EMPTY_PURCHASE_FILTER, from: startOfMonthIso(), to: todayIso() }),
        this.sales.list({ ...EMPTY_SALE_FILTER, from: startOfMonthIso(), to: todayIso() }),
        this.purchases.list({ ...EMPTY_PURCHASE_FILTER, from: daysAgoIso(6), to: todayIso() }),
        this.sales.list({ ...EMPTY_SALE_FILTER, from: daysAgoIso(6), to: todayIso() }),
        this.prices.list(),
        this.stockService.get(),
        this.purchases.list(EMPTY_PURCHASE_FILTER),
        this.sales.list(EMPTY_SALE_FILTER),
      ]);
      this.monthPurchases.set(monthPurchases);
      this.monthSales.set(monthSales);
      this.weekPurchases.set(weekPurchases);
      this.weekSales.set(weekSales);
      this.priceHistory.set(prices);
      this.stock.set(stock);
      this.lastPurchase.set(recentPurchases[0] ?? null);
      this.lastSale.set(recentSales[0] ?? null);
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.loading.set(false);
    }
  }

  protected summary(c: Purchase) {
    return summarizePurchase(c);
  }

  protected abs(n: number): number {
    return Math.abs(n);
  }

  private sparkline(values: readonly number[]): string {
    if (values.length < 2) return '';
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || 1;
    return values
      .map(
        (v, i) =>
          `${i === 0 ? 'M' : 'L'}${((i / (values.length - 1)) * 100).toFixed(1)},${(28 - ((v - min) / range) * 24).toFixed(1)}`,
      )
      .join(' ');
  }
}
