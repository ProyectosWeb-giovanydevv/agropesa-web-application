import { describe, expect, it } from 'vitest';
import {
  calcularTotalVenta,
  diasAlmacenado,
  mermaKg,
  mermaPorcentaje,
  prepararNuevaVenta,
} from './venta';

describe('venta', () => {
  it('calcula el total kilos × precio redondeado', () => {
    expect(calcularTotalVenta(450, 3.4)).toBe(1530);
    expect(calcularTotalVenta(0.1, 0.2)).toBe(0.02);
  });

  it('usa la suma de pesas cuando se registran por separado', () => {
    const v = prepararNuevaVenta({
      compradorId: 'c1',
      fechaHora: '2026-12-04T10:00:00.000Z',
      calidad: 'PRIMERA',
      envase: null,
      cantidadEnvases: 0,
      kilos: 999,
      precioKg: 3,
      pesajes: [
        { numero: 1, envase: 'JABA', cantidadEnvases: 10, kilos: 200.5 },
        { numero: 2, envase: 'JABA', cantidadEnvases: 8, kilos: 160 },
      ],
      observacion: null,
      origen: null,
    });
    expect(v.kilos).toBe(360.5);
    expect(v.cantidadEnvases).toBe(18);
  });

  it('calcula merma, porcentaje y días desde el primer recojo', () => {
    const venta = {
      kilos: 225,
      fechaHora: '2026-12-05T15:00:00.000Z',
      origen: { loteIds: ['a'], kilosComprados: 235.5, primerRecojo: '2026-11-30T09:00:00.000Z' },
    };
    expect(mermaKg(venta)).toBe(10.5);
    expect(mermaPorcentaje(venta)).toBe(4.46);
    expect(diasAlmacenado(venta)).toBe(5);
  });

  it('una venta normal no tiene merma', () => {
    expect(mermaKg({ kilos: 10, origen: null })).toBe(0);
  });
});
