import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { ToastService } from '../../../core/ui/toast.service';
import { AdminCompany, AdminRepository } from '../domain/admin';
import { CompanyUsers } from '../ui/company-users';

const PAGE_SIZE = 200;

/** Users of the company chosen in a selector. The choice is kept in the URL. */
@Component({
  selector: 'app-users-page',
  imports: [CompanyUsers],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page__header">
        <div>
          <h1 class="page__title">Usuarios</h1>
          <p class="page__subtitle">Elige una empresa para ver y administrar sus usuarios.</p>
        </div>
        <label class="field selector">
          <span>Empresa</span>
          <select class="input" (change)="choose($any($event.target).value)">
            <option value="" [selected]="!selected()">Elige una empresa</option>
            @for (c of companies(); track c.id) {
              <option [value]="c.id" [selected]="c.id === selected()">{{ c.name }}</option>
            }
          </select>
        </label>
      </div>
      @if (selected(); as id) {
        <app-company-users [companyId]="id" />
      } @else {
        <div class="card empty">
          <strong>Ninguna empresa elegida</strong>Sus usuarios aparecerán aquí.
        </div>
      }
    </div>
  `,
  styles: `
    .selector {
      width: min(320px, 100%);
    }
  `,
})
export class UsersPage implements OnInit {
  private readonly repo = inject(AdminRepository);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  /** `?company=` of the URL (withComponentInputBinding). */
  readonly company = input<string>();
  protected readonly selected = computed(() => this.company() ?? '');
  protected readonly companies = signal<readonly AdminCompany[]>([]);

  async ngOnInit(): Promise<void> {
    try {
      this.companies.set(byName(await this.allCompanies()));
    } catch (e) {
      this.toast.error(e);
    }
  }

  protected choose(id: string): void {
    void this.router.navigate([], { queryParams: { company: id || null } });
  }

  private async allCompanies(): Promise<AdminCompany[]> {
    const list: AdminCompany[] = [];
    let totalPages = 1;
    for (let page = 0; page < totalPages; page++) {
      const result = await this.repo.companies({ status: null, text: '', page, size: PAGE_SIZE });
      list.push(...result.content);
      totalPages = result.totalPages;
    }
    return list;
  }
}

function byName(companies: readonly AdminCompany[]): AdminCompany[] {
  return [...companies].sort((a, b) => a.name.localeCompare(b.name, 'es'));
}
