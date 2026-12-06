import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CompanyStore } from '../../core/company/company.store';
import { ToastService } from '../../core/ui/toast.service';
import { normalizeText } from '../../shared/domain/partner';
import { readLogo } from '../../shared/ui/image';
import { rucValidator } from '../../shared/ui/validators';

/** "My company" screen: edits the company data and logo printed on reports. */
@Component({
  selector: 'app-company-page',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './company.page.html',
  styles: `
    .logo {
      display: flex;
      gap: 16px;
      align-items: center;
      flex-wrap: wrap;
    }
    .logo img,
    .logo__empty {
      width: 96px;
      height: 96px;
      border-radius: 16px;
      object-fit: contain;
      background: #fff;
      border: 1px dashed var(--gray-300);
      display: grid;
      place-items: center;
      color: var(--gray-500);
    }
  `,
})
export class CompanyPage implements OnInit {
  private readonly store = inject(CompanyStore);
  private readonly toast = inject(ToastService);
  protected readonly logo = signal<string | null>(null);
  protected readonly saving = signal(false);

  protected readonly form = new FormGroup({
    legalName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(120)],
    }),
    ruc: new FormControl('', { nonNullable: true, validators: [rucValidator] }),
    phone: new FormControl('', {
      nonNullable: true,
      validators: [Validators.pattern(/^[0-9 +]{6,15}$/)],
    }),
    address: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(200)] }),
  });

  async ngOnInit(): Promise<void> {
    const e = await this.store.load(true);
    this.form.setValue({
      legalName: e.legalName,
      ruc: e.ruc ?? '',
      phone: e.phone ?? '',
      address: e.address ?? '',
    });
    this.logo.set(e.logo);
  }

  protected async chooseLogo(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      this.logo.set(await readLogo(file));
    } catch (e) {
      this.toast.error(e);
    }
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);
    try {
      await this.store.save({
        legalName: v.legalName.trim(),
        ruc: normalizeText(v.ruc),
        phone: normalizeText(v.phone),
        address: normalizeText(v.address),
        email: null,
        logo: this.logo(),
      });
      this.toast.success('Datos de la empresa guardados.');
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.saving.set(false);
    }
  }
}
