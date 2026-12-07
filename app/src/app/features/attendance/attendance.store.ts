import { Injectable, inject, signal } from '@angular/core';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { SupabaseService, unwrap } from '../../core/supabase.service';
import type { AttendanceRow } from './attendance.model';

/** Attendance for one day, kept live with Realtime. */
@Injectable({ providedIn: 'root' })
export class AttendanceStore {
  private readonly sb = inject(SupabaseService);
  private readonly db = this.sb.client;
  readonly date = signal('');
  readonly rows = signal<AttendanceRow[]>([]);
  private channel?: RealtimeChannel;

  async load(date: string) {
    this.date.set(date);
    this.rows.set(unwrap(await this.db.from('attendance').select('*').eq('date', date)) as AttendanceRow[]);
    this.listen();
  }

  async override(row: AttendanceRow, hours: number | null, reason: string) {
    const res = await this.db.from('attendance')
      .update({ ot_override: hours, override_reason: hours === null ? null : reason, updated_at: new Date().toISOString() })
      .eq('staff_id', row.staff_id).eq('date', row.date).select('*').single();
    this.upsert(unwrap(res) as AttendanceRow);
  }

  async selfieUrl(path: string): Promise<string | null> {
    const { data } = await this.db.storage.from('selfies').createSignedUrl(path, 300);
    return data?.signedUrl ?? null;
  }

  private listen() {
    if (this.channel) return;
    this.channel = this.db
      .channel('attendance-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'attendance' }, (p) => {
        const row = p.new as AttendanceRow;
        if (row?.date === this.date()) this.upsert(row);
      })
      .subscribe();
  }

  private upsert(row: AttendanceRow) {
    this.rows.update((list) => [...list.filter((r) => r.staff_id !== row.staff_id), row]);
  }
}
