import { describe, expect, it } from 'vitest';
import { NewSale } from '../domain/sale';
import { SaleDto, newSaleToDto, saleFromDto } from './sale.repositories';

const factoryDto = (over: Partial<SaleDto> = {}): SaleDto => ({
  id: 's1',
  number: 3,
  dateTime: '2026-12-06T10:00:00',
  destination: 'FACTORY',
  customer: { id: 'f1', name: 'Fábrica Norte', document: null },
  gradeId: 'g2',
  pricePerKg: 0.8,
  kilograms: 200,
  totalAmount: 160,
  weighings: [],
  lots: [
    {
      purchaseLineId: 'l1',
      purchaseId: 'p1',
      purchaseNumber: 1,
      purchaseDate: '2026-12-01T08:00:00',
      kilograms: 235.5,
    },
  ],
  lotKilograms: 235.5,
  carriedOverKilograms: 30,
  editable: true,
  notes: null,
  status: 'REGISTERED',
  ...over,
});

describe('sale mappers', () => {
  it('reads the carry-over and the editable flag of a factory sale', () => {
    const sale = saleFromDto(factoryDto());
    expect(sale.code).toBe('VF-000003');
    expect(sale.origin?.purchasedKilos).toBe(235.5);
    expect(sale.origin?.carriedOverKilos).toBe(30);
    expect(sale.editable).toBe(true);
  });

  it('treats a missing carry-over as 0 and a used carry-over as not editable', () => {
    const sale = saleFromDto(factoryDto({ carriedOverKilograms: null, editable: false }));
    expect(sale.origin?.carriedOverKilos).toBe(0);
    expect(sale.editable).toBe(false);
  });

  it('a cancelled sale is never editable', () => {
    expect(saleFromDto(factoryDto({ status: 'CANCELLED', editable: true })).editable).toBe(false);
  });

  it('sends carriedOverKilograms only when there is a carry-over', () => {
    const base: NewSale = {
      buyerId: 'f1',
      dateTime: '2026-12-06T10:00:00.000Z',
      grade: 'FACTORY',
      container: null,
      containerCount: 0,
      kilos: 200,
      pricePerKg: 0.8,
      weighings: [],
      notes: null,
      origin: {
        lotIds: ['l1', 's0'],
        purchasedKilos: 235.5,
        firstPickup: null,
        carriedOverKilos: 30,
      },
    };
    expect(newSaleToDto(base, 'g2')).toEqual({
      customerId: 'f1',
      gradeId: 'g2',
      pricePerKg: 0.8,
      notes: null,
      kilograms: 200,
      lots: ['l1', 's0'],
      carriedOverKilograms: 30,
    });
    const none = { ...base, origin: { ...base.origin!, carriedOverKilos: 0 } };
    expect(newSaleToDto(none, 'g2')).toMatchObject({ carriedOverKilograms: null });
  });
});
