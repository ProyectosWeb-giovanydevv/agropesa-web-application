import { Injectable, inject, signal } from '@angular/core';
import { EMPTY_COMPANY, Company } from './company.models';
import { CompanyRepository } from './company.repository';

/** In-memory company data for the sidebar and the reports. */
@Injectable({ providedIn: 'root' })
export class CompanyStore {
  private readonly repo = inject(CompanyRepository);
  private readonly _company = signal<Company>(EMPTY_COMPANY);
  private loaded = false;
  private inFlight: Promise<Company> | null = null;
  readonly company = this._company.asReadonly();

  /** Loads only once (and shares the request if several screens ask at the same time). */
  load(force = false): Promise<Company> {
    if (this.loaded && !force) return Promise.resolve(this._company());
    this.inFlight ??= this.repo
      .get()
      .then((e) => {
        this._company.set(e);
        this.loaded = true;
        return e;
      })
      // On failure the default data is used; the My company screen will show the error.
      .catch(() => this._company())
      .finally(() => (this.inFlight = null));
    return this.inFlight;
  }

  /** Forgets the company of the previous session, so it is loaded again. */
  reset(): void {
    this._company.set(EMPTY_COMPANY);
    this.loaded = false;
    this.inFlight = null;
  }

  async save(company: Company): Promise<void> {
    this._company.set(await this.repo.save(company));
    this.loaded = true;
  }
}
