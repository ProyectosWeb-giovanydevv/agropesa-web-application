import { Directive, effect, inject, signal, untracked } from '@angular/core';
import { CompanyStatus } from '../../../core/auth/auth.models';
import { Page } from '../../../core/http/pagination';
import { ToastService } from '../../../core/ui/toast.service';
import { CompanyActions } from '../application/company-actions';
import { AdminCompany, AdminRepository } from '../domain/admin';

const PAGE_SIZE = 20;

/** Search, status filter and pages shared by the screens that list companies. */
@Directive()
export abstract class CompanyList {
  private readonly repo = inject(AdminRepository);
  private readonly toast = inject(ToastService);
  protected readonly actions = inject(CompanyActions);

  protected readonly text = signal('');
  protected readonly status = signal<CompanyStatus | null>(null);
  protected readonly loading = signal(true);
  protected readonly page = signal<Page<AdminCompany> | null>(null);
  /** Number of the last request: answers to earlier ones are dropped. */
  private request = 0;

  constructor() {
    // Any change of the search or the filter goes back to the first page.
    effect(() => {
      this.text();
      this.status();
      untracked(() => void this.load(0));
    });
  }

  protected async load(page: number): Promise<void> {
    const request = ++this.request;
    this.loading.set(true);
    try {
      const query = { status: this.status(), text: this.text(), size: PAGE_SIZE };
      let result = await this.repo.companies({ ...query, page });
      // The last row of the last page may have just left the list.
      if (result.content.length === 0 && page > 0) {
        result = await this.repo.companies({ ...query, page: page - 1 });
      }
      if (request === this.request) this.page.set(result);
    } catch (e) {
      if (request === this.request) this.toast.error(e);
    } finally {
      if (request === this.request) this.loading.set(false);
    }
  }

  /** Runs an action over a company and, when it was applied, reads the current page again. */
  protected async apply(action: Promise<AdminCompany | null>): Promise<void> {
    if (await action) await this.load(this.page()?.page ?? 0);
  }
}
