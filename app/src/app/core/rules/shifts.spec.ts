import { describe, it, expect } from 'vitest';
import { isWorking, shiftDuration, shiftWindow, DEFAULT_SHIFT_TIMES } from './shifts';

describe('shifts', () => {
  it('knows working codes', () => {
    expect(['A', 'B', 'F'].every((c) => isWorking(c as any))).toBe(true);
    expect(['OFF', 'AL', 'MC', 'EL', 'UPL', 'PH', 'RPH'].some((c) => isWorking(c as any))).toBe(false);
  });
  it('handles a B shift ending at midnight (BL 16:00-24:00)', () => {
    expect(shiftDuration(DEFAULT_SHIFT_TIMES.BL, 'B')).toBe(8);
  });
  it('F spans A start to B end', () => {
    expect(shiftWindow(DEFAULT_SHIFT_TIMES.ECO, 'F')).toEqual({ start: '10:30', end: '23:30' });
    expect(shiftDuration(DEFAULT_SHIFT_TIMES.ECO, 'F')).toBe(13);
    expect(shiftDuration(DEFAULT_SHIFT_TIMES.BM, 'F')).toBe(12.5);
  });
  it('non-working codes have no window', () => {
    expect(shiftWindow(DEFAULT_SHIFT_TIMES.ECO, 'OFF')).toBeNull();
    expect(shiftDuration(DEFAULT_SHIFT_TIMES.ECO, 'AL')).toBe(0);
  });
});
