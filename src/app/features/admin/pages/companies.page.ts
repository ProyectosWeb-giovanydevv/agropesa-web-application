import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CompanyStatus } from '../../../core/auth/auth.models';
import { RelativeDatePipe } from '../../../shared/pipes/relative-date.pipe';
import { ShortDatePipe } from '../../../shared/pipes/short-date.pipe';
import { Pagination } from '../../../shared/ui/pagination';
import { ActionDialog } from '../ui/action-dialog';
import { AdminOverview } from '../ui/admin-overview';
import { StatusBadge } from '../ui/status-badge';
import { CompanyList } from './company-list';

/** Client companies, filtered by status. */
@Component({
  selector: 'app-companies-page',
  imports: [
    RouterLink,
    RelativeDatePipe,
    ShortDatePipe,
    Pagination,
    ActionDialog,
    AdminOverview,
    StatusBadge,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './companies.page.html',
})
export class CompaniesPage extends CompanyList {
  protected readonly filters: readonly {
    readonly label: string;
    readonly status: CompanyStatus | null;
  }[] = [
    { label: 'Todas', status: null },
    { label: 'Activas', status: 'ACTIVE' },
    { label: 'Suspendidas', status: 'SUSPENDED' },
    { label: 'Rechazadas', status: 'REJECTED' },
  ];
}
