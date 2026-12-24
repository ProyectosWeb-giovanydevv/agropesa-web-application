import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RelativeDatePipe } from '../../../shared/pipes/relative-date.pipe';
import { Pagination } from '../../../shared/ui/pagination';
import { ActionDialog } from '../ui/action-dialog';
import { AdminOverview } from '../ui/admin-overview';
import { CompanyList } from './company-list';

/** Sign-up requests that wait for approval. */
@Component({
  selector: 'app-requests-page',
  imports: [RelativeDatePipe, Pagination, ActionDialog, AdminOverview],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './requests.page.html',
})
export class RequestsPage extends CompanyList {
  constructor() {
    super();
    this.status.set('PENDING');
  }
}
