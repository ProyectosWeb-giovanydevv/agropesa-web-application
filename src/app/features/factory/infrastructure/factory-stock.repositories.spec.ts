import { describe, expect, it } from 'vitest';
import { Sale } from '../../sales/domain/sale';
import { factoryStockFromDto, pendingCarryOverLots } from './factory-stock.repositories';

describe('factory stock mappers', () => {
  it('maps purchase lots and carry-over lots (no supplier) with their label', () => {
    const stock = factoryStockFromDto({
      lots: [
        {
          purchaseLineId: 's1',
          purchaseId: 's1',
          purchaseNumber: 1,
          purchaseDate: '2026-12-01T08:00:00',
          supplier: null,
          kilograms: 30,
          carryOver: true,
        },
        {
          purchaseLineId: 'l2',
          purchaseId: 'p2',
          purchaseNumber: 7,
          purchaseDate: '2026-12-03T08:00:00',
          supplier: { id: 'sp', name: 'Juan Pérez', document: null },
          kilograms: 120,
        },
      ],
      totalKilograms: 150,
      firstPickup: '2026-12-01T08:00:00',
      daysSinceFirstPickup: 5,
    });
    const [carry, purchase] = stock.lots;
    expect(carry).toEqual({
      lotId: 's1',
      purchaseId: 's1',
      code: 'VF-000001',
      supplierName: 'Sobrante de la venta VF-000001',
      dateTime: '2026-12-01T08:00:00',
      kilos: 30,
      carryOver: true,
      sourceSaleCode: 'VF-000001',
    });
    expect(purchase.code).toBe('C-000007');
    expect(purchase.supplierName).toBe('Juan Pérez');
    expect(purchase.carryOver).toBe(false);
    expect(purchase.sourceSaleCode).toBeNull();
    expect(stock.kilos).toBe(150);
  });

  it('demo: exposes a carry-over as a pending lot until another sale includes it', () => {
    const sale = (id: string, code: string, lotIds: string[], carriedOverKilos: number): Sale => ({
      id,
      code,
      buyerId: 'f1',
      buyerName: 'Fábrica',
      buyerType: 'FACTORY',
      dateTime: '2026-12-06T10:00:00.000Z',
      grade: 'FACTORY',
      container: null,
      containerCount: 0,
      kilos: 200,
      pricePerKg: 0.8,
      total: 160,
      weighings: [],
      notes: null,
      cancelled: false,
      editable: true,
      origin: {
        lotIds,
        purchasedKilos: 235.5,
        firstPickup: '2026-12-01T08:00:00.000Z',
        carriedOverKilos,
      },
    });
    const first = sale('s1', 'VF-000001', ['p1'], 30);
    const pending = pendingCarryOverLots([first]);
    expect(pending).toHaveLength(1);
    expect(pending[0]).toMatchObject({ lotId: 's1', kilos: 30, carryOver: true });
    expect(pending[0].dateTime).toBe('2026-12-01T08:00:00.000Z');
    expect(pendingCarryOverLots([first, sale('s2', 'VF-000002', ['s1'], 0)])).toEqual([]);
  });
});
