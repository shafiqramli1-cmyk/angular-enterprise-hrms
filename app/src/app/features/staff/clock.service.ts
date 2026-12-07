import { Injectable, inject, signal } from '@angular/core';
import { SupabaseService, unwrap } from '../../core/supabase.service';
import { AuthStore } from '../../core/auth.store';
import { todayKL } from '../../core/dates';
import { checkLocation } from '../../core/rules/geo';
import type { Outlet } from '../../core/models';
import type { AttendanceRow } from '../attendance/attendance.model';

export interface Position { lat: number; lng: number; accuracy: number }

@Injectable({ providedIn: 'root' })
export class ClockService {
  private readonly db = inject(SupabaseService).client;
  private readonly auth = inject(AuthStore);
  /** My open or latest attendance row (today, or last night's shift still open). */
  readonly current = signal<AttendanceRow | null>(null);

  async loadCurrent() {
    const me = this.auth.me()?.id;
    if (!me) return;
    const res = await this.db.from('attendance').select('*').eq('staff_id', me).order('clock_in', { ascending: false }).limit(1);
    const row = (unwrap(res) as AttendanceRow[])[0] ?? null;
    const stillRelevant = row && (row.date === todayKL() || (!row.clock_out && Date.now() - Date.parse(row.clock_in) < 20 * 3600_000));
    this.current.set(stillRelevant ? row : null);
  }

  position(): Promise<Position> {
    return new Promise((resolve, reject) => {
      if (!('geolocation' in navigator)) return reject(new Error('Telefon ini tiada GPS.'));
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
        (e) => reject(new Error(e.code === e.PERMISSION_DENIED ? 'Sila benarkan akses lokasi untuk clock in.' : 'Lokasi tidak dapat dikesan. Cuba lagi.')),
        { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
      );
    });
  }

  /** Same check the server does, so staff get an instant answer. */
  precheck(pos: Position, outlet: Outlet) {
    return checkLocation(pos, outlet);
  }

  async clock(kind: 'in' | 'out', outlet: Outlet, pos: Position, selfie: Blob | null) {
    const me = this.auth.me()!.id;
    let path: string | null = null;
    if (selfie) {
      path = `${me}/${todayKL()}-${kind}-${Date.now()}.jpg`;
      unwrap(await this.db.storage.from('selfies').upload(path, selfie, { contentType: 'image/jpeg', upsert: false }));
    }
    const res = await this.db.rpc('clock', {
      p_kind: kind, p_outlet: outlet.code, p_lat: pos.lat, p_lng: pos.lng, p_accuracy: pos.accuracy, p_selfie: path,
    });
    if (res.error) throw new Error(friendly(res.error.message));
    this.current.set(res.data as AttendanceRow);
    return res.data as AttendanceRow;
  }
}

/** Shrinks a camera photo to ≤ 1024 px JPEG (about 100–200 KB) before upload. */
export async function compressPhoto(file: File, maxSide = 1024, quality = 0.6): Promise<Blob> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('photo'))), 'image/jpeg', quality));
}

function friendly(msg: string): string {
  if (msg.includes('too far')) return 'Anda terlalu jauh dari outlet. Clock in hanya di kedai.';
  if (msg.includes('GPS')) return 'Isyarat GPS lemah. Keluar sebentar dan cuba lagi.';
  if (msg.includes('already clocked in')) return 'Anda sudah clock in hari ini.';
  if (msg.includes('not clocked in')) return 'Anda belum clock in.';
  return msg;
}
