import type { CompanyStatus } from '../../../core/auth/auth.models';
import type { Page } from '../../../core/http/pagination';

/** Counters of the administration panel. */
export interface AdminSummary {
  readonly pendingCompanies: number;
  readonly activeCompanies: number;
  readonly suspendedCompanies: number;
  /** Users of every company, without the platform administrator. */
  readonly users: number;
}

/** Client company as the platform administrator sees it. */
export interface AdminCompany {
  readonly id: string;
  readonly name: string;
  readonly ruc: string | null;
  readonly phone: string | null;
  readonly address: string | null;
  readonly profileComplete: boolean;
  /** First user of the company. */
  readonly contactName: string | null;
  readonly contactEmail: string | null;
  readonly usersCount: number;
  /** Last sign-in of any of its users. */
  readonly lastLoginAt: string | null;
  readonly createdAt: string;
  readonly status: CompanyStatus;
  readonly statusReason: string | null;
  readonly statusChangedAt: string | null;
  readonly approvedAt: string | null;
}

/** User of a client company. */
export interface AdminUser {
  readonly id: string;
  readonly companyId: string;
  readonly name: string;
  readonly email: string;
  readonly active: boolean;
  readonly mustChangePassword: boolean;
  readonly googleLinked: boolean;
  readonly createdAt: string;
  readonly lastLoginAt: string | null;
}

/** Password generated for a user. It can only be shown once. */
export interface TemporaryPassword {
  readonly user: AdminUser;
  readonly temporaryPassword: string;
}

/** Filters and page of the company list. */
export interface CompanyQuery {
  readonly status: CompanyStatus | null;
  /** Name, RUC, phone, or name or email of a user. */
  readonly text: string;
  readonly page: number;
  readonly size: number;
}

/** Data of a user added by the administrator. */
export interface NewUser {
  readonly name: string;
  readonly email: string;
}

/** Longest reason of a rejection or a suspension. */
export const MAX_REASON_LENGTH = 300;

/** Port of the platform administration. */
export abstract class AdminRepository {
  abstract summary(): Promise<AdminSummary>;
  abstract companies(query: CompanyQuery): Promise<Page<AdminCompany>>;
  abstract company(id: string): Promise<AdminCompany>;
  abstract approve(id: string): Promise<AdminCompany>;
  abstract reject(id: string, reason: string): Promise<AdminCompany>;
  abstract suspend(id: string, reason: string): Promise<AdminCompany>;
  abstract reactivate(id: string): Promise<AdminCompany>;
  abstract users(companyId: string): Promise<AdminUser[]>;
  abstract addUser(companyId: string, user: NewUser): Promise<TemporaryPassword>;
  abstract changeUserStatus(userId: string, active: boolean): Promise<AdminUser>;
  abstract resetPassword(userId: string): Promise<TemporaryPassword>;
}
