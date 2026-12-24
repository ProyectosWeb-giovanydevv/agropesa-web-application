import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { endpointUrl } from '../../../core/config/api';
import { AppError } from '../../../core/http/api-error';
import { Page } from '../../../core/http/pagination';
import { delay } from '../../../core/storage/local-db';
import {
  AdminCompany,
  AdminRepository,
  AdminSummary,
  AdminUser,
  CompanyQuery,
  NewUser,
  TemporaryPassword,
} from '../domain/admin';

/** HTTP adapter of {@link AdminRepository}. The JSON of the backend has the shape of the domain. */
@Injectable()
export class AdminHttpRepository extends AdminRepository {
  private readonly http = inject(HttpClient);
  private readonly url = endpointUrl('admin');

  summary(): Promise<AdminSummary> {
    return firstValueFrom(this.http.get<AdminSummary>(`${this.url}/summary`));
  }

  companies(query: CompanyQuery): Promise<Page<AdminCompany>> {
    let params = new HttpParams().set('page', query.page).set('size', query.size);
    if (query.status) params = params.set('status', query.status);
    if (query.text) params = params.set('q', query.text);
    return firstValueFrom(this.http.get<Page<AdminCompany>>(`${this.url}/companies`, { params }));
  }

  company(id: string): Promise<AdminCompany> {
    return firstValueFrom(this.http.get<AdminCompany>(`${this.url}/companies/${id}`));
  }

  approve(id: string): Promise<AdminCompany> {
    return this.post(`companies/${id}/approve`);
  }

  reject(id: string, reason: string): Promise<AdminCompany> {
    return this.post(`companies/${id}/reject`, { reason });
  }

  suspend(id: string, reason: string): Promise<AdminCompany> {
    return this.post(`companies/${id}/suspend`, { reason });
  }

  reactivate(id: string): Promise<AdminCompany> {
    return this.post(`companies/${id}/reactivate`);
  }

  users(companyId: string): Promise<AdminUser[]> {
    return firstValueFrom(this.http.get<AdminUser[]>(`${this.url}/companies/${companyId}/users`));
  }

  addUser(companyId: string, user: NewUser): Promise<TemporaryPassword> {
    return this.post(`companies/${companyId}/users`, user);
  }

  changeUserStatus(userId: string, active: boolean): Promise<AdminUser> {
    return this.post(`users/${userId}/${active ? 'activate' : 'deactivate'}`);
  }

  resetPassword(userId: string): Promise<TemporaryPassword> {
    return this.post(`users/${userId}/reset-password`);
  }

  private post<T>(path: string, body: unknown = null): Promise<T> {
    const response: Observable<T> = this.http.post<T>(`${this.url}/${path}`, body);
    return firstValueFrom(response);
  }
}

/**
 * Demo adapter of {@link AdminRepository}. The administration only works with the real backend: here
 * there is nothing to list and every action is refused.
 */
@Injectable()
export class AdminMockRepository extends AdminRepository {
  summary(): Promise<AdminSummary> {
    return delay({ pendingCompanies: 0, activeCompanies: 0, suspendedCompanies: 0, users: 0 });
  }

  companies({ page, size }: CompanyQuery): Promise<Page<AdminCompany>> {
    return delay({ content: [], page, size, totalElements: 0, totalPages: 0 });
  }

  users(): Promise<AdminUser[]> {
    return delay([]);
  }

  company = unavailable;
  approve = unavailable;
  reject = unavailable;
  suspend = unavailable;
  reactivate = unavailable;
  addUser = unavailable;
  changeUserStatus = unavailable;
  resetPassword = unavailable;
}

function unavailable(): Promise<never> {
  return Promise.reject(
    new AppError('La administración no está disponible en modo demo.', 'DEMO_MODE'),
  );
}
