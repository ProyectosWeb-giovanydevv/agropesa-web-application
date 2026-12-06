import { describe, expect, it } from 'vitest';
import { pdfSafe } from './pdf.renderer';

describe('pdfSafe', () => {
  it('replaces the minus sign, which the standard PDF fonts cannot draw', () => {
    expect(pdfSafe('235.5 kg − 200 kg − 30 kg = 5.5 kg × 100 ÷ 2')).toBe(
      '235.5 kg - 200 kg - 30 kg = 5.5 kg × 100 ÷ 2',
    );
  });
});
