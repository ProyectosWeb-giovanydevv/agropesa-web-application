import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { APP_INFO } from '../../core/app-info';
import { AuthStore } from '../../core/auth/auth.store';
import { ToastService } from '../../core/ui/toast.service';
import { normalizeText } from '../../shared/domain/partner';
import { readLogo } from '../../shared/ui/image';
import { rucValidator } from '../../shared/ui/validators';
import { BrandLogo } from '../../shared/ui/brand-logo';
import { GoogleButton } from './google-button';

/** Sign-up screen for the administrator and their company (business name, RUC, phone and logo). */
@Component({
  selector: 'app-sign-up-page',
  imports: [ReactiveFormsModule, RouterLink, BrandLogo, GoogleButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './auth.scss',
  templateUrl: './sign-up.page.html',
})
export class SignUpPage {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  protected readonly app = APP_INFO;
  protected readonly sending = signal(false);
  protected readonly logo = signal<string | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(80)]],
    email: ['', [Validators.required, Validators.email]],
    password: [
      '',
      [
        Validators.required,
        Validators.minLength(8),
        Validators.maxLength(100),
        // Required by the backend: at least one letter and one digit.
        Validators.pattern(/^(?=.*[A-Za-zÁÉÍÓÚáéíóúÑñ])(?=.*\d).+$/),
      ],
    ],
    legalName: ['', [Validators.required, Validators.maxLength(120)]],
    ruc: ['', [rucValidator]],
    phone: ['', [Validators.pattern(/^[0-9 +]{6,15}$/)]],
  });

  protected async chooseLogo(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      this.logo.set(await readLogo(file));
    } catch (e) {
      this.toast.error(e);
    }
  }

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
        company: {
          legalName: v.legalName.trim(),
          ruc: normalizeText(v.ruc),
          phone: normalizeText(v.phone),
          logo: this.logo(),
        },
      });
      this.toast.success('¡Cuenta creada! Bienvenido.');
      await this.router.navigate(['/home']);
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.sending.set(false);
    }
  }

  protected async withGoogle(idToken: string): Promise<void> {
    try {
      await this.auth.loginWithGoogle(idToken);
      await this.router.navigate(['/company']);
      this.toast.info('Completa los datos de tu empresa para los reportes.');
    } catch (e) {
      this.toast.error(e);
    }
  }
}
