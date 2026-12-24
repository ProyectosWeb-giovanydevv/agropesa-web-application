import { describe, expect, it } from 'vitest';
import {
  formatLongDate,
  formatRelativeDate,
  formatShortDate,
  fromDateTimeInput,
  isFutureDateTime,
  nowLocalDateTime,
  toDateTimeInput,
  toLocalDateTime,
} from './dates';

describe('local date-time helpers', () => {
  it('formats a date as local time without a zone', () => {
    expect(toLocalDateTime(new Date(2026, 11, 4, 7, 5, 9))).toBe('2026-12-04T07:05:09');
  });

  it('truncates the current moment to the minute', () => {
    expect(nowLocalDateTime(new Date(2026, 11, 4, 7, 5, 59))).toBe('2026-12-04T07:05:00');
  });

  it('converts to and from the datetime-local input format', () => {
    expect(toDateTimeInput('2026-12-04T07:05:00')).toBe('2026-12-04T07:05');
    expect(toDateTimeInput('no es fecha')).toBe('');
    expect(fromDateTimeInput('2026-12-04T07:05')).toBe('2026-12-04T07:05:00');
    expect(fromDateTimeInput('2026-12-04T07:05:30')).toBe('2026-12-04T07:05:30');
  });

  it('detects a date-time in the future', () => {
    const now = new Date(2026, 11, 6, 12, 0);
    expect(isFutureDateTime('2026-12-06T12:01', now)).toBe(true);
    expect(isFutureDateTime('2026-12-06T12:00', now)).toBe(false);
    expect(isFutureDateTime('invalida', now)).toBe(false);
  });
});

describe('Spanish dates', () => {
  const now = new Date(2026, 11, 24, 10, 0);

  it('counts calendar days, not hours', () => {
    expect(formatRelativeDate('2026-12-24T09:14:00', now)).toBe('Hoy, 09:14');
    expect(formatRelativeDate('2026-12-23T23:59:00', now)).toBe('Ayer');
    expect(formatRelativeDate('2026-12-20T08:00:00', now)).toBe('Hace 4 días');
    expect(formatRelativeDate('2026-09-05T08:00:00', now)).toBe('5 set 2026');
  });

  it('formats short and long dates', () => {
    expect(formatShortDate('2026-12-04T10:00:00')).toBe('4 dic 2026');
    expect(formatLongDate('2026-12-24')).toBe('24 de diciembre de 2026');
  });
});
