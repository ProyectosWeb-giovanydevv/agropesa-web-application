import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../../core/auth/auth.store';
import { ChangePasswordPage } from './change-password.page';

describe('ChangePasswordPage', () => {
  const auth = {
    mustChangePassword: signal(true),
    landingUrl: signal('/home'),
    changePassword: vi.fn().mockResolvedValue(undefined),
    enter: vi.fn().mockResolvedValue(undefined),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      imports: [ChangePasswordPage],
      providers: [provideRouter([]), { provide: AuthStore, useValue: auth }],
    });
  });

  async function submit(current: string, next: string, confirmation: string): Promise<string> {
    const fixture = TestBed.createComponent(ChangePasswordPage);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const values = { current, next, confirmation };
    for (const [name, value] of Object.entries(values)) {
      const input = el.querySelector<HTMLInputElement>(`[formControlName="${name}"]`)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    fixture.detectChanges();
    return el.textContent ?? '';
  }

  it('changes the password and continues', async () => {
    await submit('Kfw7-pXm4', 'maracuya2026', 'maracuya2026');
    expect(auth.changePassword).toHaveBeenCalledWith('Kfw7-pXm4', 'maracuya2026');
    expect(auth.enter).toHaveBeenCalled();
  });

  it('rejects a different confirmation and a weak password', async () => {
    expect(await submit('Kfw7-pXm4', 'maracuya2026', 'otra')).toContain('no coinciden');
    await submit('Kfw7-pXm4', 'sinnumeros', 'sinnumeros');
    expect(auth.changePassword).not.toHaveBeenCalled();
  });
});
