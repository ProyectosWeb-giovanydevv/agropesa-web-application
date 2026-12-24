import { Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthGateway } from '../../../core/auth/auth.gateway';
import { CompanyStatus } from '../../../core/auth/auth.models';
import { Page } from '../../../core/http/pagination';
import { ToastService } from '../../../core/ui/toast.service';
import { ADMIN_ROUTES } from '../admin.routes';
import {
  AdminCompany,
  AdminRepository,
  AdminSummary,
  AdminUser,
  CompanyQuery,
  NewUser,
  TemporaryPassword,
} from '../domain/admin';

const testCompany = (id: string, name: string, status: CompanyStatus): AdminCompany => ({
  id,
  name,
  ruc: null,
  phone: null,
  address: null,
  profileComplete: true,
  contactName: 'Contacto de prueba',
  contactEmail: `${id}@test.local`,
  usersCount: 1,
  lastLoginAt: null,
  createdAt: '2026-12-01T10:00:00',
  status,
  statusReason: null,
  statusChangedAt: null,
  approvedAt: null,
});

const testUser = (id: string, name: string, googleLinked = false): AdminUser => ({
  id,
  companyId: 'c2',
  name,
  email: `${id}@test.local`,
  active: true,
  mustChangePassword: false,
  googleLinked,
  createdAt: '2026-12-01T10:00:00',
  lastLoginAt: null,
});

/** In-memory administration for the tests. */
@Injectable()
class FakeAdminRepository extends AdminRepository {
  list = [
    testCompany('c1', 'Empresa Pendiente', 'PENDING'),
    testCompany('c2', 'Empresa Activa', 'ACTIVE'),
    testCompany('c3', 'Empresa Suspendida', 'SUSPENDED'),
  ];
  userList = [testUser('u1', 'Usuario Correo'), testUser('u2', 'Usuario Google', true)];
  reason: string | null = null;

  async summary(): Promise<AdminSummary> {
    const count = (s: CompanyStatus) => this.list.filter((c) => c.status === s).length;
    return {
      pendingCompanies: count('PENDING'),
      activeCompanies: count('ACTIVE'),
      suspendedCompanies: count('SUSPENDED'),
      users: this.userList.length,
    };
  }

  async companies({ status, page, size }: CompanyQuery): Promise<Page<AdminCompany>> {
    const content = this.list.filter((c) => !status || c.status === status);
    return { content, page, size, totalElements: content.length, totalPages: 1 };
  }

  async company(id: string): Promise<AdminCompany> {
    return this.list.find((c) => c.id === id)!;
  }

  approve(id: string): Promise<AdminCompany> {
    return this.change(id, 'ACTIVE');
  }

  reject(id: string, reason: string): Promise<AdminCompany> {
    return this.change(id, 'REJECTED', reason);
  }

  suspend(id: string, reason: string): Promise<AdminCompany> {
    return this.change(id, 'SUSPENDED', reason);
  }

  reactivate(id: string): Promise<AdminCompany> {
    return this.change(id, 'ACTIVE');
  }

  async users(): Promise<AdminUser[]> {
    return this.userList;
  }

  async addUser(_companyId: string, { name }: NewUser): Promise<TemporaryPassword> {
    return { user: testUser('u3', name), temporaryPassword: 'Test-Pass-0001' };
  }

  async changeUserStatus(userId: string, active: boolean): Promise<AdminUser> {
    return { ...this.userList.find((u) => u.id === userId)!, active };
  }

  async resetPassword(userId: string): Promise<TemporaryPassword> {
    return {
      user: this.userList.find((u) => u.id === userId)!,
      temporaryPassword: 'Test-Pass-0002',
    };
  }

  private async change(
    id: string,
    status: CompanyStatus,
    reason: string | null = null,
  ): Promise<AdminCompany> {
    this.reason = reason;
    this.list = this.list.map((c) => (c.id === id ? { ...c, status } : c));
    return this.company(id);
  }
}

