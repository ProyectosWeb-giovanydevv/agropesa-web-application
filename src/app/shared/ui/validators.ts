import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { isFutureDateTime } from '../domain/dates';
import { isDocumentValid, isRucValid } from '../domain/documents';

function text(control: AbstractControl): string {
  return String(control.value ?? '').trim();
}

/** Optional RUC: when filled in it must be valid (prefix and check digit). */
export const rucValidator: ValidatorFn = (c): ValidationErrors | null => {
  const v = text(c);
  return v === '' || isRucValid(v) ? null : { ruc: true };
};

/** Optional DNI, RUC or foreigner ID card. */
export const documentValidator: ValidatorFn = (c): ValidationErrors | null => {
  const v = text(c);
  return v === '' || isDocumentValid(v) ? null : { document: true };
};

/** Date-time (yyyy-MM-ddTHH:mm) that must not be later than the current moment. */
export const notFutureDateTimeValidator: ValidatorFn = (c): ValidationErrors | null => {
  const v = text(c);
  return v !== '' && isFutureDateTime(v) ? { future: true } : null;
};
