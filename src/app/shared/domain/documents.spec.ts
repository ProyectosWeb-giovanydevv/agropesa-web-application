import { describe, expect, it } from 'vitest';
import { isDniValid, isDocumentValid, isRucValid } from './documents';

describe('documents', () => {
  it('accepts a RUC with a correct check digit', () => {
    expect(isRucValid('20100070970')).toBe(true);
    expect(isRucValid('20131312955')).toBe(true);
    expect(isRucValid('10467793549')).toBe(true);
  });

  it('rejects a RUC with an invalid check digit, prefix or length', () => {
    expect(isRucValid('20100070971')).toBe(false);
    expect(isRucValid('30100070970')).toBe(false);
    expect(isRucValid('2010007097')).toBe(false);
    expect(isRucValid('11111111111')).toBe(false);
  });

  it('validates DNI', () => {
    expect(isDniValid('45678912')).toBe(true);
    expect(isDniValid('00000000')).toBe(false);
    expect(isDocumentValid('1234567')).toBe(false);
  });
});
