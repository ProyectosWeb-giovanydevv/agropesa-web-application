import { Pipe, PipeTransform } from '@angular/core';

const formato = new Intl.NumberFormat('es-PE', {
  style: 'currency',
  currency: 'PEN',
  minimumFractionDigits: 2,
});

export function formatearSoles(valor: number): string {
  return formato.format(valor);
}

@Pipe({ name: 'soles' })
export class SolesPipe implements PipeTransform {
  transform(valor: number | null | undefined): string {
    return formatearSoles(valor ?? 0);
  }
}
