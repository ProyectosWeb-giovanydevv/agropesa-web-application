import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { APP_INFO } from '../../core/app-info';
import { AuthStore } from '../../core/auth/auth.store';
import { ToastService } from '../../core/ui/toast.service';
import { LogoMarca } from '../../shared/ui/logo-marca';
import { GoogleButton } from './google-button';

@Component({
  selector: 'app-login-page',
  imports: [ReactiveFormsModule, RouterLink, LogoMarca, GoogleButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './auth.scss',
  templateUrl: './login.page.html',
})
export class LoginPage {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  protected readonly app = APP_INFO;
  protected readonly enviando = signal(false);

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  protected async ingresar(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    await this.ejecutar(() => this.auth.login(this.form.getRawValue()));
  }

  protected async conGoogle(idToken: string): Promise<void> {
    await this.ejecutar(() => this.auth.loginConGoogle(idToken));
  }

  private async ejecutar(accion: () => Promise<void>): Promise<void> {
    this.enviando.set(true);
    try {
      await accion();
      if (this.auth.perfilCompleto()) {
        await this.router.navigate(['/inicio']);
      } else {
        await this.router.navigate(['/empresa']);
        this.toast.info('Completa los datos de tu empresa para los reportes.');
      }
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.enviando.set(false);
    }
  }
}
