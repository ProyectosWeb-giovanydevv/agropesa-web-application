import { Injectable, inject, signal } from '@angular/core';
import { ToastService } from '../../../core/ui/toast.service';
import { AdminRepository, AdminSummary } from '../domain/admin';

/** Counters shared by the menu badge and the summary cards. */
@Injectable({ providedIn: 'root' })
export class AdminStore {
  private readonly repo = inject(AdminRepository);
  private readonly toast = inject(ToastService);
  private readonly _summary = signal<AdminSummary | null>(null);
  readonly summary = this._summary.asReadonly();

  /** Reads the counters again; call it after every action that changes them. */
  async refresh(): Promise<void> {
    try {
      this._summary.set(await this.repo.summary());
    } catch (e) {
      this.toast.error(e);
    }
  }
}
