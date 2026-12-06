import { formatKg } from '../../../shared/pipes/kg.pipe';
import { formatSoles } from '../../../shared/pipes/soles.pipe';
import { ColumnType, Value } from './report-document';

/** Formats a report cell value (soles, kilos, percentage or plain text) for display. */
export function formatValue(value: Value, type: ColumnType): string {
  if (value === null) return '';
  if (typeof value === 'string') return value;
  switch (type) {
    case 'kg':
      return formatKg(value);
    case 'soles':
      return formatSoles(value);
    case 'percentage':
      return `${value.toFixed(2)} %`;
    case 'integer':
      return Math.trunc(value).toString();
    case 'text':
      return String(value);
  }
}
