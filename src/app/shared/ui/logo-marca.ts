import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Isotipo de la app: una maracuyá estilizada. */
@Component({
  selector: 'app-logo-marca',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:inline-flex' },
  template: `
    <svg [attr.width]="tamano()" [attr.height]="tamano()" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M34 6c6-4 14-3 18 1-6 1-11 4-14 9" fill="#3c9343" />
      <circle cx="32" cy="36" r="24" fill="#4f1f70" />
      <circle cx="32" cy="36" r="16" fill="#f6c026" />
      <g fill="#2a0f3d">
        <circle cx="27" cy="31" r="2.2" />
        <circle cx="37" cy="31" r="2.2" />
        <circle cx="32" cy="38" r="2.2" />
        <circle cx="26" cy="42" r="2.2" />
        <circle cx="38" cy="42" r="2.2" />
      </g>
    </svg>
  `,
})
export class LogoMarca {
  readonly tamano = input(36);
}
