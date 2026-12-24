import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ToastService } from '../../../core/ui/toast.service';
import { Icon } from '../../../shared/ui/icon';
import { TemporaryPassword } from '../domain/admin';

/** Shows a temporary password once, with a button to copy it. Closing it forgets the password. */
@Component({
  selector: 'app-password-dialog',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialog
      class="modal modal--sm"
      aria-labelledby="password-dialog-title"
      (cancel)="$event.preventDefault()"
      (close)="data.set(null)"
    >
      @if (data(); as d) {
        <div class="modal__header"><h2 id="password-dialog-title">Contraseña temporal</h2></div>
        <div class="modal__body">
          <p class="user">
            <strong>{{ d.user.name }}</strong><span class="text-muted">{{ d.user.email }}</span>
          </p>
          <div class="password">
            <code>{{ d.temporaryPassword }}</code>
            <button type="button" class="btn btn--secondary btn--sm" (click)="copy()">
              <app-icon [name]="copied() ? 'check' : 'copy'" [size]="15" />
              {{ copied() ? 'Copiada' : 'Copiar' }}
            </button>
          </div>
          <p class="alert">
            Cópiala ahora y entrégala al usuario: no se volverá a mostrar. Deberá cambiarla al
            ingresar.
          </p>
        </div>
        <div class="modal__footer">
          <button type="button" class="btn btn--primary" (click)="close()">Ya la guardé</button>
        </div>
      }
    </dialog>
  `,
  styles: `
    .user {
      display: grid;
      margin: 0 0 14px;
      overflow-wrap: anywhere;
    }
    .password {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 14px;
      border: 1px solid var(--gray-300);
      border-radius: var(--radius-sm);
      background: var(--gray-100);
    }
    code {
      font-size: 18px;
      font-weight: 700;
      letter-spacing: 0.04em;
    }
    .alert {
      margin: 14px 0 0;
    }
  `,
})
export class PasswordDialog {
  private readonly toast = inject(ToastService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly data = signal<TemporaryPassword | null>(null);
  protected readonly copied = signal(false);

  show(data: TemporaryPassword): void {
    this.data.set(data);
    this.copied.set(false);
    this.dialog().nativeElement.showModal();
  }

  protected async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.data()?.temporaryPassword ?? '');
      this.copied.set(true);
    } catch {
      this.toast.error(new Error('No se pudo copiar. Selecciona la contraseña y cópiala a mano.'));
    }
  }

  protected close(): void {
    this.dialog().nativeElement.close();
  }
}
