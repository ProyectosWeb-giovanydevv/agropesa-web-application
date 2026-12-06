import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from './toast.service';

@Component({
  selector: 'app-toast-container',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="toasts" aria-live="polite">
      @for (t of servicio.toasts(); track t.id) {
        <div class="toast" [class]="'toast toast--' + t.tipo" role="status">
          <span>{{ t.mensaje }}</span>
          <button
            type="button"
            class="toast__cerrar"
            (click)="servicio.cerrar(t.id)"
            aria-label="Cerrar"
          >
            ×
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .toasts {
      position: fixed;
      right: 16px;
      bottom: 16px;
      display: grid;
      gap: 8px;
      z-index: 1000;
      max-width: min(380px, calc(100vw - 32px));
    }
    .toast {
      display: flex;
      gap: 12px;
      align-items: flex-start;
      justify-content: space-between;
      padding: 12px 14px;
      border-radius: 12px;
      color: #fff;
      box-shadow: var(--sombra-2);
      font-size: 14px;
      animation: entrar 0.2s ease-out;
    }
    .toast--exito {
      background: var(--verde-700);
    }
    .toast--error {
      background: var(--rojo-600);
    }
    .toast--info {
      background: var(--morado-700);
    }
    .toast__cerrar {
      background: none;
      border: 0;
      color: inherit;
      font-size: 18px;
      line-height: 1;
      cursor: pointer;
    }
    @keyframes entrar {
      from {
        transform: translateY(8px);
        opacity: 0;
      }
    }
  `,
})
export class ToastContainer {
  protected readonly servicio = inject(ToastService);
}
