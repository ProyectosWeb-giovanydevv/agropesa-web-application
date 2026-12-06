import { Pipe, PipeTransform } from '@angular/core';

const format = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 2 });

/** Formats kilos with 2 decimals and the `kg` unit. */
export function formatKg(value: number): string {
  return `${format.format(value)} kg`;
}

/** Formats kilos with 2 decimals and the `kg` unit. */
@Pipe({ name: 'kg' })
export class KgPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    return formatKg(value ?? 0);
  }
}
