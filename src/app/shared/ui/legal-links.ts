import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Small footer with the links to the legal pages. They open in a new tab to keep the current form. */
@Component({
  selector: 'app-legal-links',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="legal-links" aria-label="Información legal">
      <a routerLink="/terms" target="_blank">Términos y Condiciones</a>
      <span aria-hidden="true">·</span>
      <a routerLink="/privacy" target="_blank">Política de Privacidad</a>
    </nav>
  `,
  styles: `
    :host {
      display: block;
    }
    .legal-links {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 4px 8px;
      font-size: 12px;
      color: var(--gray-500);
    }
    .legal-links a {
      color: inherit;
    }
    .legal-links a:hover {
      color: var(--purple-700);
    }
  `,
})
export class LegalLinks {}
