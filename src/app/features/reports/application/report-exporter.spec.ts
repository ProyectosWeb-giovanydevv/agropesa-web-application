import { describe, expect, it } from 'vitest';
import { formatKg } from '../../../shared/pipes/kg.pipe';
import { Purchase, PurchaseWeighing } from '../../purchases/domain/purchase';
import { purchasesSection } from './report-exporter';

const weighing = (
  grade: PurchaseWeighing['grade'],
  kilos: number,
  containerCount: number,
): PurchaseWeighing => ({ number: 0, grade, container: 'BOX', containerCount, kilos });

const purchase = (code: string, weighings: PurchaseWeighing[]): Purchase => ({
  id: code,
  code,
  supplierId: 'p1',
  supplierName: 'Proveedor',
  dateTime: '2026-12-04T10:00:00',
  prices: { first: 2, factory: 1 },
  weighings,
  notes: null,
  cancelled: false,
  factoryLotId: null,
  editable: true,
});

describe('purchasesSection', () => {
  const section = purchasesSection([
    purchase('C-1', [weighing('FIRST', 100, 4), weighing('FACTORY', 50, 2)]),
    purchase('C-2', [weighing('FIRST', 70, 3)]),
    purchase('C-3', []),
  ]);
  const col = (title: string) => section.columns.findIndex((c) => c.title === title);

  it('places weighings, containers and average per container between Kg total and Total S/', () => {
    expect(section.columns.map((c) => c.title).slice(5)).toEqual([
      'Kg total',
      'Pesas',
      'Envases',
      'Kg prom. por envase',
      'Total S/',
    ]);
  });

  it('fills each row with its weighings, containers and rounded average (null without containers)', () => {
    const pick = (row: readonly unknown[]) => [
      row[col('Pesas')],
      row[col('Envases')],
      row[col('Kg prom. por envase')],
    ];
    expect(section.rows.map(pick)).toEqual([
      [2, 6, 25],
      [1, 3, 23.33],
      [0, 0, null],
    ]);
  });

  it('adds the totals and the overall average, keeping the other totals', () => {
    const t = section.totals!;
    expect(t[col('Kg total')]).toBe(220);
    expect(t[col('Pesas')]).toBe(3);
    expect(t[col('Envases')]).toBe(9);
    expect(t[col('Kg prom. por envase')]).toBe(24.44);
    expect(t[col('Total S/')]).toBe(390);
    expect(section.explanation).toEqual([
      `Promedio por envase = ${formatKg(220)} ÷ 9 envases = ${formatKg(24.44)}`,
    ]);
  });

  it('has no average nor explanation when there are no containers', () => {
    const empty = purchasesSection([]);
    expect(empty.totals![col('Kg prom. por envase')]).toBeNull();
    expect(empty.explanation).toEqual([]);
  });
});
