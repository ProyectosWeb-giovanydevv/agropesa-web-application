import { describe, expect, it } from 'vitest';
import { normalizeWeighings, totalContainers, totalKilos } from './weighing';

describe('weighing', () => {
  it('adds kilos without floating-point errors', () => {
    expect(totalKilos([{ kilos: 0.1 }, { kilos: 0.2 }])).toBe(0.3);
  });

  it('ignores invalid values', () => {
    expect(
      totalContainers([
        { containerCount: 3 },
        { containerCount: Number.NaN },
        { containerCount: -2 },
      ]),
    ).toBe(3);
  });

  it('normalizes: removes empty rows and renumbers', () => {
    const r = normalizeWeighings([
      { number: 1, container: 'BOX', containerCount: 1, kilos: 0 },
      { number: 2, container: 'BOX', containerCount: 2.7, kilos: 20.555 },
    ]);
    expect(r).toEqual([{ number: 1, container: 'BOX', containerCount: 2, kilos: 20.56 }]);
  });
});
