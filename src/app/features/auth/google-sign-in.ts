import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthStore } from '../../core/auth/auth.store';
import { toAppError } from '../../core/http/api-error';
import { ToastService } from '../../core/ui/toast.service';
import { GoogleButton } from './google-button';

/**
 * Google sign-in, shared by login and sign-up. When the Google account is new and the legal texts
 * were not accepted yet, it asks for the acceptance in a dialog and sends the request again.
 */
@Component({
  selector: 'app-google-sign-in',
  imports: [RouterLink, GoogleButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-google-button (token)="signIn($event, acceptTerms())" />

    <dialog #dialog class="modal modal--sm" aria-labelledby="google-terms-title">
      <div class="modal__header"><h2 id="google-terms-title">Crea tu cuenta</h2></div>
      <div class="modal__body">
        <p class="intro">Tu cuenta de Google aún no está registrada. Para crearla:</p>
        <label class="check check--top">
          <input
            type="checkbox"
            [checked]="accepted()"
            (change)="accepted.set($any($event.target).checked)"
          />
          <span>
            Acepto los
            <a routerLink="/terms" target="_blank">Términos y Condiciones</a> y la
            <a routerLink="/privacy" target="_blank">Política de Privacidad</a>
          </span>
        </label>
      </div>
      <div class="modal__footer">
        <button type="button" class="btn btn--secondary" (click)="close()">Cancelar</button>
        <button
          type="button"
          class="btn btn--primary"
          [disabled]="!accepted() || sending()"
          (click)="createAccount()"
        >
          Crear cuenta
        </button>
      </div>
    </dialog>
  `,
  styles: `
    .intro {
      margin: 0 0 14px;
    }
  `,
})
export class GoogleSignIn {
  private readonly auth = inject(AuthStore);
  private readonly toast = inject(ToastService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  /** Whether the legal texts are already accepted in the form around the button. */
  readonly acceptTerms = input(false);
  protected readonly accepted = signal(false);
  protected readonly sending = signal(false);
  private idToken = '';

  protected async signIn(idToken: string, acceptTerms: boolean): Promise<void> {
    this.sending.set(true);
    try {
      await this.auth.loginWithGoogle(idToken, acceptTerms);
      this.close();
      await this.auth.enter();
    } catch (e) {
      if (toAppError(e).code === 'TERMS_NOT_ACCEPTED' && !acceptTerms) {
        this.idToken = idToken;
        this.accepted.set(false);
        this.dialog().nativeElement.showModal();
      } else {
        this.close();
        this.toast.error(e);
      }
    } finally {
      this.sending.set(false);
    }
  }

  protected async createAccount(): Promise<void> {
    await this.signIn(this.idToken, true);
  }

  protected close(): void {
    const dialog = this.dialog().nativeElement;
    if (dialog.open) dialog.close();
  }
}
