import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../../core/ui/toast.service';
import { DateTimePipe } from '../../../shared/pipes/date-time.pipe';
import { RelativeDatePipe } from '../../../shared/pipes/relative-date.pipe';
import { Icon } from '../../../shared/ui/icon';
import { CompanyActions } from '../application/company-actions';
import { AdminCompany, AdminRepository } from '../domain/admin';
import { ActionDialog } from '../ui/action-dialog';
import { CompanyUsers } from '../ui/company-users';
import { StatusBadge } from '../ui/status-badge';

/** Data, status and users of a company. */
@Component({
  selector: 'app-company-detail-page',
  imports: [
    RouterLink,
    DateTimePipe,
    RelativeDatePipe,
    Icon,
    ActionDialog,
    CompanyUsers,
    StatusBadge,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './company-detail.page.html',
  styles: `
    .title {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 12px;
    }
    .data {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(220px, 100%), 1fr));
      gap: 16px 24px;
      margin: 0;
    }
    .data .wide {
      grid-column: 1 / -1;
    }
    dt {
      font-size: 12px;
      font-weight: 600;
      color: var(--gray-500);
    }
    dd {
      margin: 2px 0 0;
      overflow-wrap: anywhere;
    }
  `,
})
export class CompanyDetailPage {
  private readonly repo = inject(AdminRepository);
  private readonly toast = inject(ToastService);
  protected readonly actions = inject(CompanyActions);

  /** Comes from the route (withComponentInputBinding). */
  readonly id = input.required<string>();
  protected readonly company = signal<AdminCompany | null>(null);
  protected readonly loading = signal(true);

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => void this.load(id));
    });
  }

  protected async apply(action: Promise<AdminCompany | null>): Promise<void> {
    const updated = await action;
    if (updated) this.company.set(updated);
  }

  private async load(id: string): Promise<void> {
    this.loading.set(true);
    try {
      this.company.set(await this.repo.company(id));
    } catch (e) {
      this.company.set(null);
      this.toast.error(e);
    } finally {
      this.loading.set(false);
    }
  }
}
