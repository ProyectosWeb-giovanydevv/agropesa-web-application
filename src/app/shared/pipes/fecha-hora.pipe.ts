import { Pipe, PipeTransform } from '@angular/core';
import { formatoFechaHora } from '../domain/fechas';

@Pipe({ name: 'fechaHora' })
export class FechaHoraPipe implements PipeTransform {
  transform(valor: string | null | undefined): string {
    return valor ? formatoFechaHora(valor) : '';
  }
}
