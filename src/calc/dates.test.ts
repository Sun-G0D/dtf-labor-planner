import { describe, expect, it } from 'vitest';
import { addDays, isValidISODate, nextMonday, weekDates, weekday } from './dates';

describe('dates', () => {
  it('adds days across months, years and daylight-saving changes', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09'); // US DST starts
    expect(addDays('2026-11-01', -7)).toBe('2026-10-25');
  });
  it('knows weekdays', () => {
    expect(weekday('2026-12-21')).toBe(1); // Monday
    expect(weekday('2026-12-26')).toBe(6); // Saturday
  });
  it('builds a 7-day week', () => {
    expect(weekDates('2026-12-21')).toEqual([
      '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27',
    ]);
  });
  it('finds the next Monday', () => {
    expect(nextMonday('2026-12-20')).toBe('2026-12-21'); // Sunday → tomorrow
    expect(nextMonday('2026-12-21')).toBe('2026-12-28'); // Monday → next week
    expect(nextMonday('2026-12-23')).toBe('2026-12-28');
  });
  it('validates dates', () => {
    expect(isValidISODate('2026-02-28')).toBe(true);
    expect(isValidISODate('2026-02-30')).toBe(false);
    expect(isValidISODate('12/21/2026')).toBe(false);
  });
});
