import { describe, it, expect } from 'vitest';
import { lateMinutes, isLate, LATE_GRACE_MIN } from './attendance';

const at = (iso: string) => new Date(iso);

describe('attendance', () => {
  it('counts minutes after the shift start in Malaysia time', () => {
    expect(lateMinutes(at('2026-12-07T10:36:00+08:00'), '10:30', '2026-12-07')).toBe(6);
    expect(lateMinutes(at('2026-12-07T10:20:00+08:00'), '10:30', '2026-12-07')).toBe(0);
  });
  it('late means more than 5 minutes', () => {
    expect(LATE_GRACE_MIN).toBe(5);
    expect(isLate(5)).toBe(false);
    expect(isLate(6)).toBe(true);
  });
});
