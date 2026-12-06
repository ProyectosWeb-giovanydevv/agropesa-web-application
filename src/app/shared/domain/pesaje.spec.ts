import { describe, expect, it } from 'vitest';
import { normalizarPesajes, totalEnvases, totalKilos } from './pesaje';

describe('pesaje', () => {
  it('suma kilos sin errores de coma flotante', () => {
    expect(totalKilos([{ kilos: 0.1 }, { kilos: 0.2 }])).toBe(0.3);
  });

  it('ignora valores inválidos', () => {
    expect(
      totalEnvases([
        { cantidadEnvases: 3 },
        { cantidadEnvases: Number.NaN },
        { cantidadEnvases: -2 },
      ]),
    ).toBe(3);
  });

  it('normaliza: quita vacías y renumera', () => {
    const r = normalizarPesajes([
      { numero: 1, envase: 'CAJA', cantidadEnvases: 1, kilos: 0 },
      { numero: 2, envase: 'CAJA', cantidadEnvases: 2.7, kilos: 20.555 },
    ]);
    expect(r).toEqual([{ numero: 1, envase: 'CAJA', cantidadEnvases: 2, kilos: 20.56 }]);
  });
});
