import { Injectable, computed, inject, signal } from '@angular/core';
import { SupabaseService, unwrap } from '../../core/supabase.service';
import { DirectoryStore } from '../../core/directory.store';
import { addDays, monthDates } from '../../core/dates';
import { autoFillWeek } from '../../core/rules/rotation';
import type { GroupCode, RosterCell } from '../../core/rules/types';
import { fromRow, toRow, type RosterRow } from './roster.mapper';

const key = (staffId: string, date: string) => `${staffId}|${date}`;

@Injectable({ providedIn: 'root' })
export class RosterStore {
  private readonly db = inject(SupabaseService).client;
  private readonly dir = inject(DirectoryStore);

  readonly month = signal<string>('');
  /** Cells keyed by staffId|date; published flag kept alongside. */
  private readonly rows = signal<Map<string, RosterRow>>(new Map());
  readonly saving = signal(false);

  readonly cells = computed(() => [...this.rows().values()].map(fromRow));
  readonly unpublishedCount = computed(() => [...this.rows().values()].filter((r) => !r.published).length);

  cell(staffId: string, date: string): RosterCell | undefined {
    const r = this.rows().get(key(staffId, date));
    return r ? fromRow(r) : undefined;
  }
  isPublished(staffId: string, date: string) {
    return this.rows().get(key(staffId, date))?.published ?? false;
  }

  /** Loads a month (YYYY-MM) plus the last 7 days of the previous month for rotation context. */
  async load(month: string) {
    this.month.set(month);
    const dates = monthDates(month);
    const res = await this.db
      .from('roster_entries')
      .select('staff_id,date,code,outlets,published')
      .gte('date', addDays(dates[0], -7))
      .lte('date', dates.at(-1)!);
    const map = new Map<string, RosterRow>();
    for (const r of unwrap(res) as RosterRow[]) map.set(key(r.staff_id, r.date), r);
    this.rows.set(map);
  }

  async setCell(cell: RosterCell) {
    const row = toRow(cell, false);
    this.patch([row]);
    await this.save([row]);
  }

  async clearCell(staffId: string, date: string) {
    const next = new Map(this.rows());
    next.delete(key(staffId, date));
    this.rows.set(next);
    unwrap(await this.db.from('roster_entries').delete().eq('staff_id', staffId).eq('date', date));
  }

  /** Fills empty cells of one week for one group; cells already set are kept. */
  async autoFill(group: GroupCode, weekDates: string[]) {
    const staffIds = this.dir.staffInGroup(group).map((s) => s.id);
    const outlets = this.dir.outletsInGroup(group).map((o) => o.code);
    const locked = this.cells().filter((c) => staffIds.includes(c.staffId) && weekDates.includes(c.date));
    const previous = this.cells().filter(
      (c) => staffIds.includes(c.staffId) && c.date >= addDays(weekDates[0], -7) && c.date < weekDates[0],
    );
    const filled = autoFillWeek({ staffIds, outlets, dates: weekDates, locked, previous });
    const rows = filled.filter((c) => !locked.some((l) => l.staffId === c.staffId && l.date === c.date)).map((c) => toRow(c, false));
    this.patch(rows);
    await this.save(rows);
  }

  /** Publishes every draft cell of the loaded month. */
  async publish() {
    const dates = monthDates(this.month());
    const res = await this.db
      .from('roster_entries')
      .update({ published: true })
      .eq('published', false)
      .gte('date', dates[0])
      .lte('date', dates.at(-1)!)
      .select('staff_id,date,code,outlets,published');
    this.patch(unwrap(res) as RosterRow[]);
  }

  private patch(rows: RosterRow[]) {
    const next = new Map(this.rows());
    for (const r of rows) next.set(key(r.staff_id, r.date), r);
    this.rows.set(next);
  }

  private async save(rows: RosterRow[]) {
    if (!rows.length) return;
    this.saving.set(true);
    try {
      unwrap(await this.db.from('roster_entries').upsert(rows, { onConflict: 'staff_id,date' }));
    } finally {
      this.saving.set(false);
    }
  }
}
