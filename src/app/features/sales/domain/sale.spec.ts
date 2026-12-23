import { describe, expect, it } from 'vitest';
import { AppError } from '../../../core/http/api-error';
import {
  NewSale,
  calculateSaleTotal,
  carriedOverKg,
  saleLockReason,
  daysStored,
  shrinkageKg,
  shrinkagePercentage,
  prepareNewSale,
} from './sale';

describe('sale', () => {
  it('computes the rounded total kilos × price', () => {
    expect(calculateSaleTotal(450, 3.4)).toBe(1530);
    expect(calculateSaleTotal(0.1, 0.2)).toBe(0.02);
  });

  it('uses the sum of weighings when they are recorded separately', () => {
    const v = prepareNewSale({
      buyerId: 'c1',
      dateTime: '2026-12-04T10:00:00.000Z',
      grade: 'FIRST',
      container: null,
      containerCount: 0,
      kilos: 999,
      pricePerKg: 3,
      weighings: [
        { number: 1, container: 'CRATE', containerCount: 10, kilos: 200.5 },
        { number: 2, container: 'CRATE', containerCount: 8, kilos: 160 },
      ],
      notes: null,
      origin: null,
    });
    expect(v.kilos).toBe(360.5);
    expect(v.containerCount).toBe(18);
  });

  it('computes shrinkage, percentage and days since the first pick-up', () => {
    const sale = {
      kilos: 225,
      dateTime: '2026-12-05T15:00:00.000Z',
      origin: {
        lotIds: ['a'],
        purchasedKilos: 235.5,
        firstPickup: '2026-11-30T09:00:00.000Z',
        carriedOverKilos: 0,
      },
    };
    expect(shrinkageKg(sale)).toBe(10.5);
    expect(shrinkagePercentage(sale)).toBe(4.46);
    expect(daysStored(sale)).toBe(5);
  });

  it('a regular sale has no shrinkage', () => {
    expect(shrinkageKg({ kilos: 10, origin: null })).toBe(0);
  });

  it('subtracts the carry-over from the shrinkage: 235.5 − 200 − 30 = 5.5 kg (2.34 %)', () => {
    const sale = {
      kilos: 200,
      origin: { lotIds: ['a'], purchasedKilos: 235.5, firstPickup: null, carriedOverKilos: 30 },
    };
    expect(carriedOverKg(sale)).toBe(30);
    expect(shrinkageKg(sale)).toBe(5.5);
    expect(shrinkagePercentage(sale)).toBe(2.34);
  });

  it('never returns a negative shrinkage', () => {
    const sale = {
      kilos: 210,
      origin: { lotIds: ['a'], purchasedKilos: 235.5, firstPickup: null, carriedOverKilos: 30 },
    };
    expect(shrinkageKg(sale)).toBe(0);
    expect(shrinkagePercentage(sale)).toBe(0);
  });

  describe('carry-over validation', () => {
    const factorySale = (carriedOverKilos: number): NewSale => ({
      buyerId: 'f1',
      dateTime: '2026-12-06T10:00:00.000Z',
      grade: 'FACTORY',
      container: null,
      containerCount: 0,
      kilos: 200,
      pricePerKg: 0.8,
      weighings: [],
      notes: null,
      origin: { lotIds: ['a'], purchasedKilos: 235.5, firstPickup: null, carriedOverKilos },
    });

    it('accepts no carry-over and a carry-over below the stored kilos', () => {
      expect(prepareNewSale(factorySale(0)).origin?.carriedOverKilos).toBe(0);
      expect(prepareNewSale(factorySale(30.456)).origin?.carriedOverKilos).toBe(30.46);
    });

    it('rejects a negative carry-over', () => {
      expect(() => prepareNewSale(factorySale(-1))).toThrow(AppError);
      expect(() => prepareNewSale(factorySale(-1))).toThrow(/sobrante no puede ser negativo/);
    });

    it('rejects a carry-over equal to or above the stored kilos', () => {
      expect(() => prepareNewSale(factorySale(235.5))).toThrow(/menor que los kilos almacenados/);
      expect(() => prepareNewSale(factorySale(300))).toThrow(AppError);
    });
  });

  it('explains why a sale is locked', () => {
    expect(saleLockReason({ cancelled: false, editable: true })).toBeNull();
    expect(saleLockReason({ cancelled: true, editable: false })).toMatch(/anulada/);
    expect(saleLockReason({ cancelled: false, editable: false })).toMatch(/sobrante/);
  });

  describe('sale date and time', () => {
    const now = new Date(2026, 11, 6, 12, 0, 0);
    const data: NewSale = {
      buyerId: 'c1',
      dateTime: '',
      grade: 'FIRST',
      container: null,
      containerCount: 0,
      kilos: 100,
      pricePerKg: 3,
      weighings: [],
      notes: null,
      origin: null,
    };

    it('accepts a past date-time and keeps it as local time without a zone', () => {
      expect(prepareNewSale({ ...data, dateTime: '2026-12-05T07:30' }, now).dateTime).toBe(
        '2026-12-05T07:30:00',
      );
    });

    it('accepts the current moment', () => {
      expect(prepareNewSale({ ...data, dateTime: '2026-12-06T12:00:00' }, now).dateTime).toBe(
        '2026-12-06T12:00:00',
      );
    });

    it('rejects a date-time in the future', () => {
      expect(() => prepareNewSale({ ...data, dateTime: '2026-12-06T12:01:00' }, now)).toThrow(
        /posterior a la actual/,
      );
      expect(() => prepareNewSale({ ...data, dateTime: '2027-01-01T08:00:00' }, now)).toThrow(
        AppError,
      );
    });

    it('requires a valid date-time', () => {
      expect(() => prepareNewSale({ ...data, dateTime: '' }, now)).toThrow(/fecha y hora/);
      expect(() => prepareNewSale({ ...data, dateTime: 'ayer' }, now)).toThrow(/fecha y hora/);
    });
  });
});
