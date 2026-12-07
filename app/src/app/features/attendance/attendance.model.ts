import type { OutletCode, ShiftCode } from '../../core/rules/types';

export interface AttendanceRow {
  staff_id: string;
  date: string;
  outlet: OutletCode;
  shift_code: ShiftCode | null;
  clock_in: string;
  clock_out: string | null;
  in_dist_m: number | null;
  out_dist_m: number | null;
  selfie_in: string | null;
  selfie_out: string | null;
  late_min: number;
  ot_hours: number | null;
  ot_override: number | null;
  override_reason: string | null;
  flags: string[];
}

/** OT that counts for pay: the manager's override if set, otherwise the calculated value. */
export function payableOt(r: Pick<AttendanceRow, 'ot_hours' | 'ot_override'>): number {
  return Number(r.ot_override ?? r.ot_hours ?? 0);
}

const FLAG_LABELS: Record<string, string> = {
  unrostered: 'Not on roster',
  other_outlet: 'Different outlet from roster',
  no_pin: 'Outlet has no GPS pin',
  out_far: 'Clocked out away from outlet',
};
export function flagLabel(f: string): string {
  return FLAG_LABELS[f] ?? f;
}
