import { Pipe, PipeTransform } from '@angular/core';
import { formatDateTime } from '../domain/dates';

/** Formats an ISO date-time as dd/MM/yyyy HH:mm. */
@Pipe({ name: 'dateTime' })
export class DateTimePipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return value ? formatDateTime(value) : '';
  }
}
