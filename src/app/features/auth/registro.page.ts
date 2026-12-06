import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { APP_INFO } from '../../core/app-info';
import { AuthStore } from '../../core/auth/auth.store';
import { ToastService } from '../../core/ui/toast.service';
import { normalizarTexto } from '../../shared/domain/contacto';
import { leerLogo } from '../../shared/ui/imagen';
import { rucValidator } from '../../shared/ui/validadores';
import { LogoMarca } from '../../shared/ui/logo-marca';
import { GoogleButton } from './google-button';

@Component({
  selector: 'app-registro-page',
  imports: [ReactiveFormsModule, RouterLink, LogoMarca, GoogleButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './auth.scss',
  templateUrl: './registro.page.html',
})
export class RegistroPage {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  protected readonly app = APP_INFO;
  protected readonly enviando = signal(false);
  protected readonly logo = signal<string | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    nombre: ['', [Validators.required, Validators.maxLength(80)]],
    email: ['', [Validators.required, Validators.email]],
    password: [
      '',
      [
        Validators.required,
        Validators.minLength(8),
        Validators.maxLength(100),
        // Lo exige el backend: al menos una letra y un número.
        Validators.pattern(/^(?=.*[A-Za-zÁÉÍÓÚáéíóúÑñ])(?=.*\d).+$/),
      ],
    ],
    razonSocial: ['', [Validators.required, Validators.maxLength(120)]],
    ruc: ['', [rucValidator]],
    telefono: ['', [Validators.pattern(/^[0-9 +]{6,15}$/)]],
  });

  protected async elegirLogo(evento: Event): Promise<void> {
    const archivo = (evento.target as HTMLInputElement).files?.[0];
    if (!archivo) return;
    try {
      this.logo.set(await leerLogo(archivo));
    } catch (e) {
      this.toast.error(e);
    }
  }

  protected async registrar(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.enviando.set(true);
    try {
      await this.auth.registrar({
        nombre: v.nombre.trim(),
        email: v.email.trim(),
        password: v.password,
        empresa: {
          razonSocial: v.razonSocial.trim(),
          ruc: normalizarTexto(v.ruc),
          telefono: normalizarTexto(v.telefono),
          logo: this.logo(),
        },
      });
      this.toast.exito('¡Cuenta creada! Bienvenido.');
      await this.router.navigate(['/inicio']);
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.enviando.set(false);
    }
  }

  protected async conGoogle(idToken: string): Promise<void> {
    try {
      await this.auth.loginConGoogle(idToken);
      await this.router.navigate(['/empresa']);
      this.toast.info('Completa los datos de tu empresa para los reportes.');
    } catch (e) {
      this.toast.error(e);
    }
  }
}
