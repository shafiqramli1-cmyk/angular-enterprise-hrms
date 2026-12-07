import { ChangeDetectionStrategy, Component, computed, inject, OnInit } from '@angular/core';
import { DirectoryStore } from '../../core/directory.store';
import { RosterStore } from '../roster/roster.store';
import { MyShifts } from './my-shifts';
import { addDays, monthOf, todayKL } from '../../core/dates';

const NAMES: Record<string, string> = { A: 'Opening', B: 'Closing', F: 'Full', OFF: 'Cuti rehat', AL: 'Cuti tahunan', MC: 'Cuti sakit', EL: 'Cuti kecemasan', UPL: 'Cuti tanpa gaji', PH: 'Cuti umum', RPH: 'Ganti cuti umum' };

@Component({
  selector: 'eco-staff-home',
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
    } @else {
      <div class="text-muted-eco">Tiada syif dalam roster hari ini.</div>
    }
    <button class="btn btn-primary btn-lg w-100 mt-3" disabled>Clock In (akan datang)</button>
  </section>
  <section class="card p-3">
    <div class="small fw-semibold text-muted-eco mb-1">ESOK</div>
    @if (tomorrow(); as t) { <div class="d-flex justify-content-between"><span>{{ t.places || name(t.code) }}</span><span class="chip shift-{{ t.code }}">{{ t.code }} {{ t.time }}</span></div> }
    @else { <div class="text-muted-eco">Belum ada dalam roster.</div> }
  </section>`,
})
export class HomePage implements OnInit {
  private readonly dir = inject(DirectoryStore);
  private readonly roster = inject(RosterStore);
  private readonly mine = inject(MyShifts);
  private readonly date = todayKL();
  protected readonly today = computed(() => this.mine.forDate(this.date));
  protected readonly tomorrow = computed(() => this.mine.forDate(addDays(this.date, 1)));
  name(code: string) { return NAMES[code] ?? code; }
  async ngOnInit() {
    await this.dir.load();
    if (this.roster.month() !== monthOf(this.date)) await this.roster.load(monthOf(this.date));
  }
}
