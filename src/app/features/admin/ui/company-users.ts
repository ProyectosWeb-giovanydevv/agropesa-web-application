import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ToastService } from '../../../core/ui/toast.service';
import { RelativeDatePipe } from '../../../shared/pipes/relative-date.pipe';
import { Icon } from '../../../shared/ui/icon';
import { AdminStore } from '../application/admin.store';
import { AdminRepository, AdminUser } from '../domain/admin';
import { ActionDialog } from './action-dialog';
import { PasswordDialog } from './password-dialog';

/** Users of a company: add, reset the password, deactivate and activate. */
@Component({
  selector: 'app-company-users',
  imports: [ReactiveFormsModule, RelativeDatePipe, Icon, ActionDialog, PasswordDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './company-users.html',
})
export class CompanyUsers {
  private readonly repo = inject(AdminRepository);
  private readonly store = inject(AdminStore);
  private readonly toast = inject(ToastService);
  private readonly formDialog = viewChild.required<ElementRef<HTMLDialogElement>>('formDialog');
  private readonly action = viewChild.required(ActionDialog);
  private readonly password = viewChild.required(PasswordDialog);

  readonly companyId = input.required<string>();
  protected readonly users = signal<readonly AdminUser[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(80)]],
    email: ['', [Validators.required, Validators.email]],
  });

  constructor() {
    effect(() => {
      const id = this.companyId();
      untracked(() => void this.load(id));
    });
  }

  protected openForm(): void {
    this.form.reset();
    this.formDialog().nativeElement.showModal();
  }

  protected closeForm(): void {
    this.formDialog().nativeElement.close();
  }

  protected async add(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { name, email } = this.form.getRawValue();
    this.saving.set(true);
    try {
      const created = await this.repo.addUser(this.companyId(), {
        name: name.trim(),
        email: email.trim(),
      });
      this.closeForm();
      this.users.update((list) => [...list, created.user]);
      this.toast.success(`${created.user.name} fue agregado.`);
      this.password().show(created);
      void this.store.refresh();
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.saving.set(false);
    }
  }

  protected async resetPassword(user: AdminUser): Promise<void> {
    const answer = await this.action().ask({
      title: 'Restablecer contraseña',
      message: `La contraseña actual de ${user.name} dejará de funcionar y recibirás una temporal para entregarle.`,
      confirmLabel: 'Restablecer',
    });
    if (!answer) return;
    try {
      const result = await this.repo.resetPassword(user.id);
      this.replace(result.user);
      this.password().show(result);
    } catch (e) {
      this.toast.error(e);
    }
  }

  protected async changeStatus(user: AdminUser): Promise<void> {
    const answer = await this.action().ask(
      user.active
        ? {
            title: 'Desactivar usuario',
            message: `${user.name} perderá el acceso de inmediato. Puedes activarlo otra vez cuando quieras.`,
            confirmLabel: 'Desactivar',
            danger: true,
          }
        : {
            title: 'Activar usuario',
            message: `${user.name} podrá ingresar otra vez.`,
            confirmLabel: 'Activar',
          },
    );
    if (!answer) return;
    try {
      this.replace(await this.repo.changeUserStatus(user.id, !user.active));
      this.toast.success(`${user.name} fue ${user.active ? 'desactivado' : 'activado'}.`);
    } catch (e) {
      this.toast.error(e);
    }
  }

  private replace(user: AdminUser): void {
    this.users.update((list) => list.map((u) => (u.id === user.id ? user : u)));
  }

  private async load(companyId: string): Promise<void> {
    this.loading.set(true);
    this.users.set([]);
    try {
      const users = await this.repo.users(companyId);
      // Another company may have been chosen while this one was loading.
      if (companyId === this.companyId()) this.users.set(users);
    } catch (e) {
      this.toast.error(e);
    } finally {
      if (companyId === this.companyId()) this.loading.set(false);
    }
  }
}
