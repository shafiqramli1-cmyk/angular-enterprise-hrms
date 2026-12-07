import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { DirectoryStore } from '../../core/directory.store';
import { AuthStore } from '../../core/auth.store';
import { RosterStore } from '../roster/roster.store';
import { MyShifts } from './my-shifts';
import { ClockService, compressPhoto } from './clock.service';
import { addDays, monthOf, todayKL } from '../../core/dates';
import { payableOt } from '../attendance/attendance.model';
import type { Outlet } from '../../core/models';

const NAMES: Record<string, string> = { A: 'Opening', B: 'Closing', F: 'Full', OFF: 'Cuti rehat', AL: 'Cuti tahunan', MC: 'Cuti sakit', EL: 'Cuti kecemasan', UPL: 'Cuti tanpa gaji', PH: 'Cuti umum', RPH: 'Ganti cuti umum' };

@Component({
  selector: 'eco-staff-home',
  imports: [DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <section class="card p-3 mb-3">
    <div class="d-flex justify-content-between align-items-center mb-2">
      <span class="small fw-semibold text-muted-eco">SYIF HARI INI</span>
      @if (today(); as t) { <span class="chip shift-{{ t.code }}">{{ t.code }} · {{ name(t.code) }}</span> }
    </div>
    @if (today(); as t) {
      <div class="fs-4 fw-bold">{{ t.places || name(t.code) }}</div>
      <div class="text-muted-eco">{{ t.time }}</div>
    } @else { <div class="text-muted-eco">Tiada syif dalam roster hari ini.</div> }

    @if (clock.current(); as a) {
      <div class="mt-3 p-2 rounded" style="background:#E6F4EC;color:#0F5C34">
        <div class="fw-semibold">Masuk {{ a.clock_in | date: 'h:mm a' : '+0800' }} · {{ a.outlet }}
          @if (a.late_min > 5) { <span class="text-danger">· lewat {{ a.late_min }} min</span> }</div>
        @if (a.clock_out) { <div>Keluar {{ a.clock_out | date: 'h:mm a' : '+0800' }} · OT {{ ot(a) }} jam</div> }
      </div>
    }

    @if (!clock.current()?.clock_out) {
      @if (outletChoices().length > 1 && !clock.current()) {
        <div class="d-flex flex-wrap gap-2 mt-3" role="group" aria-label="Outlet">
          @for (o of outletChoices(); track o.code) {
            <button type="button" class="btn" [class.btn-dark]="outlet()?.code === o.code" [class.btn-outline-dark]="outlet()?.code !== o.code" (click)="picked.set(o)">{{ o.name }}</button>
          }
        </div>
      }
      <label class="btn btn-lg w-100 mt-3" [class.btn-primary]="!clock.current()" [class.btn-outline-dark]="clock.current()" [class.disabled]="busy() || !outlet()">
        {{ busy() ? 'Sebentar…' : clock.current() ? 'Clock Out (ambil selfie)' : 'Clock In (ambil selfie)' }}
        <input type="file" accept="image/*" capture="user" class="d-none" (change)="onPhoto($event)" [disabled]="busy() || !outlet()">
      </label>
    }
    @if (msg()) { <div class="alert mt-3 mb-0 py-2" [class.alert-danger]="isError()" [class.alert-success]="!isError()" role="status">{{ msg() }}</div> }
  </section>

  <section class="card p-3">
    <div class="small fw-semibold text-muted-eco mb-1">ESOK</div>
    @if (tomorrow(); as t) { <div class="d-flex justify-content-between"><span>{{ t.places || name(t.code) }}</span><span class="chip shift-{{ t.code }}">{{ t.code }} {{ t.time }}</span></div> }
    @else { <div class="text-muted-eco">Belum ada dalam roster.</div> }
  </section>`,
})
export class HomePage implements OnInit {
  private readonly dir = inject(DirectoryStore);
  private readonly auth = inject(AuthStore);
  private readonly roster = inject(RosterStore);
  private readonly mine = inject(MyShifts);
  protected readonly clock = inject(ClockService);
  private readonly date = todayKL();

  protected readonly today = computed(() => this.mine.forDate(this.date));
  protected readonly tomorrow = computed(() => this.mine.forDate(addDays(this.date, 1)));
  protected readonly busy = signal(false);
  protected readonly msg = signal('');
  protected readonly isError = signal(false);
  protected readonly picked = signal<Outlet | null>(null);

  /** Today's rostered outlet(s); if not rostered, the outlets of my group. */
  protected readonly outletChoices = computed<Outlet[]>(() => {
    const codes = this.today()?.outlets ?? [];
    const all = this.dir.outlets();
    if (codes.length) return codes.map((c) => all.find((o) => o.code === c)!).filter(Boolean);
    const g = this.auth.me()?.group_code;
    return g ? this.dir.outletsInGroup(g) : all;
  });
  protected readonly outlet = computed<Outlet | null>(() => {
    const cur = this.clock.current();
    if (cur) return this.dir.outlets().find((o) => o.code === cur.outlet) ?? null;
    return this.picked() ?? this.outletChoices()[0] ?? null;
  });

  name(code: string) { return NAMES[code] ?? code; }
  ot(a: Parameters<typeof payableOt>[0]) { return payableOt(a); }

  async ngOnInit() {
    await this.dir.load();
    if (this.roster.month() !== monthOf(this.date)) await this.roster.load(monthOf(this.date));
    await this.clock.loadCurrent();
  }

  async onPhoto(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    const outlet = this.outlet();
    if (!file || !outlet) return;
    const kind = this.clock.current() ? 'out' : 'in';
    this.busy.set(true); this.msg.set('');
    try {
      const [pos, photo] = await Promise.all([this.clock.position(), compressPhoto(file)]);
      const pre = this.clock.precheck(pos, outlet);
      if (!pre.ok && kind === 'in') {
        throw new Error(pre.reason === 'accuracy' ? 'Isyarat GPS lemah. Keluar sebentar dan cuba lagi.' : `Anda ${Math.round(pre.distance ?? 0)} m dari ${outlet.name}. Clock in hanya di kedai.`);
      }
      const row = await this.clock.clock(kind, outlet, pos, photo);
      this.show(kind === 'in' ? `Clock in berjaya${row.late_min > 5 ? ` (lewat ${row.late_min} min)` : ''}.` : `Clock out berjaya. OT hari ini ${payableOt(row)} jam.`);
    } catch (e) {
      this.show((e as Error).message, true);
    } finally { this.busy.set(false); }
  }

  private show(m: string, err = false) { this.msg.set(m); this.isError.set(err); }
}
