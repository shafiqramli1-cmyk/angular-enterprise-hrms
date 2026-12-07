import { ChangeDetectionStrategy, Component, inject, OnInit } from '@angular/core';
import { DirectoryStore } from '../../core/directory.store';
import { RosterStore } from '../roster/roster.store';
import { MyShifts } from './my-shifts';
import { monthOf, todayKL, weekday } from '../../core/dates';

const HARI = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];

@Component({
  selector: 'eco-staff-roster',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <h1 class="h5 fw-bold">Roster saya</h1>
  <input class="form-control mb-3" type="month" [value]="roster.month()" (change)="load($any($event.target).value)" aria-label="Bulan">
  <div class="d-grid gap-2">
    @for (s of mine.list(); track s.date) {
      <div class="card px-3 py-2 d-flex flex-row justify-content-between align-items-center" [class.border]="s.date === today" [class.border-primary]="s.date === today">
        <div><div class="fw-semibold">{{ hari(s.date) }}</div><div class="small text-muted-eco">{{ s.date }}</div></div>
        <div class="text-end"><span class="chip shift-{{ s.code }}">{{ s.code }}</span><div class="small text-muted-eco">{{ s.places }} {{ s.time }}</div></div>
      </div>
    } @empty { <div class="text-muted-eco">Roster bulan ini belum diterbitkan.</div> }
  </div>`,
})
export class StaffRosterPage implements OnInit {
  protected readonly roster = inject(RosterStore);
  protected readonly mine = inject(MyShifts);
  private readonly dir = inject(DirectoryStore);
  protected readonly today = todayKL();
  hari(d: string) { return HARI[weekday(d)]; }
  async ngOnInit() { await this.dir.load(); if (!this.roster.month()) await this.roster.load(monthOf(this.today)); }
  load(m: string) { if (m) this.roster.load(m); }
}
