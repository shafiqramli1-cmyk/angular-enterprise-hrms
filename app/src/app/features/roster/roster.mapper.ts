import type { OutletCode, RosterCell, ShiftCode } from '../../core/rules/types';
import { isWorking } from '../../core/rules/shifts';

export interface RosterRow {
  staff_id: string;
  date: string;
  code: ShiftCode;
  outlets: OutletCode[];
  published: boolean;
}

export function toRow(cell: RosterCell, published: boolean): RosterRow {
  return {
    staff_id: cell.staffId,
    date: cell.date,
    code: cell.code,
    outlets: isWorking(cell.code) ? [...cell.outlets] : [],
    published,
  };
}

export function fromRow(row: RosterRow): RosterCell {
  return { staffId: row.staff_id, date: row.date, code: row.code, outlets: [...(row.outlets ?? [])] };
}
