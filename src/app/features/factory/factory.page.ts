import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../core/ui/toast.service';
import { sum } from '../../shared/domain/numbers';
import { DateTimePipe } from '../../shared/pipes/date-time.pipe';
import { KgPipe } from '../../shared/pipes/kg.pipe';
import { SolesPipe } from '../../shared/pipes/soles.pipe';
import { Icon } from '../../shared/ui/icon';
import {
  Sale,
  carriedOverKg,
  daysStored,
  shrinkageKg,
  shrinkagePercentage,
} from '../sales/domain/sale';
import { FactoryStock, FactoryStockService } from './factory-stock.service';

/** Factory dashboard: stored factory grade, dispatches and accumulated shrinkage. */
@Component({
  selector: 'app-factory-page',
  imports: [RouterLink, KgPipe, SolesPipe, DateTimePipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './factory.page.html',
  styleUrl: './factory.page.scss',
})
export class FactoryPage implements OnInit {
  private readonly service = inject(FactoryStockService);
  private readonly toast = inject(ToastService);

  protected readonly stock = signal<FactoryStock | null>(null);
  protected readonly sales = signal<Sale[]>([]);
  protected readonly shrinkageKg = shrinkageKg;
  protected readonly carriedOverKg = carriedOverKg;
  protected readonly shrinkagePct = shrinkagePercentage;
  protected readonly days = daysStored;

  protected readonly accumulated = computed(() => {
    const d = this.sales().filter((v) => !v.cancelled && v.origin);
    const purchased = sum(d.map((v) => v.origin?.purchasedKilos ?? 0));
    const shrinkage = sum(d.map(shrinkageKg));
    const dayList = d.map(daysStored).filter((x): x is number => x !== null);
    return {
      dispatches: d.length,
      purchased,
      sold: sum(d.map((v) => v.kilos)),
      carriedOver: sum(d.map(carriedOverKg)),
      shrinkage,
      pct: purchased > 0 ? sum([(shrinkage / purchased) * 100]) : 0,
      averageDays: dayList.length
        ? Math.round(dayList.reduce((a, b) => a + b, 0) / dayList.length)
        : null,
    };
  });

  /** Shrinkage % bars of the latest dispatches (most recent on the right). */
  protected readonly bars = computed(() => {
    const d = this.sales()
      .filter((v) => !v.cancelled && v.origin)
      .slice(0, 10)
      .reverse();
    const max = Math.max(5, ...d.map(shrinkagePercentage));
    return d.map((v) => ({
      v,
      pct: shrinkagePercentage(v),
      height: (shrinkagePercentage(v) / max) * 100,
    }));
  });

  async ngOnInit(): Promise<void> {
    try {
      const [stock, sales] = await Promise.all([this.service.get(), this.service.factorySales()]);
      this.stock.set(stock);
      this.sales.set(sales);
    } catch (e) {
      this.toast.error(e);
    }
  }
}
