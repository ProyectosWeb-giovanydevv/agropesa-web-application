import { ChangeDetectionStrategy, Component, inject, model } from '@angular/core';
import { AdminStore } from '../application/admin.store';

const TYPING_PAUSE_MS = 300;

/** Heading of the lists: title, search box and summary cards. */
@Component({
  selector: 'app-admin-overview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page__header">
      <div>
        <h1 class="page__title">Panel de administración</h1>
        <p class="page__subtitle">Aprueba nuevas empresas y controla quién usa AgroPesa.</p>
      </div>
      <label class="field search">
        <span>Buscar empresa, RUC o correo</span>
        <input
          class="input"
          type="search"
          placeholder="Escribe para buscar"
          [value]="text()"
          (input)="type($any($event.target).value)"
        />
      </label>
    </div>

    <section class="summary" aria-label="Resumen">
      <div class="card">
        <span>Solicitudes pendientes</span>
        <strong class="pending">{{ store.summary()?.pendingCompanies ?? '—' }}</strong>
      </div>
      <div class="card">
        <span>Empresas activas</span>
        <strong class="active">{{ store.summary()?.activeCompanies ?? '—' }}</strong>
      </div>
      <div class="card">
        <span>Usuarios</span>
        <strong>{{ store.summary()?.users ?? '—' }}</strong>
      </div>
      <div class="card">
        <span>Suspendidas</span>
        <strong class="suspended">{{ store.summary()?.suspendedCompanies ?? '—' }}</strong>
      </div>
    </section>
  `,
  styles: `
    :host {
      display: block;
      margin-bottom: 16px;
    }
    .search {
      width: min(300px, 100%);
    }
    .summary {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 16px;
    }
    .summary .card {
      display: grid;
      align-content: space-between;
      gap: 6px;
      margin: 0;
      padding: 18px;
    }
    .summary span {
      font-size: 13px;
      color: var(--gray-500);
    }
    .summary strong {
      font-size: 30px;
      line-height: 1.1;
      font-variant-numeric: tabular-nums;
    }
    .pending {
      color: #8a5a00;
    }
    .active {
      color: var(--green-700);
    }
    .suspended {
      color: var(--red-600);
    }
    @media (max-width: 760px) {
      .summary {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `,
})
export class AdminOverview {
  protected readonly store = inject(AdminStore);
  /** Search text; it changes when the user stops typing. */
  readonly text = model('');
  private timer: ReturnType<typeof setTimeout> | undefined;

  protected type(value: string): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.text.set(value.trim()), TYPING_PAUSE_MS);
  }
}
