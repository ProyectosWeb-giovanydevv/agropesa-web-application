import { Injectable, inject } from '@angular/core';
import { ToastService } from '../../../core/ui/toast.service';
import { AdminCompany, AdminRepository } from '../domain/admin';
import type { ActionDialog } from '../ui/action-dialog';
import { AdminStore } from './admin.store';

/**
 * Status changes of a company, shared by the lists and the detail: ask for confirmation, call the
 * backend, tell the result and refresh the counters. They return the updated company, or null when
 * the administrator cancels or the backend refuses.
 */
@Injectable({ providedIn: 'root' })
export class CompanyActions {
  private readonly repo = inject(AdminRepository);
  private readonly store = inject(AdminStore);
  private readonly toast = inject(ToastService);

  async approve(company: AdminCompany, dialog: ActionDialog): Promise<AdminCompany | null> {
    const answer = await dialog.ask({
      title: 'Aprobar empresa',
      message: `${company.name} podrá ingresar y usar el sistema desde ahora.`,
      confirmLabel: 'Aprobar',
    });
    if (!answer) return null;
    return this.run(() => this.repo.approve(company.id), `${company.name} fue aprobada.`);
  }

  async reject(company: AdminCompany, dialog: ActionDialog): Promise<AdminCompany | null> {
    const answer = await dialog.ask({
      title: 'Rechazar solicitud',
      message: `${company.name} no podrá ingresar y verá este motivo.`,
      confirmLabel: 'Rechazar',
      danger: true,
      askReason: true,
    });
    if (!answer) return null;
    return this.run(
      () => this.repo.reject(company.id, answer.reason),
      `La solicitud de ${company.name} fue rechazada.`,
    );
  }

  async suspend(company: AdminCompany, dialog: ActionDialog): Promise<AdminCompany | null> {
    const answer = await dialog.ask({
      title: 'Suspender empresa',
      message: `Los usuarios de ${company.name} perderán el acceso de inmediato. Sus datos se conservan. El motivo es interno: ellos no lo ven.`,
      confirmLabel: 'Suspender',
      danger: true,
      askReason: true,
    });
    if (!answer) return null;
    return this.run(
      () => this.repo.suspend(company.id, answer.reason),
      `${company.name} fue suspendida.`,
    );
  }

  async reactivate(company: AdminCompany, dialog: ActionDialog): Promise<AdminCompany | null> {
    const answer = await dialog.ask({
      title: 'Reactivar empresa',
      message: `Los usuarios de ${company.name} podrán ingresar otra vez.`,
      confirmLabel: 'Reactivar',
    });
    if (!answer) return null;
    return this.run(() => this.repo.reactivate(company.id), `${company.name} fue reactivada.`);
  }

  private async run(
    action: () => Promise<AdminCompany>,
    message: string,
  ): Promise<AdminCompany | null> {
    try {
      const updated = await action();
      this.toast.success(message);
      void this.store.refresh();
      return updated;
    } catch (e) {
      this.toast.error(e);
      return null;
    }
  }
}
