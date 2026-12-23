import { describe, expect, it } from 'vitest';
import {
  purchaseFromDto,
  newPurchaseToDto,
} from '../../features/purchases/infrastructure/purchase.repositories';
import { factoryStockFromDto } from '../../features/factory/infrastructure/factory-stock.repositories';
import { newSaleToDto, saleFromDto } from '../../features/sales/infrastructure/sale.repositories';
import { isDocumentValid } from '../domain/documents';

const supplier = { id: 'p1', name: 'Rosa Quispe', document: null };

describe('API mappers (anti-corruption layer)', () => {
  it('maps a backend purchase with one line per grade', () => {
    const purchase = purchaseFromDto({
      id: 'c1',
      number: 7,
      dateTime: '2026-12-04T10:01:53',
      supplier,
      notes: null,
      status: 'REGISTERED',
      editable: true,
      lines: [
        {
          id: 'l1',
          gradeId: 'q1',
          grade: 'Primera',
          factoryDestination: false,
          pricePerKg: 1.5,
          kilograms: 160,
          weighings: [
            { number: 1, kilograms: 100, containerCount: 5, containerType: 'CRATE' },
            { number: 2, kilograms: 60, containerCount: 3, containerType: 'BOX' },
          ],
        },
        {
          id: 'l2',
          gradeId: 'q2',
          grade: 'Fábrica',
          factoryDestination: true,
          pricePerKg: 0.65,
          kilograms: 200,
          weighings: [{ number: 1, kilograms: 200, containerCount: 10, containerType: 'CRATE' }],
        },
      ],
    });
    expect(purchase.code).toBe('C-000007');
    expect(purchase.prices).toEqual({ first: 1.5, factory: 0.65 });
    expect(purchase.weighings.map((p) => [p.number, p.grade, p.container])).toEqual([
      [1, 'FIRST', 'CRATE'],
      [2, 'FIRST', 'BOX'],
      [3, 'FACTORY', 'CRATE'],
    ]);
    expect(purchase.factoryLotId).toBe('l2');
  });

  it('sends the purchase with its local date-time and omits the block without weighings', () => {
    const dto = newPurchaseToDto(
      {
        supplierId: 'p1',
        dateTime: '2026-12-04T10:00:00',
        prices: { first: 1.5, factory: 0 },
        notes: null,
        weighings: [
          { number: 1, grade: 'FIRST', container: 'BOX', containerCount: 3, kilos: 61.5 },
        ],
      },
      { FIRST: 'q1', FACTORY: 'q2' },
    );
    expect(dto).toEqual({
      supplierId: 'p1',
      dateTime: '2026-12-04T10:00:00',
      notes: null,
      lines: [
        {
          gradeId: 'q1',
          pricePerKg: 1.5,
          weighings: [{ kilograms: 61.5, containerCount: 3, containerType: 'BOX' }],
        },
      ],
    });
  });

  it('maps a factory sale with its lots and shrinkage', () => {
    const sale = saleFromDto({
      id: 'v1',
      number: 3,
      dateTime: '2026-12-05T10:00:00',
      destination: 'FACTORY',
      customer: { id: 'f1', name: 'Jugos del Norte SAC', document: null },
      gradeId: 'q2',
      pricePerKg: 0.9,
      kilograms: 188,
      totalAmount: 169.2,
      weighings: [],
      lots: [
        {
          purchaseLineId: 'l2',
          purchaseId: 'c1',
          purchaseNumber: 1,
          purchaseDate: '2026-11-30T08:00:00',
          kilograms: 200,
        },
      ],
      lotKilograms: 200,
      notes: null,
      status: 'REGISTERED',
    });
    expect(sale.buyerType).toBe('FACTORY');
    expect(sale.grade).toBe('FACTORY');
    expect(sale.origin).toEqual({
      lotIds: ['l2'],
      purchasedKilos: 200,
      firstPickup: '2026-11-30T08:00:00',
      carriedOverKilos: 0,
      lots: [
        {
          lotId: 'l2',
          purchaseId: 'c1',
          code: 'C-000001',
          dateTime: '2026-11-30T08:00:00',
          kilos: 200,
          carryOver: false,
        },
      ],
    });
  });

  it('sends weighings or kilos depending on the sale checkbox, and lots for factories', () => {
    const base = {
      buyerId: 'b1',
      dateTime: '',
      grade: 'FIRST' as const,
      container: null,
      containerCount: 0,
      kilos: 200,
      pricePerKg: 2.1,
      weighings: [],
      notes: null,
      origin: null,
    };
    expect(newSaleToDto(base, 'q1')).toEqual({
      customerId: 'b1',
      gradeId: 'q1',
      pricePerKg: 2.1,
      notes: null,
      kilograms: 200,
    });
    const withWeighings = newSaleToDto(
      { ...base, weighings: [{ number: 1, container: 'CRATE', containerCount: 7, kilos: 150 }] },
      'q1',
    );
    expect(withWeighings).toMatchObject({
      weighings: [{ kilograms: 150, containerCount: 7, containerType: 'CRATE' }],
    });
    expect(withWeighings).not.toHaveProperty('kilograms');
    const isFactorySale = newSaleToDto(
      {
        ...base,
        origin: { lotIds: ['l2'], purchasedKilos: 200, firstPickup: null, carriedOverKilos: 0 },
      },
      'q2',
    );
    expect(isFactorySale).toMatchObject({ gradeId: 'q2', kilograms: 200, lots: ['l2'] });
  });

  it('maps pending factory stock using the line id as the lot', () => {
    const stock = factoryStockFromDto({
      lots: [
        {
          purchaseLineId: 'l2',
          purchaseId: 'c1',
          purchaseNumber: 1,
          purchaseDate: '2026-11-30T08:00:00',
          supplier,
          kilograms: 200,
        },
      ],
      totalKilograms: 200,
      firstPickup: '2026-11-30T08:00:00',
      daysSinceFirstPickup: 4,
    });
    expect(stock.lots[0]).toMatchObject({ lotId: 'l2', purchaseId: 'c1', code: 'C-000001' });
    expect(stock.daysSinceFirstPickup).toBe(4);
  });

  it('accepts DNI, RUC and foreigner ID card', () => {
    expect(isDocumentValid('45678912')).toBe(true);
    expect(isDocumentValid('20100070970')).toBe(true);
    expect(isDocumentValid('20100070971')).toBe(false);
    expect(isDocumentValid('X12345678')).toBe(true);
    expect(isDocumentValid('123')).toBe(false);
  });
});
