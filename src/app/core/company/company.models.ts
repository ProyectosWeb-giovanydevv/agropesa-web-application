/** Administrator's company data; printed in the report headers. */
export interface Company {
  readonly legalName: string;
  readonly ruc: string | null;
  readonly phone: string | null;
  readonly address: string | null;
  readonly email: string | null;
  /** Logo as a data URL (png/jpg). Used in the sidebar and in PDF/Excel. */
  readonly logo: string | null;
}

/** Placeholder company data used until the real data is loaded. */
export const EMPTY_COMPANY: Company = {
  legalName: 'Mi empresa',
  ruc: null,
  phone: null,
  address: null,
  email: null,
  logo: null,
};
