import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { DirectoryStore } from '../../core/directory.store';
import { AuthStore } from '../../core/auth.store';
import { AttendanceStore } from '../attendance/attendance.store';
import { flagLabel, payableOt, type AttendanceRow } from '../attendance/attendance.model';
import { todayKL } from '../../core/dates';

@Component({
  selector: 'eco-attendance-page',
  imports: [DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="d-flex flex-wrap gap-2 align-items-center mb-3">
    <h1 class="h3 fw-bold mb-0 me-2">Attendance</h1>
    <input class="form-control" style="max-width:180px" type="date" [value]="store.date()" (change)="load($any($event.target).value)" aria-label="Date">
  </div>
  <div class="card p-2" style="overflow-x:auto">
    <table class="table align-middle mb-0">
      <thead><tr><th>Staff</th><th>Outlet</th><th>Shift</th><th>In</th><th>Out</th><th>Late</th><th>OT (h)</th><th>Notes</th><th>Selfie</th></tr></thead>
      <tbody>
        @for (r of rows(); track r.staff_id) {
          <tr>
            <td class="fw-semibold">{{ name(r.staff_id) }}</td>
            <td>{{ r.outlet }}</td>
            <td>@if (r.shift_code) { <span class="chip shift-{{ r.shift_code }}">{{ r.shift_code }}</span> }</td>
            <td>{{ r.clock_in | date: 'h:mm a' : '+0800' }}</td>
            <td>{{ r.clock_out ? (r.clock_out | date: 'h:mm a' : '+0800') : '—' }}</td>
            <td [class.text-danger]="r.late_min > 5" [class.fw-semibold]="r.late_min > 5">{{ r.late_min > 5 ? r.late_min + ' min' : '—' }}</td>
            <td>
              {{ ot(r) }}
              @if (r.ot_override !== null) { <span class="small text-muted-eco" [title]="r.override_reason ?? ''">(calc {{ r.ot_hours }})</span> }
              @if (canEdit() && r.clock_out) { <button class="btn btn-sm btn-link p-0 ms-1" (click)="editing.set(r)">edit</button> }
            </td>
            <td class="small">@for (f of r.flags; track f) { <span class="chip shift-B me-1">{{ label(f) }}</span> }</td>
            <td>
              @if (r.selfie_in) { <button class="btn btn-sm btn-outline-dark" (click)="show(r.selfie_in)">In</button> }
              @if (r.selfie_out) { <button class="btn btn-sm btn-outline-dark ms-1" (click)="show(r.selfie_out)">Out</button> }
            </td>
          </tr>
        } @empty { <tr><td colspan="9" class="text-muted-eco">No clock-ins on this day.</td></tr> }
      </tbody>
    </table>
  </div>

  @if (editing(); as r) {
    <form class="card p-3 mt-3 d-flex flex-row flex-wrap gap-2 align-items-end" (submit)="$event.preventDefault(); saveOt(r, hours.value, reason.value)">
      <span class="fw-semibold w-100">OT for {{ name(r.staff_id) }}, {{ r.date }} (calculated {{ r.ot_hours }} h)</span>
      <label class="form-label mb-0">Hours<input #hours class="form-control" type="number" step="0.1" min="0" [value]="ot(r)"></label>
      <label class="form-label mb-0 flex-grow-1">Reason<input #reason class="form-control" [value]="r.override_reason ?? ''" required></label>
      <button class="btn btn-primary">Save</button>
      <button type="button" class="btn btn-outline-secondary" (click)="saveOt(r, '', '')">Use calculated</button>
      <button type="button" class="btn btn-link" (click)="editing.set(null)">Cancel</button>
    </form>
  }
  @if (photo()) {
    <div class="card p-2 mt-3" style="max-width:340px">
      <img [src]="photo()" alt="Selfie" class="w-100 rounded">
      <button class="btn btn-sm btn-outline-secondary mt-2" (click)="photo.set(null)">Close</button>
    </div>
  }
  @if (error()) { <div class="alert alert-danger mt-2">{{ error() }}</div> }`,
})
export class AttendancePage implements OnInit {
  protected readonly store = inject(AttendanceStore);
  private readonly dir = inject(DirectoryStore);
  private readonly auth = inject(AuthStore);
  protected readonly editing = signal<AttendanceRow | null>(null);
  protected readonly photo = signal<string | null>(null);
  protected readonly error = signal('');
  protected readonly canEdit = computed(() => this.auth.role() === 'owner');
  protected readonly rows = computed(() => [...this.store.rows()].sort((a, b) => a.clock_in.localeCompare(b.clock_in)));

  async ngOnInit() { await this.dir.load(); await this.load(todayKL()); }
  async load(d: string) { if (d) try { await this.store.load(d); } catch (e) { this.error.set((e as Error).message); } }
  name(id: string) { return this.dir.staff().find((s) => s.id === id)?.short_name ?? '?'; }
  label(f: string) { return flagLabel(f); }
  ot(r: AttendanceRow) { return payableOt(r); }
  async show(path: string) { this.photo.set(await this.store.selfieUrl(path)); }
  async saveOt(r: AttendanceRow, hours: string, reason: string) {
    try {
      await this.store.override(r, hours === '' ? null : Number(hours), reason);
      this.editing.set(null);
    } catch (e) { this.error.set((e as Error).message); }
  }
}
