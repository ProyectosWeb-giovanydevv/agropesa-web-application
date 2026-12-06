import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ToastService } from '../../core/ui/toast.service';
import { Partner, PartnerData, normalizeText } from '../../shared/domain/partner';
import { DateTimePipe } from '../../shared/pipes/date-time.pipe';
import { Icon } from '../../shared/ui/icon';
import { documentValidator } from '../../shared/ui/validators';
import { SupplierRepository } from '../purchases/domain/supplier';
import { BuyerRepository, BuyerType } from '../sales/domain/buyer';

type PartnerContext = 'suppliers' | 'buyers' | 'factories';

interface Config {
  readonly title: string;
  readonly singular: string;
  /** Button label with the right Spanish gender («Nuevo proveedor», «Nueva fábrica»). */
  readonly newLabel: string;
  /** Empty-state text («Registra tu primer proveedor.», «Registra tu primera fábrica.»). */
  readonly firstLabel: string;
  /** Toast after registering («Proveedor registrado.», «Fábrica registrada.»). */
  readonly registeredLabel: string;
  readonly description: string;
  readonly type: BuyerType | null;
}

const CONFIG: Record<PartnerContext, Config> = {
  suppliers: {
    title: 'Proveedores',
    singular: 'proveedor',
    newLabel: 'Nuevo proveedor',
    firstLabel: 'Registra tu primer proveedor.',
    registeredLabel: 'Proveedor registrado.',
    description: 'Agricultores que te venden la fruta. Da de baja a quien ya no te vende.',
    type: null,
  },
  buyers: {
    title: 'Compradores',
    singular: 'comprador',
    newLabel: 'Nuevo comprador',
    firstLabel: 'Registra tu primer comprador.',
    registeredLabel: 'Comprador registrado.',
    description: 'Comerciantes y mercados a los que vendes la primera.',
    type: 'MERCHANT',
  },
  factories: {
    title: 'Fábricas',
    singular: 'fábrica',
    newLabel: 'Nueva fábrica',
    firstLabel: 'Registra tu primera fábrica.',
    registeredLabel: 'Fábrica registrada.',
    description: 'Fábricas a las que vendes la pasa.',
    type: 'FACTORY',
  },
};

/** Management of suppliers, buyers and factories (same screen, different context). */
@Component({
  selector: 'app-partners-page',
  imports: [ReactiveFormsModule, DateTimePipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './partners.page.html',
})
export class PartnersPage implements OnInit {
  private readonly suppliers = inject(SupplierRepository);
  private readonly buyers = inject(BuyerRepository);
  private readonly toast = inject(ToastService);

  /** Comes from the route `data` (withComponentInputBinding). */
  readonly context = input<PartnerContext>('suppliers');
  protected readonly config = computed(() => CONFIG[this.context()]);

  protected readonly list = signal<Partner[]>([]);
  protected readonly view = signal<'active' | 'inactive'>('active');
  protected readonly query = signal('');
  protected readonly editing = signal<Partner | null>(null);
  protected readonly formVisible = signal(false);
  protected readonly saving = signal(false);

  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.list().filter(
      (c) =>
        c.active === (this.view() === 'active') &&
        (!q || c.name.toLowerCase().includes(q) || (c.document ?? '').includes(q)),
    );
  });
  protected readonly activeCount = computed(() => this.list().filter((c) => c.active).length);
  protected readonly inactiveCount = computed(() => this.list().filter((c) => !c.active).length);

  protected readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(120)],
    }),
    document: new FormControl('', { nonNullable: true, validators: [documentValidator] }),
    phone: new FormControl('', {
      nonNullable: true,
      validators: [Validators.pattern(/^[0-9 +]{6,15}$/)],
    }),
    address: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(200)] }),
  });

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  protected created(): void {
    this.editing.set(null);
    this.form.reset();
    this.formVisible.set(true);
  }

  protected edit(c: Partner): void {
    this.editing.set(c);
    this.form.setValue({
      name: c.name,
      document: c.document ?? '',
      phone: c.phone ?? '',
      address: c.address ?? '',
    });
    this.formVisible.set(true);
  }

  protected cancel(): void {
    this.formVisible.set(false);
    this.editing.set(null);
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const data: PartnerData = {
      name: v.name.trim(),
      document: normalizeText(v.document),
      phone: normalizeText(v.phone),
      address: normalizeText(v.address),
    };
    const current = this.editing();
    this.saving.set(true);
    try {
      const type = this.config().type;
      if (type === null) {
        if (current) await this.suppliers.update(current.id, data);
        else await this.suppliers.create(data);
      } else {
        if (current) await this.buyers.update(current.id, { ...data, type });
        else await this.buyers.create({ ...data, type });
      }
      this.toast.success(current ? 'Cambios guardados.' : this.config().registeredLabel);
      this.cancel();
      await this.load();
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.saving.set(false);
    }
  }

  protected async changeStatus(c: Partner): Promise<void> {
    const action = c.active ? 'dar de baja' : 'reactivar';
    if (
      c.active &&
      !confirm(`¿Seguro que quieres ${action} a ${c.name}? Su historial se conserva.`)
    )
      return;
    try {
      if (this.config().type === null) await this.suppliers.changeStatus(c.id, !c.active);
      else await this.buyers.changeStatus(c.id, !c.active);
      this.toast.success(c.active ? `${c.name} dado de baja.` : `${c.name} reactivado.`);
      await this.load();
    } catch (e) {
      this.toast.error(e);
    }
  }

  private async load(): Promise<void> {
    try {
      const type = this.config().type;
      if (type === null) this.list.set(await this.suppliers.list());
      else this.list.set((await this.buyers.list()).filter((c) => c.type === type));
    } catch (e) {
      this.toast.error(e);
    }
  }
}
