import { describe, expect, it } from 'vitest';
import { esDniValido, esDocumentoValido, esRucValido } from './documentos';

describe('documentos', () => {
  it('acepta RUC con dígito verificador correcto', () => {
    expect(esRucValido('20100070970')).toBe(true);
    expect(esRucValido('20131312955')).toBe(true);
    expect(esRucValido('10467793549')).toBe(true);
  });

  it('rechaza RUC con verificador, prefijo o longitud inválidos', () => {
    expect(esRucValido('20100070971')).toBe(false);
    expect(esRucValido('30100070970')).toBe(false);
    expect(esRucValido('2010007097')).toBe(false);
    expect(esRucValido('11111111111')).toBe(false);
  });

  it('valida DNI', () => {
    expect(esDniValido('45678912')).toBe(true);
    expect(esDniValido('00000000')).toBe(false);
    expect(esDocumentoValido('1234567')).toBe(false);
  });
});
