import type { OutletCode, RosterCell } from './types';
import { isWorking } from './shifts';

export interface AutoFillInput {
  staffIds: string[];
  outlets: OutletCode[];
  /** The 7 dates of the week, in order. */
  dates: string[];
  /** Cells set by hand (leave, fixed shifts) that must be kept. */
  locked: RosterCell[];
  /** The previous week's cells, so rest days stay at most 6 working days apart. */
  previous?: RosterCell[];
}

const MAX_RUN = 6;

/**
 * Fair weekly rotation for one outlet group.
 * - Each staff gets one OFF day (kept no later than last week's so no run exceeds 6 days).
 * - Each day every outlet gets an A+B pair or an F; the pair outlet alternates day by day
 *   so staff move between outlets; F goes to whoever has had the fewest F this week.
 * Deterministic for the same input.
 */
export function autoFillWeek(input: AutoFillInput): RosterCell[] {
  const { staffIds, outlets, dates, locked, previous = [] } = input;
  const key = (s: string, d: string) => `${s}|${d}`;
  const lockedMap = new Map(locked.map((c) => [key(c.staffId, c.date), c]));
  const result = new Map<string, RosterCell>();
  for (const c of locked) if (dates.includes(c.date)) result.set(key(c.staffId, c.date), c);

  // 1. Rest days.
  const offDay = new Map<string, number>();
  const offCount = new Array(dates.length).fill(0);
  staffIds.forEach((s, i) => {
    const lockedRest = dates.findIndex((d) => {
      const c = lockedMap.get(key(s, d));
      return c && !isWorking(c.code);
    });
    if (lockedRest >= 0) return; // already resting this week (leave/OFF set by hand)
    const run = trailingRun(previous, s);
    const latestAllowed = Math.max(0, MAX_RUN - run); // index of the last day that keeps run ≤ 6
    let preferred = (i * 2 + 1) % dates.length;
    const prevOff = lastOffIndex(previous, s);
    if (prevOff !== null) preferred = prevOff;
    preferred = Math.min(preferred, latestAllowed);
    // Avoid days where coverage would break or someone else is already off.
    const order = [...Array(dates.length).keys()].sort(
      (a, b) => Math.abs(a - preferred) - Math.abs(b - preferred) || a - b,
    );
    const pick =
      order.find((d) => d <= latestAllowed && canRest(d) && offCount[d] === 0) ??
      order.find((d) => d <= latestAllowed && canRest(d)) ??
      preferred;
    offDay.set(s, pick);
    offCount[pick]++;
    result.set(key(s, dates[pick]), { staffId: s, date: dates[pick], code: 'OFF', outlets: [] });

    function canRest(d: number) {
      if (lockedMap.has(key(s, dates[d]))) return false;
      const resting = staffIds.filter((o) => {
        const c = result.get(key(o, dates[d]));
        return c && !isWorking(c.code);
      }).length;
      return staffIds.length - resting - 1 >= outlets.length;
    }
  });

  // 2. Working shifts.
  const fCount = new Map(staffIds.map((s) => [s, 0]));
  const aCount = new Map(staffIds.map((s) => [s, 0]));
  dates.forEach((d, di) => {
    const free = staffIds.filter((s) => !result.has(key(s, d)));
    for (const s of staffIds) {
      const c = result.get(key(s, d));
      if (c && c.code === 'F') fCount.set(s, fCount.get(s)! + 1);
    }
    const k = outlets.length;
    const rotated = outlets.map((_, j) => outlets[(j + di) % k]);
    const pairs = Math.min(Math.max(0, free.length - k), k);
    const byF = [...free].sort((a, b) => fCount.get(a)! - fCount.get(b)! || staffIds.indexOf(a) - staffIds.indexOf(b));
    const fOutlets = rotated.slice(pairs);
    const pairOutlets = rotated.slice(0, pairs);
    const assign = (s: string, code: 'A' | 'B' | 'F', o: OutletCode) => {
      result.set(key(s, d), { staffId: s, date: d, code, outlets: [o] });
      if (code === 'F') fCount.set(s, fCount.get(s)! + 1);
      if (code === 'A') aCount.set(s, aCount.get(s)! + 1);
    };
    const queue = [...byF];
    for (const o of fOutlets) if (queue.length) assign(queue.shift()!, 'F', o);
    for (const o of pairOutlets) {
      const two = queue.splice(0, 2).sort((a, b) => aCount.get(a)! - aCount.get(b)! || staffIds.indexOf(a) - staffIds.indexOf(b));
      if (two[0]) assign(two[0], 'A', o);
      if (two[1]) assign(two[1], 'B', o);
    }
    queue.forEach((s, j) => assign(s, 'F', rotated[j % k]));
  });

  return dates.flatMap((d) => staffIds.map((s) => result.get(key(s, d))!));
}

function sortedFor(cells: RosterCell[], staffId: string) {
  return cells.filter((c) => c.staffId === staffId).sort((a, b) => a.date.localeCompare(b.date));
}

function trailingRun(cells: RosterCell[], staffId: string): number {
  let run = 0;
  for (const c of sortedFor(cells, staffId).reverse()) {
    if (!isWorking(c.code)) break;
    run++;
  }
  return run;
}

function lastOffIndex(cells: RosterCell[], staffId: string): number | null {
  const mine = sortedFor(cells, staffId);
  for (let i = mine.length - 1; i >= 0; i--) if (mine[i].code === 'OFF') return i % 7;
  return null;
}
