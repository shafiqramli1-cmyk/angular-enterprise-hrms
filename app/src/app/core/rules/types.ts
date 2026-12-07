export type ShiftCode = 'A' | 'B' | 'F' | 'OFF' | 'AL' | 'MC' | 'EL' | 'UPL' | 'PH' | 'RPH';
export type OutletCode = 'ECO' | 'HUB' | 'BL' | 'BM';
export type GroupCode = 'KGR' | 'PNG';

/** Times as "HH:mm"; "24:00" means midnight at the end of the day. */
export interface ShiftTimes {
  aStart: string;
  aEnd: string;
  bStart: string;
  bEnd: string;
}

export interface RosterCell {
  staffId: string;
  /** YYYY-MM-DD, Asia/Kuala_Lumpur */
  date: string;
  code: ShiftCode;
  /** Outlets in working order; a split shift has two. Empty for non-working codes. */
  outlets: OutletCode[];
}

export const SHIFT_CODES: ShiftCode[] = ['A', 'B', 'F', 'OFF', 'AL', 'MC', 'EL', 'UPL', 'PH', 'RPH'];
export const WORKING_CODES: ShiftCode[] = ['A', 'B', 'F'];
