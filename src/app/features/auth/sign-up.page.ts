import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { APP_INFO } from '../../core/app-info';
import { AuthStore } from '../../core/auth/auth.store';
import { ToastService } from '../../core/ui/toast.service';
import { normalizeText } from '../../shared/domain/partner';
import { newPasswordValidators, rucValidator } from '../../shared/ui/validators';
import { BrandLogo } from '../../shared/ui/brand-logo';
import { LegalLinks } from '../../shared/ui/legal-links';
import { GoogleSignIn } from './google-sign-in';

/**
 * Sign-up screen for the administrator and their company (business name, RUC and phone). The logo is
 * uploaded later in "My company": the account has no session until it is approved.
 */
@Component({
  selector: 'app-sign-up-page',
  imports: [ReactiveFormsModule, RouterLink, BrandLogo, GoogleSignIn, LegalLinks],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './auth.scss',
  templateUrl: './sign-up.page.html',
})
export class SignUpPage {
  private readonly auth = inject(AuthStore);
  private readonly toast = inject(ToastService);
  protected readonly app = APP_INFO;
  protected readonly sending = signal(false);

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(80)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', newPasswordValidators],
    legalName: ['', [Validators.required, Validators.maxLength(120)]],
    ruc: ['', [rucValidator]],
    phone: ['', [Validators.pattern(/^[0-9 +]{6,15}$/)]],
    acceptTerms: [false, [Validators.requiredTrue]],
  });

  protected async register(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.sending.set(true);
    try {
      await this.auth.register({
        name: v.name.trim(),
        email: v.email.trim(),
        password: v.password,
        acceptTerms: v.acceptTerms,
        company: {
          legalName: v.legalName.trim(),
          ruc: normalizeText(v.ruc),
          phone: normalizeText(v.phone),
        },
      });
      await this.auth.enter();
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.sending.set(false);
    }
  }
}
