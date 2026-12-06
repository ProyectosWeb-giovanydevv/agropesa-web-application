import { describe, expect, it } from 'vitest';
import { AppError } from '../../../core/http/api-error';
import {
  Compra,
  FILTRO_COMPRAS_VACIO,
  PesajeCompra,
  cumpleFiltroCompra,
  prepararNuevaCompra,
  resumirCompra,
} from './compra';

const pesa = (
  calidad: PesajeCompra['calidad'],
  kilos: number,
  cantidadEnvases = 5,
  envase: PesajeCompra['envase'] = 'CAJA',
): PesajeCompra => ({
  numero: 0,
  calidad,
  envase,
  cantidadEnvases,
  kilos,
});

describe('resumirCompra', () => {
  it('separa primera y pasa y calcula importes sin errores de redondeo', () => {
    const r = resumirCompra({
      precios: { primera: 2.8, fabrica: 0.8 },
      pesajes: [
        pesa('PRIMERA', 102.5),
        pesa('PRIMERA', 99.8),
        pesa('FABRICA', 120, 3, 'JABA'),
        pesa('FABRICA', 115.5, 3, 'JABA'),
      ],
    });
    expect(r.primera.kilos).toBe(202.3);
    expect(r.primera.importe).toBe(566.44);
    expect(r.fabrica.kilos).toBe(235.5);
    expect(r.fabrica.importe).toBe(188.4);
    expect(r.kilos).toBe(437.8);
    expect(r.total).toBe(754.84);
    expect(r.envasesPorTipo.CAJA).toBe(10);
    expect(r.envasesPorTipo.JABA).toBe(6);
  });
});

describe('prepararNuevaCompra', () => {
  const base = {
    proveedorId: 'p1',
    fechaHora: '2026-12-04T10:00:00.000Z',
    precios: { primera: 2.8, fabrica: 0.8 },
    observacion: '  ',
  };

  it('descarta pesas vacías y renumera', () => {
    const c = prepararNuevaCompra({
      ...base,
      pesajes: [pesa('PRIMERA', 0), pesa('PRIMERA', 50), pesa('FABRICA', 30)],
    });
    expect(c.pesajes.map((p) => p.numero)).toEqual([1, 2]);
    expect(c.observacion).toBeNull();
  });

  it('exige al menos una pesa', () => {
    expect(() => prepararNuevaCompra({ ...base, pesajes: [] })).toThrow(AppError);
  });

  it('exige precio de la calidad usada', () => {
    expect(() =>
      prepararNuevaCompra({
        ...base,
        precios: { primera: 0, fabrica: 0.8 },
        pesajes: [pesa('PRIMERA', 10)],
      }),
    ).toThrow(/primera/);
  });
});

describe('cumpleFiltroCompra', () => {
  const compra: Compra = {
    id: '1',
    codigo: 'C-000001',
    proveedorId: 'p1',
    proveedorNombre: 'Juan',
    fechaHora: new Date(2026, 11, 4, 9).toISOString(),
    precios: { primera: 2, fabrica: 1 },
    pesajes: [pesa('PRIMERA', 10, 1, 'JABA')],
    observacion: null,
    anulada: false,
    lotePasaId: null,
    editable: true,
  };

  it('filtra por envase, proveedor y fechas', () => {
    expect(cumpleFiltroCompra(compra, { ...FILTRO_COMPRAS_VACIO, envase: 'JABA' })).toBe(true);
    expect(cumpleFiltroCompra(compra, { ...FILTRO_COMPRAS_VACIO, envase: 'CAJA' })).toBe(false);
    expect(cumpleFiltroCompra(compra, { ...FILTRO_COMPRAS_VACIO, proveedorId: 'otro' })).toBe(
      false,
    );
    expect(cumpleFiltroCompra(compra, { ...FILTRO_COMPRAS_VACIO, desde: '2026-12-05' })).toBe(
      false,
    );
    expect(
      cumpleFiltroCompra(compra, {
        ...FILTRO_COMPRAS_VACIO,
        desde: '2026-12-04',
        hasta: '2026-12-04',
      }),
    ).toBe(true);
  });

  it('oculta anuladas salvo que se pidan', () => {
    const anulada = { ...compra, anulada: true };
    expect(cumpleFiltroCompra(anulada, FILTRO_COMPRAS_VACIO)).toBe(false);
    expect(cumpleFiltroCompra(anulada, { ...FILTRO_COMPRAS_VACIO, incluirAnuladas: true })).toBe(
      true,
    );
  });
});

describe('reglas de no negativos', () => {
  it('rechaza kilos negativos en una pesa', () => {
    expect(() =>
      prepararNuevaCompra({
        proveedorId: 'p1',
        fechaHora: '2026-12-04T10:00:00.000Z',
        precios: { primera: 2, fabrica: 1 },
        observacion: null,
        pesajes: [pesa('PRIMERA', 10), pesa('PRIMERA', -5)],
      }),
    ).toThrow(/negativ/);
  });

  it('rechaza precios negativos', () => {
    expect(() =>
      prepararNuevaCompra({
        proveedorId: 'p1',
        fechaHora: '2026-12-04T10:00:00.000Z',
        precios: { primera: -2, fabrica: 1 },
        observacion: null,
        pesajes: [pesa('PRIMERA', 10)],
      }),
    ).toThrow(/negativ/);
  });
});
