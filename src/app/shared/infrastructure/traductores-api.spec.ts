import { describe, expect, it } from 'vitest';
import {
  compraDesdeDto,
  nuevaCompraADto,
} from '../../features/compras/infrastructure/compra.repositories';
import { pasaPendienteDesdeDto } from '../../features/fabrica/infrastructure/pasa-pendiente.repositories';
import {
  nuevaVentaADto,
  ventaDesdeDto,
} from '../../features/ventas/infrastructure/venta.repositories';
import { esDocumentoValido } from '../domain/documentos';

const proveedor = { id: 'p1', nombre: 'Rosa Quispe', documento: null };

describe('Traductores del API (capa anticorrupción)', () => {
  it('traduce una compra del backend con líneas por calidad', () => {
    const compra = compraDesdeDto({
      id: 'c1',
      numero: 7,
      fechaHora: '2026-12-04T10:01:53',
      proveedor,
      observacion: null,
      estado: 'REGISTRADA',
      editable: true,
      lineas: [
        {
          id: 'l1',
          calidadId: 'q1',
          calidad: 'Primera',
          destinoFabrica: false,
          precioPorKg: 1.5,
          kilos: 160,
          pesajes: [
            { numero: 1, kilos: 100, cantidadEnvases: 5, tipoEnvase: 'JABA' },
            { numero: 2, kilos: 60, cantidadEnvases: 3, tipoEnvase: 'CAJA' },
          ],
        },
        {
          id: 'l2',
          calidadId: 'q2',
          calidad: 'Fábrica',
          destinoFabrica: true,
          precioPorKg: 0.65,
          kilos: 200,
          pesajes: [{ numero: 1, kilos: 200, cantidadEnvases: 10, tipoEnvase: 'JABA' }],
        },
      ],
    });
    expect(compra.codigo).toBe('C-000007');
    expect(compra.precios).toEqual({ primera: 1.5, fabrica: 0.65 });
    expect(compra.pesajes.map((p) => [p.numero, p.calidad, p.envase])).toEqual([
      [1, 'PRIMERA', 'JABA'],
      [2, 'PRIMERA', 'CAJA'],
      [3, 'FABRICA', 'JABA'],
    ]);
    expect(compra.lotePasaId).toBe('l2');
  });

  it('envía la compra sin fecha y omite el bloque sin pesas', () => {
    const dto = nuevaCompraADto(
      {
        proveedorId: 'p1',
        fechaHora: '2026-12-04T10:00:00',
        precios: { primera: 1.5, fabrica: 0 },
        observacion: null,
        pesajes: [
          { numero: 1, calidad: 'PRIMERA', envase: 'CAJA', cantidadEnvases: 3, kilos: 61.5 },
        ],
      },
      { PRIMERA: 'q1', FABRICA: 'q2' },
    );
    expect(dto).toEqual({
      proveedorId: 'p1',
      observacion: null,
      lineas: [
        {
          calidadId: 'q1',
          precioPorKg: 1.5,
          pesajes: [{ kilos: 61.5, cantidadEnvases: 3, tipoEnvase: 'CAJA' }],
        },
      ],
    });
  });

  it('traduce una venta a fábrica con sus lotes y merma', () => {
    const venta = ventaDesdeDto({
      id: 'v1',
      numero: 3,
      fechaHora: '2026-12-05T10:00:00',
      destino: 'FABRICA',
      comprador: { id: 'f1', nombre: 'Jugos del Norte SAC', documento: null },
      calidadId: 'q2',
      precioPorKg: 0.9,
      kilos: 188,
      montoTotal: 169.2,
      pesajes: [],
      lotes: [
        {
          lineaCompraId: 'l2',
          compraId: 'c1',
          numeroCompra: 1,
          fechaCompra: '2026-11-30T08:00:00',
          kilos: 200,
        },
      ],
      kilosLotes: 200,
      observacion: null,
      estado: 'REGISTRADA',
    });
    expect(venta.compradorTipo).toBe('FABRICA');
    expect(venta.calidad).toBe('FABRICA');
    expect(venta.origen).toEqual({
      loteIds: ['l2'],
      kilosComprados: 200,
      primerRecojo: '2026-11-30T08:00:00',
    });
  });

  it('envía pesas o kilos según el check de la venta, y lotes a fábrica', () => {
    const base = {
      compradorId: 'b1',
      fechaHora: '',
      calidad: 'PRIMERA' as const,
      envase: null,
      cantidadEnvases: 0,
      kilos: 200,
      precioKg: 2.1,
      pesajes: [],
      observacion: null,
      origen: null,
    };
    expect(nuevaVentaADto(base, 'q1')).toEqual({
      compradorId: 'b1',
      calidadId: 'q1',
      precioPorKg: 2.1,
      observacion: null,
      kilos: 200,
    });
    const conPesas = nuevaVentaADto(
      { ...base, pesajes: [{ numero: 1, envase: 'JABA', cantidadEnvases: 7, kilos: 150 }] },
      'q1',
    );
    expect(conPesas).toMatchObject({
      pesajes: [{ kilos: 150, cantidadEnvases: 7, tipoEnvase: 'JABA' }],
    });
    expect(conPesas).not.toHaveProperty('kilos');
    const aFabrica = nuevaVentaADto(
      { ...base, origen: { loteIds: ['l2'], kilosComprados: 200, primerRecojo: null } },
      'q2',
    );
    expect(aFabrica).toMatchObject({ calidadId: 'q2', kilos: 200, lotes: ['l2'] });
  });

  it('traduce la pasa pendiente usando el id de la línea como lote', () => {
    const stock = pasaPendienteDesdeDto({
      lotes: [
        {
          lineaCompraId: 'l2',
          compraId: 'c1',
          numeroCompra: 1,
          fechaCompra: '2026-11-30T08:00:00',
          proveedor,
          kilos: 200,
        },
      ],
      kilosTotales: 200,
      primerRecojo: '2026-11-30T08:00:00',
      diasDesdePrimerRecojo: 4,
    });
    expect(stock.lotes[0]).toMatchObject({ loteId: 'l2', compraId: 'c1', codigo: 'C-000001' });
    expect(stock.diasDesdePrimerRecojo).toBe(4);
  });

  it('acepta DNI, RUC y carné de extranjería', () => {
    expect(esDocumentoValido('45678912')).toBe(true);
    expect(esDocumentoValido('20100070970')).toBe(true);
    expect(esDocumentoValido('20100070971')).toBe(false);
    expect(esDocumentoValido('X12345678')).toBe(true);
    expect(esDocumentoValido('123')).toBe(false);
  });
});
