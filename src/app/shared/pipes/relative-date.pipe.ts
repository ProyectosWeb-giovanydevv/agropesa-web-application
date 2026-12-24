import { Pipe, PipeTransform } from '@angular/core';
import { formatRelativeDate } from '../domain/dates';

/** Shows an ISO date-time as «Hoy, 09:14», «Ayer» or «Hace 5 días»; without a value, `empty`. */
@Pipe({ name: 'relativeDate' })
export class RelativeDatePipe implements PipeTransform {
  transform(value: string | null | undefined, empty = 'Nunca'): string {
    return value ? formatRelativeDate(value) : empty;
  }
}
