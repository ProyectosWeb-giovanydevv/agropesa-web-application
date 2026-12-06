import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { EmpresaStore } from '../../core/empresa/empresa.store';
import { ToastService } from '../../core/ui/toast.service';
import { normalizarTexto } from '../../shared/domain/contacto';
import { leerLogo } from '../../shared/ui/imagen';
import { rucValidator } from '../../shared/ui/validadores';

@Component({
  selector: 'app-empresa-page',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './empresa.page.html',
  styles: `
    .logo {
      display: flex;
      gap: 16px;
      align-items: center;
      flex-wrap: wrap;
    }
    .logo img,
    .logo__vacio {
      width: 96px;
      height: 96px;
      border-radius: 16px;
      object-fit: contain;
      background: #fff;
      border: 1px dashed var(--gris-300);
      display: grid;
      place-items: center;
      color: var(--gris-500);
    }
  `,
})
export class EmpresaPage implements OnInit {
  private readonly store = inject(EmpresaStore);
  private readonly toast = inject(ToastService);
  protected readonly logo = signal<string | null>(null);
  protected readonly guardando = signal(false);

  protected readonly form = new FormGroup({
    razonSocial: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(120)],
    }),
    ruc: new FormControl('', { nonNullable: true, validators: [rucValidator] }),
    telefono: new FormControl('', {
      nonNullable: true,
      validators: [Validators.pattern(/^[0-9 +]{6,15}$/)],
    }),
    direccion: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(200)] }),
  });

  async ngOnInit(): Promise<void> {
    const e = await this.store.cargar(true);
    this.form.setValue({
      razonSocial: e.razonSocial,
      ruc: e.ruc ?? '',
      telefono: e.telefono ?? '',
      direccion: e.direccion ?? '',
    });
    this.logo.set(e.logo);
  }

  protected async elegirLogo(evento: Event): Promise<void> {
    const archivo = (evento.target as HTMLInputElement).files?.[0];
    if (!archivo) return;
    try {
      this.logo.set(await leerLogo(archivo));
    } catch (e) {
      this.toast.error(e);
    }
  }

  protected async guardar(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.guardando.set(true);
    try {
      await this.store.guardar({
        razonSocial: v.razonSocial.trim(),
        ruc: normalizarTexto(v.ruc),
        telefono: normalizarTexto(v.telefono),
        direccion: normalizarTexto(v.direccion),
        email: null,
        logo: this.logo(),
      });
      this.toast.exito('Datos de la empresa guardados.');
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.guardando.set(false);
    }
  }
}
