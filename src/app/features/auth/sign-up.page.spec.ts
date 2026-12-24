import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../../core/auth/auth.store';
import { SignUpPage } from './sign-up.page';

describe('SignUpPage acceptance of the legal texts', () => {
  const auth = {
    register: vi.fn().mockResolvedValue(undefined),
    enter: vi.fn().mockResolvedValue(undefined),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      imports: [SignUpPage],
      providers: [provideRouter([]), { provide: AuthStore, useValue: auth }],
    });
  });

  function render() {
    const fixture = TestBed.createComponent(SignUpPage);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const type = (name: string, value: string) => {
      const input = el.querySelector<HTMLInputElement>(`[formControlName="${name}"]`)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    type('name', 'Rosa Quispe');
    type('email', 'rosa@correo.pe');
    type('password', 'maracuya2026');
    type('legalName', 'Frutos del Valle');
    const submit = async () => {
      el.querySelector('form')!.dispatchEvent(new Event('submit'));
      await fixture.whenStable();
      fixture.detectChanges();
    };
    return { el, submit };
  }

  it('does not register without the acceptance', async () => {
    const { el, submit } = render();
    await submit();
    expect(auth.register).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Debes aceptarlos para crear tu cuenta.');
  });

  it('sends the acceptance and opens the next screen', async () => {
    const { el, submit } = render();
    el.querySelector<HTMLInputElement>('[formControlName="acceptTerms"]')!.click();
    await submit();
    expect(auth.register).toHaveBeenCalledWith(expect.objectContaining({ acceptTerms: true }));
    expect(auth.enter).toHaveBeenCalled();
  });

  it('opens the legal texts in a new tab', () => {
    const links = [...render().el.querySelectorAll<HTMLAnchorElement>('.auth__form .check a')];
    expect(links.map((a) => [a.getAttribute('href'), a.target])).toEqual([
      ['/terms', '_blank'],
      ['/privacy', '_blank'],
    ]);
  });
});
