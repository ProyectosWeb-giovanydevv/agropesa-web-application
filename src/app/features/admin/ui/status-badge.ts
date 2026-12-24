import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CompanyStatus } from '../../../core/auth/auth.models';

const STATUS: Record<CompanyStatus, { readonly label: string; readonly style: string }> = {
  PENDING: { label: 'Pendiente', style: 'badge--first' },
  ACTIVE: { label: 'Activa', style: 'badge--active' },
  SUSPENDED: { label: 'Suspendida', style: 'badge--cancelled' },
  REJECTED: { label: 'Rechazada', style: 'badge--inactive' },
};

/** Chip with the status of a company. */
@Component({
  selector: 'app-status-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="badge" [class]="view().style">{{ view().label }}</span>`,
})
export class StatusBadge {
  readonly status = input.required<CompanyStatus>();
  protected readonly view = computed(() => STATUS[this.status()]);
}
