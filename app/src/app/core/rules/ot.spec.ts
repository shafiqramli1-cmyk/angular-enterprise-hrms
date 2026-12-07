import { describe, it, expect } from 'vitest';
import { otHours, otRate } from './ot';

const at = (hm: string, day = 7) => new Date(`2026-12-${String(day).padStart(2, '0')}T${hm}:00+08:00`);

describe('ot', () => {
  it('counts time past 8h (incl. 1h break) as OT', () => {
    expect(otHours(at('10:30'), at('23:30'))).toBe(5);
    expect(otHours(at('10:30'), at('18:00'))).toBe(0);
    expect(otHours(at('10:28'), at('23:05'))).toBe(4.6);
  });
  it('handles clock-out after midnight', () => {
    expect(otHours(at('10:30'), at('00:30', 8))).toBe(6);
  });
  it('never negative when clock-out is before clock-in', () => {
    expect(otHours(at('18:00'), at('10:00'))).toBe(0);
  });
  it('rate = basic / 26 / 8 x 1.5, as on the November payslips', () => {
    expect(otRate(2000)).toBe(14.42);
    expect(otRate(1900)).toBe(13.7);
    expect(otRate(1800)).toBe(12.98);
    expect(otRate(2300)).toBe(16.59);
  });
});
