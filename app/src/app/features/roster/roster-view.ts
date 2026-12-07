import type { OutletCode, RosterCell, ShiftTimes } from '../../core/rules/types';
import { shiftDuration } from '../../core/rules/shifts';
import { NORMAL_DAY_HOURS } from '../../core/rules/ot';

export function cellLabel(cell: RosterCell | undefined): string {
  if (!cell) return '';
  return cell.outlets.length ? `${cell.code} (${cell.outlets.join('/')})` : cell.code;
}

export function toggleOutlet(list: OutletCode[], o: OutletCode): OutletCode[] {
  return list.includes(o) ? list.filter((x) => x !== o) : [...list, o];
}

/** Planned OT hours for a set of cells, using the first outlet's shift times. */
export function plannedOt(cells: RosterCell[], times: Partial<Record<OutletCode, ShiftTimes>>): number {
  let total = 0;
  for (const c of cells) {
    const t = c.outlets[0] && times[c.outlets[0]];
    if (t) total += Math.max(0, shiftDuration(t, c.code) - NORMAL_DAY_HOURS);
  }
  return Math.round(total * 10) / 10;
}
