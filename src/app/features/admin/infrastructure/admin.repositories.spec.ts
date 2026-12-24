import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { endpointUrl } from '../../../core/config/api';
import { AdminHttpRepository } from './admin.repositories';

describe('AdminHttpRepository', () => {
  let repo: AdminHttpRepository;
  let http: HttpTestingController;
  const url = endpointUrl('admin');

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [AdminHttpRepository, provideHttpClient(), provideHttpClientTesting()],
    });
    repo = TestBed.inject(AdminHttpRepository);
    http = TestBed.inject(HttpTestingController);
  });

  it('sends only the filters in use', () => {
    void repo.companies({ status: 'ACTIVE', text: 'frutos', page: 1, size: 20 });
    http.expectOne(`${url}/companies?page=1&size=20&status=ACTIVE&q=frutos`);
    void repo.companies({ status: null, text: '', page: 0, size: 20 });
    http.expectOne(`${url}/companies?page=0&size=20`);
  });

  it('calls the endpoint of each action', () => {
    void repo.reject('c1', 'Sin datos');
    expect(http.expectOne(`${url}/companies/c1/reject`).request.body).toEqual({
      reason: 'Sin datos',
    });
    void repo.changeUserStatus('u1', false);
    http.expectOne(`${url}/users/u1/deactivate`);
    void repo.changeUserStatus('u1', true);
    http.expectOne(`${url}/users/u1/activate`);
    void repo.resetPassword('u1');
    http.expectOne({ method: 'POST', url: `${url}/users/u1/reset-password` });
  });
});
