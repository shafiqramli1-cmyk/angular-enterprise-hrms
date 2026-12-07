import { describe, it, expect } from 'vitest';
import { autoFillWeek } from './rotation';
import { isWorking } from './shifts';
import type { RosterCell, OutletCode } from './types';

const staff = ['paan', 'roshidi', 'syazemir'];
const outlets: OutletCode[] = ['ECO', 'HUB'];
const week = (start: number) => Array.from({ length: 7 }, (_, i) => `2026-12-${String(start + i).padStart(2, '0')}`);

function covered(cells: RosterCell[], date: string, outlet: OutletCode) {
  const day = cells.filter((c) => c.date === date && c.outlets.includes(outlet));
  const codes = day.map((c) => c.code);
  return codes.includes('F') || (codes.includes('A') && codes.includes('B'));
}

describe('autoFillWeek', () => {
  it('returns one cell per staff per day', () => {
    const out = autoFillWeek({ staffIds: staff, outlets, dates: week(7), locked: [] });
    expect(out).toHaveLength(21);
  });

  it('covers every outlet every day and gives each staff exactly 1 OFF', () => {
    const dates = week(7);
    const out = autoFillWeek({ staffIds: staff, outlets, dates, locked: [] });
    for (const d of dates) for (const o of outlets) expect(covered(out, d, o), `${d} ${o}`).toBe(true);
    for (const s of staff) expect(out.filter((c) => c.staffId === s && c.code === 'OFF')).toHaveLength(1);
  });

  it('keeps locked leave cells and still covers both outlets', () => {
    const dates = week(7);
    const locked: RosterCell[] = [{ staffId: 'paan', date: dates[2], code: 'UPL', outlets: [] }];
    const out = autoFillWeek({ staffIds: staff, outlets, dates, locked });
    expect(out.find((c) => c.staffId === 'paan' && c.date === dates[2])).toEqual(locked[0]);
    for (const d of dates) for (const o of outlets) expect(covered(out, d, o), `${d} ${o}`).toBe(true);
  });

  it('no one works more than 6 days in a row across two weeks', () => {
    const w1 = autoFillWeek({ staffIds: staff, outlets, dates: week(7), locked: [] });
    const w2 = autoFillWeek({ staffIds: staff, outlets, dates: week(14), locked: [], previous: w1 });
    const all = [...w1, ...w2];
    for (const s of staff) {
      let run = 0, max = 0;
      for (const d of [...week(7), ...week(14)]) {
        const c = all.find((x) => x.staffId === s && x.date === d)!;
        run = isWorking(c.code) ? run + 1 : 0;
        max = Math.max(max, run);
      }
      expect(max, s).toBeLessThanOrEqual(6);
    }
  });

  it('works for a single-outlet group too', () => {
    const dates = week(7);
    const out = autoFillWeek({ staffIds: staff, outlets: ['BL'], dates, locked: [] });
    for (const d of dates) expect(covered(out, d, 'BL')).toBe(true);
  });

  it('is deterministic', () => {
    const a = autoFillWeek({ staffIds: staff, outlets, dates: week(7), locked: [] });
    const b = autoFillWeek({ staffIds: staff, outlets, dates: week(7), locked: [] });
    expect(a).toEqual(b);
  });
});
