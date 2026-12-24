import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { APP_INFO } from '../../core/app-info';
import { AuthStore } from '../../core/auth/auth.store';
import { ToastService } from '../../core/ui/toast.service';
import { BrandLogo } from '../../shared/ui/brand-logo';
import { LegalLinks } from '../../shared/ui/legal-links';
import { GoogleSignIn } from './google-sign-in';

/** Login screen: e-mail/password or Google sign-in. */
@Component({
  selector: 'app-login-page',
  imports: [ReactiveFormsModule, RouterLink, BrandLogo, GoogleSignIn, LegalLinks],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './auth.scss',
  templateUrl: './login.page.html',
})
export class LoginPage {
  private readonly auth = inject(AuthStore);
  private readonly toast = inject(ToastService);
  protected readonly app = APP_INFO;
  protected readonly sending = signal(false);

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  protected async signIn(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.sending.set(true);
    try {
      await this.auth.login(this.form.getRawValue());
      await this.auth.enter();
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.sending.set(false);
    }
  }
}
