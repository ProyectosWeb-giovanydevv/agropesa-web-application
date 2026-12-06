import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { APP_INFO } from '../../core/app-info';
import { AuthStore } from '../../core/auth/auth.store';
import { ToastService } from '../../core/ui/toast.service';
import { BrandLogo } from '../../shared/ui/brand-logo';
import { GoogleButton } from './google-button';

/** Login screen: e-mail/password or Google sign-in. */
@Component({
  selector: 'app-login-page',
  imports: [ReactiveFormsModule, RouterLink, BrandLogo, GoogleButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './auth.scss',
  templateUrl: './login.page.html',
})
export class LoginPage {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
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
    await this.run(() => this.auth.login(this.form.getRawValue()));
  }

  protected async withGoogle(idToken: string): Promise<void> {
    await this.run(() => this.auth.loginWithGoogle(idToken));
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.sending.set(true);
    try {
      await action();
      if (this.auth.profileComplete()) {
        await this.router.navigate(['/home']);
      } else {
        await this.router.navigate(['/company']);
        this.toast.info('Completa los datos de tu empresa para los reportes.');
      }
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.sending.set(false);
    }
  }
}
