import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { routes } from '../../app.routes';
import { whatsappUrl } from '../../core/app-info';
import { AuthGateway } from '../../core/auth/auth.gateway';
import { LEGAL_INFO } from '../../core/legal/legal-info';

describe('legal pages', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        { provide: AuthGateway, useValue: {} },
      ],
    });
  });

  async function open(url: string): Promise<string> {
    const harness = await RouterTestingHarness.create(url);
    return harness.routeNativeElement?.textContent ?? '';
  }

  it('shows the terms without a session, with the owner data and the last update', async () => {
    const text = await open('/terms');
    expect(text).toContain('Términos y Condiciones');
    expect(text).toContain('Última actualización: 24 de diciembre de 2026');
    expect(text).toContain(LEGAL_INFO.ownerName);
    expect(text).toContain('Ley aplicable y jurisdicción');
  });

  it('shows the privacy policy without a session', async () => {
    const text = await open('/privacy');
    expect(text).toContain('Política de Privacidad');
    expect(text).toContain('Ley N.º 29733');
    expect(text).toContain('derechos ARCO');
    expect(text).toContain(LEGAL_INFO.email);
  });

  it.each(['/terms', '/privacy'])('%s omits the owner data left empty', async (url) => {
    const text = await open(url);
    expect(text).not.toMatch(/\[[A-ZÁÉÍÓÚ ]+\]/);
    expect(text.includes('con RUC')).toBe(LEGAL_INFO.ruc !== '');
    expect(text.includes('Dirección:')).toBe(LEGAL_INFO.address !== '');
  });
});

describe('whatsappUrl', () => {
  it('links to the chat only when the number is complete', () => {
    expect(whatsappUrl('')).toBeNull();
    expect(whatsappUrl()).toBe('https://wa.me/51928283639');
    expect(whatsappUrl('987 654 321')).toBe('https://wa.me/51987654321');
    expect(whatsappUrl('+51 987 654 321')).toBe('https://wa.me/51987654321');
  });
});
