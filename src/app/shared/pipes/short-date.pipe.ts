import { Pipe, PipeTransform } from '@angular/core';
import { formatShortDate } from '../domain/dates';

/** Formats an ISO date-time as «4 dic 2026»; a dash when there is no value. */
@Pipe({ name: 'shortDate' })
export class ShortDatePipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return value ? formatShortDate(value) : '—';
  }
}
