import { askReason } from '../../../shared/ui/reason-prompt';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CompanyStore } from '../../../core/company/company.store';
import { ToastService } from '../../../core/ui/toast.service';
import { GRADES, Grade, CONTAINERS, Container } from '../../../shared/domain/catalogs';
import { daysAgoIso, todayIso } from '../../../shared/domain/dates';
import { sum } from '../../../shared/domain/numbers';
import { ContainerPipe } from '../../../shared/pipes/labels.pipe';
import { DateTimePipe } from '../../../shared/pipes/date-time.pipe';
import { KgPipe } from '../../../shared/pipes/kg.pipe';
import { SolesPipe } from '../../../shared/pipes/soles.pipe';
import { Icon } from '../../../shared/ui/icon';
import { ReportExporter, Format } from '../../reports/application/report-exporter';
import {
  Purchase,
  PurchaseRepository,
  EMPTY_PURCHASE_FILTER,
  PurchaseFilter,
  PurchaseSummary,
  purchaseLockReason,
  summarizePurchase,
} from '../domain/purchase';
import { Supplier, SupplierRepository } from '../domain/supplier';

interface PurchaseRow {
  readonly purchase: Purchase;
  readonly summary: PurchaseSummary;
}

/** Purchase history with filters, details per grade, settlement export and cancellation. */
@Component({
  selector: 'app-purchase-list-page',
  imports: [FormsModule, RouterLink, SolesPipe, KgPipe, DateTimePipe, ContainerPipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './purchase-list.page.html',
})
export class PurchaseListPage implements OnInit {
  private readonly repo = inject(PurchaseRepository);
  private readonly supplierRepo = inject(SupplierRepository);
  private readonly exporter = inject(ReportExporter);
  private readonly company = inject(CompanyStore);
  private readonly toast = inject(ToastService);
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');

  protected readonly grades = GRADES;
  protected readonly containers = CONTAINERS;
  protected readonly suppliers = signal<Supplier[]>([]);
  protected readonly loading = signal(false);
  protected readonly rows = signal<PurchaseRow[]>([]);
  protected readonly selected = signal<PurchaseRow | null>(null);

  protected supplierId = '';
  protected from = daysAgoIso(30);
  protected to = todayIso();
  protected container: Container | '' = '';
  protected grade: Grade | '' = '';
  protected includeCancelled = false;

  protected readonly totals = computed(() => {
    const f = this.rows().filter((x) => !x.purchase.cancelled);
    return {
      firstGradeKg: sum(f.map((x) => x.summary.first.kilos)),
      factoryKg: sum(f.map((x) => x.summary.factory.kilos)),
      kilos: sum(f.map((x) => x.summary.kilos)),
      total: sum(f.map((x) => x.summary.total)),
    };
  });

  async ngOnInit(): Promise<void> {
    try {
      this.suppliers.set(await this.supplierRepo.list());
    } catch (e) {
      this.toast.error(e);
    }
    await this.search();
  }

  protected filter(): PurchaseFilter {
    return {
      ...EMPTY_PURCHASE_FILTER,
      supplierId: this.supplierId || null,
      from: this.from || null,
      to: this.to || null,
      container: this.container || null,
      grade: this.grade || null,
      includeCancelled: this.includeCancelled,
    };
  }

  protected async search(): Promise<void> {
    this.loading.set(true);
    try {
      const purchases = await this.repo.list(this.filter());
      this.rows.set(
        purchases.map((purchase) => ({ purchase, summary: summarizePurchase(purchase) })),
      );
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.loading.set(false);
    }
  }

  protected async clear(): Promise<void> {
    this.supplierId = '';
    this.from = '';
    this.to = '';
    this.container = '';
    this.grade = '';
    this.includeCancelled = false;
    await this.search();
  }

  protected view(row: PurchaseRow): void {
    this.selected.set(row);
    this.dialog()?.nativeElement.showModal();
  }

  protected close(): void {
    this.dialog()?.nativeElement.close();
  }

  /** Why the purchase can no longer be edited or cancelled (shown instead of the buttons). */
  protected lockReason(purchase: Purchase): string | null {
    return purchaseLockReason(purchase);
  }

  protected weighingsOf(purchase: Purchase, grade: Grade) {
    return purchase.weighings.filter((p) => p.grade === grade);
  }

  protected async settlement(purchase: Purchase, format: Format): Promise<void> {
    try {
      await this.exporter.purchaseReceipt(purchase, await this.company.load(), format);
    } catch (e) {
      this.toast.error(e);
    }
  }

  protected async exportList(format: Format): Promise<void> {
    try {
      const supplierLabel = this.suppliers().find((p) => p.id === this.supplierId)?.name;
      const text = [
        this.from || this.to ? `Del ${this.from || '…'} al ${this.to || '…'}` : 'Todas las fechas',
        supplierLabel ? `Proveedor: ${supplierLabel}` : null,
        this.container ? `Envase: ${this.container}` : null,
      ]
        .filter((x): x is string => !!x)
        .join(' · ');
      const purchases = this.rows()
        .map((f) => f.purchase)
        .filter((c) => !c.cancelled);
      await this.exporter.purchaseReport(purchases, await this.company.load(), text, true, format);
    } catch (e) {
      this.toast.error(e);
    }
  }

  protected async cancel(purchase: Purchase): Promise<void> {
    const reason = askReason(`la compra ${purchase.code}`);
    if (!reason) return;
    try {
      await this.repo.cancel(purchase.id, reason);
      this.toast.success(`Compra ${purchase.code} anulada.`);
      this.close();
      await this.search();
    } catch (e) {
      this.toast.error(e);
    }
  }
}