describe('administration screens', () => {
  let harness: RouterTestingHarness;
  let repo: FakeAdminRepository;

  beforeEach(() => {
    localStorage.clear();
    // jsdom does not implement the modal dialog.
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
      this.dispatchEvent(new Event('close'));
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'admin', children: ADMIN_ROUTES }], withComponentInputBinding()),
        { provide: AdminRepository, useClass: FakeAdminRepository },
        { provide: AuthGateway, useValue: {} },
      ],
    });
    repo = TestBed.inject(AdminRepository) as FakeAdminRepository;
  });

  const root = () => harness.fixture.nativeElement as HTMLElement;
  const row = (text: string) =>
    [...root().querySelectorAll<HTMLElement>('tbody tr')].find((r) =>
      r.textContent?.includes(text),
    );
  const dialog = () => root().querySelector<HTMLDialogElement>('dialog[open]') ?? undefined;
  const badge = () => root().querySelector('.admin-menu__badge')?.textContent?.trim();
  const toasts = () =>
    TestBed.inject(ToastService)
      .toasts()
      .map((t) => t.message);

  async function shows(check: () => unknown): Promise<void> {
    await vi.waitFor(
      () => {
        harness.detectChanges();
        expect(check()).toBeTruthy();
      },
      { timeout: 4000 },
    );
  }

  async function open(url: string): Promise<void> {
    harness = await RouterTestingHarness.create(url);
  }

  function click(label: string, within: ParentNode | undefined = root()): void {
    const button = [...(within?.querySelectorAll('button') ?? [])].find(
      (b) => b.textContent?.trim() === label,
    );
    if (!button) throw new Error(`No button "${label}"`);
    button.click();
    harness.detectChanges();
  }

  function type(element: HTMLInputElement | HTMLTextAreaElement, value: string): void {
    element.value = value;
    element.dispatchEvent(new Event('input'));
  }

  it('approves a request after the confirmation and updates the badge', async () => {
    await open('/admin');
    await shows(() => row('Empresa Pendiente') && badge() === '1');
    expect(row('Empresa Pendiente')?.textContent).toContain('Sin RUC');
    expect(row('Empresa Activa')).toBeUndefined();

    click('Aprobar', row('Empresa Pendiente'));
    expect(repo.list[0].status).toBe('PENDING');
    click('Aprobar', dialog());
    await shows(() => !row('Empresa Pendiente') && badge() === undefined);
    expect(repo.list[0].status).toBe('ACTIVE');
    expect(toasts()).toContain('Empresa Pendiente fue aprobada.');
  });

  it('requires a reason to reject', async () => {
    await open('/admin/requests');
    await shows(() => row('Empresa Pendiente'));
    click('Rechazar', row('Empresa Pendiente'));
    click('Rechazar', dialog());
    expect(dialog()?.textContent).toContain('Escribe el motivo.');
    expect(repo.list[0].status).toBe('PENDING');

    type(dialog()!.querySelector('textarea')!, ' Datos incompletos ');
    click('Rechazar', dialog());
    await shows(() => !row('Empresa Pendiente'));
    expect(repo.list[0].status).toBe('REJECTED');
    expect(repo.reason).toBe('Datos incompletos');
  });

  it('does nothing when the action is cancelled', async () => {
    await open('/admin/companies');
    await shows(() => row('Empresa Activa'));
    click('Suspender', row('Empresa Activa'));
    click('Cancelar', dialog());
    await harness.fixture.whenStable();
    expect(dialog()).toBeUndefined();
    expect(repo.list[1].status).toBe('ACTIVE');
  });

  it('filters the companies by status and reactivates one', async () => {
    await open('/admin/companies');
    await shows(() => row('Empresa Activa'));
    click('Suspendidas');
    await shows(() => !row('Empresa Activa') && row('Empresa Suspendida'));
    click('Reactivar', row('Empresa Suspendida'));
    click('Reactivar', dialog());
    await shows(() => !row('Empresa Suspendida'));
    expect(repo.list[2].status).toBe('ACTIVE');
  });

  it('adds a user and shows the temporary password once', async () => {
    await open('/admin/companies/c2');
    await shows(() => row('Usuario Correo'));
    expect(row('Usuario Correo')?.textContent).toContain('Restablecer contraseña');
    expect(row('Usuario Google')?.textContent).not.toContain('Restablecer contraseña');

    click('Agregar usuario');
    const [name, email] = dialog()!.querySelectorAll('input');
    type(name, 'Usuario Nuevo');
    type(email, 'u3@test.local');
    click('Agregar', dialog());
    await shows(() => dialog()?.textContent?.includes('Test-Pass-0001'));
    click('Ya la guardé', dialog());
    expect(root().textContent).not.toContain('Test-Pass-0001');
    expect(row('Usuario Nuevo')).toBeTruthy();
  });

  it('deactivates a user after the confirmation', async () => {
    await open('/admin/users?company=c2');
    await shows(() => row('Usuario Correo'));
    click('Desactivar', row('Usuario Correo'));
    click('Desactivar', dialog());
    await shows(() => row('Usuario Correo')?.textContent?.includes('Inactivo'));
  });
});
