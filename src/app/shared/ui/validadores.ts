import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { esDocumentoValido, esRucValido } from '../domain/documentos';

function texto(control: AbstractControl): string {
  return String(control.value ?? '').trim();
}

/** RUC opcional: si se escribe, debe ser válido (prefijo y dígito verificador). */
export const rucValidator: ValidatorFn = (c): ValidationErrors | null => {
  const v = texto(c);
  return v === '' || esRucValido(v) ? null : { ruc: true };
};

/** DNI, RUC o carné de extranjería, opcional. */
export const documentoValidator: ValidatorFn = (c): ValidationErrors | null => {
  const v = texto(c);
  return v === '' || esDocumentoValido(v) ? null : { documento: true };
};
