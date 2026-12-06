import { Pipe, PipeTransform } from '@angular/core';

const format = new Intl.NumberFormat('es-PE', {
  style: 'currency',
  currency: 'PEN',
  minimumFractionDigits: 2,
});

/** Formats an amount in soles (S/ 1,234.56). */
export function formatSoles(value: number): string {
  return format.format(value);
}

/** Formats an amount in soles (S/ 1,234.56). */
@Pipe({ name: 'soles' })
export class SolesPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    return formatSoles(value ?? 0);
  }
}
