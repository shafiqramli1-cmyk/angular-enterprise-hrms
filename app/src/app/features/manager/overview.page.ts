import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DirectoryStore } from '../../core/directory.store';
import { RosterStore } from '../roster/roster.store';
import { monthOf, todayKL } from '../../core/dates';
import { shiftWindow } from '../../core/rules/shifts';
import type { Outlet } from '../../core/models';

/** Today at a glance. Live clock-ins and sales arrive in build steps 3–4. */
@Component({
  selector: 'eco-overview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <h1 class="h3 fw-bold mb-1">Overview</h1>
  <p class="text-muted-eco">{{ today }} · who is rostered today</p>
  @if (loading()) { <div class="spinner-border text-primary" role="status"><span class="visually-hidden">Loading</span></div> }
  <div class="row g-3">
    @for (o of byOutlet(); track o.outlet.code) {
      <div class="col-12 col-md-6 col-xl-3">
        <div class="card p-3 h-100">
          <div class="fw-bold">{{ o.outlet.name }}</div>
          <div class="small text-muted-eco mb-2">{{ o.outlet.code }}</div>
          @for (p of o.people; track p.name) {
            <div class="d-flex justify-content-between align-items-center py-1 border-top">
              <span>{{ p.name }}</span><span class="chip shift-{{ p.code }}">{{ p.code }} · {{ p.time }}</span>
            </div>
          } @empty { <div class="text-muted-eco small">No one rostered.</div> }
        </div>
      </div>
    }
  </div>`,
})
export class OverviewPage implements OnInit {
  private readonly dir = inject(DirectoryStore);
  private readonly roster = inject(RosterStore);
  protected readonly today = todayKL();
  protected readonly loading = signal(true);

  protected readonly byOutlet = computed(() =>
    this.dir.outlets().map((outlet: Outlet) => ({
      outlet,
      people: this.roster
        .cells()
        .filter((c) => c.date === this.today && c.outlets.includes(outlet.code))
        .map((c) => {
          const w = shiftWindow({ aStart: outlet.a_start, aEnd: outlet.a_end, bStart: outlet.b_start, bEnd: outlet.b_end }, c.code);
          return { name: this.dir.staff().find((s) => s.id === c.staffId)?.short_name ?? '?', code: c.code, time: w ? `${w.start}–${w.end}` : '' };
        }),
    })),
  );

  async ngOnInit() {
    await this.dir.load();
    await this.roster.load(monthOf(this.today));
    this.loading.set(false);
  }
}
