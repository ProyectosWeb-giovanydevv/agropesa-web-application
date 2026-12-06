import { Pipe, PipeTransform } from '@angular/core';

const formato = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 2 });

export function formatearKg(valor: number): string {
  return `${formato.format(valor)} kg`;
}

@Pipe({ name: 'kg' })
export class KgPipe implements PipeTransform {
  transform(valor: number | null | undefined): string {
    return formatearKg(valor ?? 0);
  }
}
