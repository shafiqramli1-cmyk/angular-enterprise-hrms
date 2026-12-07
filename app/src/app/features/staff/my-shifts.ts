import { computed, inject, Injectable } from '@angular/core';
import { AuthStore } from '../../core/auth.store';
import { DirectoryStore } from '../../core/directory.store';
import { RosterStore } from '../roster/roster.store';
import { shiftWindow } from '../../core/rules/shifts';
import type { RosterCell } from '../../core/rules/types';

export interface MyShift extends RosterCell { time: string; places: string }

/** The signed-in staff member's published shifts, with times and outlet names. */
@Injectable({ providedIn: 'root' })
export class MyShifts {
  private readonly auth = inject(AuthStore);
  private readonly dir = inject(DirectoryStore);
  private readonly roster = inject(RosterStore);

  readonly list = computed<MyShift[]>(() => {
    const me = this.auth.me()?.id;
    return this.roster
      .cells()
      .filter((c) => c.staffId === me && this.roster.isPublished(c.staffId, c.date))
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((c) => this.describe(c));
  });

  forDate(date: string) { return this.list().find((s) => s.date === date); }

  private describe(c: RosterCell): MyShift {
    const o = this.dir.outlets().find((x) => x.code === c.outlets[0]);
    const w = o ? shiftWindow({ aStart: o.a_start, aEnd: o.a_end, bStart: o.b_start, bEnd: o.b_end }, c.code) : null;
    const places = c.outlets.map((code) => this.dir.outlets().find((x) => x.code === code)?.name ?? code).join(' → ');
    return { ...c, time: w ? `${w.start} – ${w.end}` : '', places };
  }
}
