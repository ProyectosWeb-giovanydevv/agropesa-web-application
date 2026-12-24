/** Inclusive date range in yyyy-MM-dd format (local time zone). */
export interface DateRange {
  readonly from: string | null;
  readonly to: string | null;
}

function two(n: number): string {
  return n.toString().padStart(2, '0');
}

/** yyyy-MM-dd in local time. */
export function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** Today's date as yyyy-MM-dd in local time. */
export function todayIso(): string {
  return toIsoDate(new Date());
}

/** First day of the current month as yyyy-MM-dd. */
export function startOfMonthIso(): string {
  const today = new Date();
  return toIsoDate(new Date(today.getFullYear(), today.getMonth(), 1));
}

/** The date `days` days ago as yyyy-MM-dd. */
export function daysAgoIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return toIsoDate(d);
}

/** Whether the ISO date-time falls inside the range (comparing the local day only). */
export function inRange(isoDateTime: string, range: DateRange): boolean {
  const day = toIsoDate(new Date(isoDateTime));
  if (range.from && day < range.from) return false;
  if (range.to && day > range.to) return false;
  return true;
}

/** Formats an ISO date-time as dd/MM/yyyy HH:mm (es-PE). */
export function formatDateTime(isoDateTime: string): string {
  return new Date(isoDateTime).toLocaleString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'setiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const;

/** Formats a yyyy-MM-dd date as «24 de diciembre de 2026», without time zone shifts. */
export function formatLongDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return `${day} de ${MONTHS[month - 1]} de ${year}`;
}

/** Formats an ISO date-time as «4 dic 2026». */
export function formatShortDate(isoDateTime: string): string {
  const d = new Date(isoDateTime);
  return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;
}

const DAY_MS = 86_400_000;
const RELATIVE_DAYS = 60;

/**
 * Relative date in Spanish, counted in calendar days: «Hoy, 09:14», «Ayer», «Hace 5 días» and, after
 * two months (or for a later day), the short date.
 */
export function formatRelativeDate(isoDateTime: string, now: Date = new Date()): string {
  const d = new Date(isoDateTime);
  const day = (x: Date) => Date.UTC(x.getFullYear(), x.getMonth(), x.getDate());
  const days = (day(now) - day(d)) / DAY_MS;
  if (days === 0) return `Hoy, ${two(d.getHours())}:${two(d.getMinutes())}`;
  if (days === 1) return 'Ayer';
  if (days > 1 && days < RELATIVE_DAYS) return `Hace ${days} días`;
  return formatShortDate(isoDateTime);
}

/**
 * Local date-time without a time zone, as the backend expects it (yyyy-MM-ddTHH:mm:ss).
 * The browser runs in the business time zone (Lima), so local time is Lima time.
 */
export function toLocalDateTime(date: Date): string {
  return (
    `${toIsoDate(date)}T${two(date.getHours())}:${two(date.getMinutes())}:` +
    `${two(date.getSeconds())}`
  );
}

/** Current local date-time truncated to the minute, as yyyy-MM-ddTHH:mm:ss. */
export function nowLocalDateTime(now: Date = new Date()): string {
  const d = new Date(now);
  d.setSeconds(0, 0);
  return toLocalDateTime(d);
}

/**
 * Value for an `<input type="datetime-local">` (yyyy-MM-ddTHH:mm) from any ISO date-time,
 * with or without a time zone. Returns an empty string for an invalid value.
 */
export function toDateTimeInput(isoDateTime: string): string {
  const d = new Date(isoDateTime);
  return Number.isNaN(d.getTime()) ? '' : toLocalDateTime(d).slice(0, 16);
}

/** Converts a `datetime-local` value (yyyy-MM-ddTHH:mm) into yyyy-MM-ddTHH:mm:ss. */
export function fromDateTimeInput(value: string): string {
  return value.length === 16 ? `${value}:00` : value;
}

/** Whether the ISO date-time is later than `now`. Invalid values are not considered future. */
export function isFutureDateTime(isoDateTime: string, now: Date = new Date()): boolean {
  const d = new Date(isoDateTime);
  return !Number.isNaN(d.getTime()) && d.getTime() > now.getTime();
}
