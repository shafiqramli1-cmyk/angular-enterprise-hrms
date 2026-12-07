import type { OutletCode, ShiftCode, ShiftTimes } from './types';
import { WORKING_CODES } from './types';

export const DEFAULT_SHIFT_TIMES: Record<OutletCode, ShiftTimes> = {
  ECO: { aStart: '10:30', aEnd: '18:30', bStart: '15:30', bEnd: '23:30' },
  HUB: { aStart: '10:30', aEnd: '18:30', bStart: '15:30', bEnd: '23:30' },
  BL: { aStart: '10:30', aEnd: '18:30', bStart: '16:00', bEnd: '24:00' },
  BM: { aStart: '10:30', aEnd: '18:30', bStart: '15:00', bEnd: '23:00' },
};

export function isWorking(code: ShiftCode): boolean {
  return WORKING_CODES.includes(code);
}

export function shiftWindow(times: ShiftTimes, code: ShiftCode): { start: string; end: string } | null {
  switch (code) {
    case 'A': return { start: times.aStart, end: times.aEnd };
    case 'B': return { start: times.bStart, end: times.bEnd };
    case 'F': return { start: times.aStart, end: times.bEnd };
    default: return null;
  }
}

/** Minutes since midnight for "HH:mm" ("24:00" → 1440). */
export function toMinutes(hm: string): number {
  const [h, m] = hm.split(':').map(Number);
  return h * 60 + m;
}

/** Scheduled length in hours, including the 1-hour break. Handles windows that cross midnight. */
export function shiftDuration(times: ShiftTimes, code: ShiftCode): number {
  const w = shiftWindow(times, code);
  if (!w) return 0;
  let mins = toMinutes(w.end) - toMinutes(w.start);
  if (mins <= 0) mins += 1440;
  return mins / 60;
}
