import { describe, expect, it } from 'vitest';
import { AppError } from '../../../core/http/api-error';
import {
  Purchase,
  EMPTY_PURCHASE_FILTER,
  PurchaseWeighing,
  matchesFilterPurchase,
  prepareNewPurchase,
  purchaseLockReason,
  summarizePurchase,
} from './purchase';

const weighing = (
  grade: PurchaseWeighing['grade'],
  kilos: number,
  containerCount = 5,
  container: PurchaseWeighing['container'] = 'BOX',
): PurchaseWeighing => ({
  number: 0,
  grade,
  container,
  containerCount,
  kilos,
});

describe('summarizePurchase', () => {
  it('splits first and factory grades and computes amounts without rounding errors', () => {
    const r = summarizePurchase({
      prices: { first: 2.8, factory: 0.8 },
      weighings: [
        weighing('FIRST', 102.5),
        weighing('FIRST', 99.8),
        weighing('FACTORY', 120, 3, 'CRATE'),
        weighing('FACTORY', 115.5, 3, 'CRATE'),
      ],
    });
    expect(r.first.kilos).toBe(202.3);
    expect(r.first.amount).toBe(566.44);
    expect(r.factory.kilos).toBe(235.5);
    expect(r.factory.amount).toBe(188.4);
    expect(r.kilos).toBe(437.8);
    expect(r.total).toBe(754.84);
    expect(r.containersByType.BOX).toBe(10);
    expect(r.containersByType.CRATE).toBe(6);
  });
});

describe('prepareNewPurchase', () => {
  const base = {
    supplierId: 'p1',
    dateTime: '2026-12-04T10:00:00.000Z',
    prices: { first: 2.8, factory: 0.8 },
    notes: '  ',
  };

  it('drops empty weighings and renumbers', () => {
    const c = prepareNewPurchase({
      ...base,
      weighings: [weighing('FIRST', 0), weighing('FIRST', 50), weighing('FACTORY', 30)],
    });
    expect(c.weighings.map((p) => p.number)).toEqual([1, 2]);
    expect(c.notes).toBeNull();
  });

  it('requires at least one weighing', () => {
    expect(() => prepareNewPurchase({ ...base, weighings: [] })).toThrow(AppError);
  });

  it('requires a price for each grade used', () => {
    expect(() =>
      prepareNewPurchase({
        ...base,
        prices: { first: 0, factory: 0.8 },
        weighings: [weighing('FIRST', 10)],
      }),
    ).toThrow(/primera/);
  });
});

describe('purchase date and time', () => {
  const now = new Date(2026, 11, 6, 12, 0, 0);
  const data = {
    supplierId: 'p1',
    prices: { first: 2.8, factory: 0.8 },
    notes: null,
    weighings: [weighing('FIRST', 50)],
  };

  it('accepts a past date-time and keeps it as local time without a zone', () => {
    const c = prepareNewPurchase({ ...data, dateTime: '2026-12-05T07:30' }, now);
    expect(c.dateTime).toBe('2026-12-05T07:30:00');
  });

  it('accepts the current moment', () => {
    const c = prepareNewPurchase({ ...data, dateTime: '2026-12-06T12:00:00' }, now);
    expect(c.dateTime).toBe('2026-12-06T12:00:00');
  });

  it('rejects a date-time in the future', () => {
    expect(() => prepareNewPurchase({ ...data, dateTime: '2026-12-06T12:01:00' }, now)).toThrow(
      /posterior a la actual/,
    );
    expect(() => prepareNewPurchase({ ...data, dateTime: '2027-01-01T08:00:00' }, now)).toThrow(
      AppError,
    );
  });

  it('requires a valid date-time', () => {
    expect(() => prepareNewPurchase({ ...data, dateTime: '' }, now)).toThrow(/fecha y hora/);
    expect(() => prepareNewPurchase({ ...data, dateTime: 'ayer' }, now)).toThrow(/fecha y hora/);
  });
});

describe('purchaseLockReason', () => {
  it('allows editing an active purchase', () => {
    expect(purchaseLockReason({ cancelled: false, editable: true })).toBeNull();
  });

  it('explains why a purchase cannot be edited', () => {
    expect(purchaseLockReason({ cancelled: true, editable: true })).toMatch(/anulada/);
    expect(purchaseLockReason({ cancelled: false, editable: false })).toMatch(/fábrica/);
  });
});

describe('matchesFilterPurchase', () => {
  const purchase: Purchase = {
    id: '1',
    code: 'C-000001',
    supplierId: 'p1',
    supplierName: 'Juan',
    dateTime: new Date(2026, 11, 4, 9).toISOString(),
    prices: { first: 2, factory: 1 },
    weighings: [weighing('FIRST', 10, 1, 'CRATE')],
    notes: null,
    cancelled: false,
    factoryLotId: null,
    editable: true,
  };

  it('filters by container, supplier and dates', () => {
    expect(matchesFilterPurchase(purchase, { ...EMPTY_PURCHASE_FILTER, container: 'CRATE' })).toBe(
      true,
    );
    expect(matchesFilterPurchase(purchase, { ...EMPTY_PURCHASE_FILTER, container: 'BOX' })).toBe(
      false,
    );
    expect(matchesFilterPurchase(purchase, { ...EMPTY_PURCHASE_FILTER, supplierId: 'other' })).toBe(
      false,
    );
    expect(matchesFilterPurchase(purchase, { ...EMPTY_PURCHASE_FILTER, from: '2026-12-05' })).toBe(
      false,
    );
    expect(
      matchesFilterPurchase(purchase, {
        ...EMPTY_PURCHASE_FILTER,
        from: '2026-12-04',
        to: '2026-12-04',
      }),
    ).toBe(true);
  });

  it('hides cancelled purchases unless requested', () => {
    const cancelled = { ...purchase, cancelled: true };
    expect(matchesFilterPurchase(cancelled, EMPTY_PURCHASE_FILTER)).toBe(false);
    expect(
      matchesFilterPurchase(cancelled, { ...EMPTY_PURCHASE_FILTER, includeCancelled: true }),
    ).toBe(true);
  });
});

describe('non-negative rules', () => {
  it('rejects negative kilos in a weighing', () => {
    expect(() =>
      prepareNewPurchase({
        supplierId: 'p1',
        dateTime: '2026-12-04T10:00:00.000Z',
        prices: { first: 2, factory: 1 },
        notes: null,
        weighings: [weighing('FIRST', 10), weighing('FIRST', -5)],
      }),
    ).toThrow(/negativ/);
  });

  it('rejects negative prices', () => {
    expect(() =>
      prepareNewPurchase({
        supplierId: 'p1',
        dateTime: '2026-12-04T10:00:00.000Z',
        prices: { first: -2, factory: 1 },
        notes: null,
        weighings: [weighing('FIRST', 10)],
      }),
    ).toThrow(/negativ/);
  });
});
