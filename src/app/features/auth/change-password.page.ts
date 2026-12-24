import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthStore } from '../../core/auth/auth.store';
import { ToastService } from '../../core/ui/toast.service';
import { Icon } from '../../shared/ui/icon';
import { newPasswordValidators } from '../../shared/ui/validators';

/** The confirmation must repeat the new password. */
function matchingPasswords(form: AbstractControl): ValidationErrors | null {
  const { next, confirmation } = form.value as { next: string; confirmation: string };
  return next === confirmation ? null : { mismatch: true };
}

/** Changes the password of the signed-in user. Mandatory after signing in with a temporary one. */
@Component({
  selector: 'app-change-password-page',
  imports: [ReactiveFormsModule, RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './change-password.page.html',
  styleUrl: './account-card.scss',
})
export class ChangePasswordPage {
  protected readonly auth = inject(AuthStore);
  private readonly toast = inject(ToastService);
  protected readonly saving = signal(false);

  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      current: ['', [Validators.required]],
      next: ['', newPasswordValidators],
      confirmation: ['', [Validators.required]],
    },
    { validators: matchingPasswords },
  );

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { current, next } = this.form.getRawValue();
    this.saving.set(true);
    try {
      await this.auth.changePassword(current, next);
      this.toast.success('Contraseña actualizada.');
      await this.auth.enter();
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.saving.set(false);
    }
  }
}
