import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { SUPPORT_WHATSAPP, whatsappUrl } from '../../core/app-info';
import { AuthStore } from '../../core/auth/auth.store';
import { Icon } from '../../shared/ui/icon';
import { LegalLinks } from '../../shared/ui/legal-links';

/** Full screen for an account under review, suspended or rejected, with the contact to solve it. */
@Component({
  selector: 'app-account-status-page',
  imports: [Icon, LegalLinks],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './account-status.page.html',
  styleUrl: './account-card.scss',
})
export class AccountStatusPage {
  protected readonly auth = inject(AuthStore);
  protected readonly whatsapp = SUPPORT_WHATSAPP;
  protected readonly whatsappLink = whatsappUrl();
  protected readonly pending = computed(() => this.auth.notice()?.status === 'PENDING');
  protected readonly title = computed(() => {
    switch (this.auth.notice()?.status) {
      case 'SUSPENDED':
        return 'Tu cuenta está suspendida';
      case 'REJECTED':
        return 'Tu solicitud fue rechazada';
      default:
        return 'Tu cuenta está en revisión';
    }
  });
  /** Backend explanation as a full sentence. */
  protected readonly detail = computed(() => {
    const text = this.auth.notice()?.detail?.trim() ?? '';
    return text === '' || /[.!?]$/.test(text) ? text : `${text}.`;
  });
}
