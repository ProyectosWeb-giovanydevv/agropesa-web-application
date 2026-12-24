import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { APP_INFO } from '../../core/app-info';
import { TERMS_VERSION } from '../../core/legal/legal-info';
import { formatLongDate } from '../../shared/domain/dates';
import { BrandLogo } from '../../shared/ui/brand-logo';
import { LegalBlock, LegalItem } from './legal-document';
import { PRIVACY } from './privacy.content';
import { TERMS } from './terms.content';

/** Public page with the Terms and Conditions or the Privacy Policy, according to the route. */
@Component({
  selector: 'app-legal-page',
  imports: [RouterLink, BrandLogo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './legal.page.html',
  styleUrl: './legal.page.scss',
})
export class LegalPage {
  /** Comes from the route `data` (withComponentInputBinding). */
  readonly text = input<'terms' | 'privacy'>('terms');
  protected readonly document = computed(() => (this.text() === 'terms' ? TERMS : PRIVACY));
  protected readonly app = APP_INFO;
  protected readonly updatedAt = formatLongDate(TERMS_VERSION);

  /** Items of a list block, or null when the block is a paragraph. */
  protected itemsOf(block: LegalBlock): readonly LegalItem[] | null {
    return typeof block === 'string' ? null : block;
  }
}
