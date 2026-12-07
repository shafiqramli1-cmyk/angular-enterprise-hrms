import { describe, it, expect } from 'vitest';
import { monthDates, weeksOfMonth, todayKL, addDays } from './dates';

describe('dates', () => {
  it('lists all days of December 2026', () => {
    const d = monthDates('2026-12');
    expect(d).toHaveLength(31);
    expect(d[0]).toBe('2026-12-01');
    expect(d[30]).toBe('2026-12-31');
  });
  it('splits a month into Monday-start weeks like the sheet (W1 = 1–6 Dec)', () => {
    const w = weeksOfMonth('2026-12');
    expect(w[0]).toEqual(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(w[1][0]).toBe('2026-12-07');
    expect(w.at(-1)).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31']);
  });
  it('uses Malaysia time for today', () => {
    expect(todayKL(new Date('2026-12-07T17:30:00Z'))).toBe('2026-12-08');
  });
  it('adds days across months', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});
