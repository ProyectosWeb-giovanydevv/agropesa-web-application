import { describe, expect, it } from 'vitest';
import {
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
