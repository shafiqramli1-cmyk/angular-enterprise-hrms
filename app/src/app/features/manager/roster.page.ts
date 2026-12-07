import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DirectoryStore } from '../../core/directory.store';
import { AuthStore } from '../../core/auth.store';
import { RosterStore } from '../roster/roster.store';
import { cellLabel, plannedOt, toggleOutlet } from '../roster/roster-view';
import { monthOf, todayKL, weekday, weeksOfMonth } from '../../core/dates';
import { isWorking } from '../../core/rules/shifts';
import { SHIFT_CODES, type GroupCode, type OutletCode, type RosterCell, type ShiftCode, type ShiftTimes } from '../../core/rules/types';

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

@Component({
  selector: 'eco-roster-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .cell { min-width: 84px; min-height: 44px; border: 0; border-radius: .5rem; font-weight: 700; font-size: .8rem; line-height: 1.1; }
    .cell small { display: block; font-weight: 500; font-size: .7rem; }
    .cell.empty { background: #fff; border: 1px dashed #C8D2CB; color: #8A968E; }
    .cell.draft { outline: 2px dashed #17804A; outline-offset: -2px; }
    .cell.sel { box-shadow: 0 0 0 3px #16201A; }
    th, td { white-space: nowrap; }
  `,
  template: `
  <div class="d-flex flex-wrap gap-2 align-items-center mb-3">
    <h1 class="h3 fw-bold mb-0 me-2">Roster</h1>
    @if (auth.role() === 'owner') {
      <div class="btn-group" role="group" aria-label="Group">
        @for (g of dir.groups(); track g.code) {
          <button class="btn" [class.btn-dark]="group() === g.code" [class.btn-outline-dark]="group() !== g.code" (click)="group.set(g.code)">{{ g.name }}</button>
        }
      </div>
    }
    <input class="form-control" style="max-width:170px" type="month" [value]="store.month()" (change)="changeMonth($any($event.target).value)" aria-label="Month">
    <span class="flex-grow-1"></span>
    @if (canEdit()) {
      <button class="btn btn-primary" [disabled]="!store.unpublishedCount() || busy()" (click)="publish()">
        Publish to staff @if (store.unpublishedCount()) { ({{ store.unpublishedCount() }}) }
      </button>
    }
  </div>

  @for (w of weeks(); track w[0]; let wi = $index) {
    <div class="card p-2 mb-3" style="overflow-x:auto">
      <div class="d-flex align-items-center gap-2 px-2 pt-1">
        <span class="fw-bold">W{{ wi + 1 }}</span>
        <span class="small text-muted-eco">{{ w[0] }} – {{ w[w.length - 1] }}</span>
        <span class="flex-grow-1"></span>
        @if (canEdit()) { <button class="btn btn-sm btn-outline-dark" [disabled]="busy()" (click)="autoFill(w)">Auto-fill fair rotation</button> }
      </div>
      <table class="table table-borderless align-middle mb-0">
        <thead><tr><th class="small text-muted-eco">Staff</th>
          @for (d of w; track d) { <th class="small text-muted-eco text-center" [class.text-primary]="d === today">{{ dayName(d) }} {{ +d.slice(8) }}</th> }
          <th class="small text-muted-eco">OT (h)</th></tr></thead>
        <tbody>
          @for (s of people(); track s.id) {
            <tr>
              <td class="fw-semibold">{{ s.short_name }}</td>
              @for (d of w; track d) {
                @let c = store.cell(s.id, d);
                <td class="text-center p-1">
                  <button class="cell shift-{{ c?.code }}" [class.empty]="!c" [class.draft]="c && !store.isPublished(s.id, d)"
                          [class.sel]="sel()?.staffId === s.id && sel()?.date === d" [disabled]="!canEdit()"
                          (click)="select(s.id, d)" [attr.aria-label]="s.short_name + ' ' + d + ' ' + label(c)">
                    {{ c?.code ?? '+' }} @if (c?.outlets?.length) { <small>{{ c!.outlets.join('/') }}</small> }
                  </button>
                </td>
              }
              <td class="fw-semibold">{{ ot(s.id, w) }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  }

  @if (sel(); as s) {
    <div class="card p-3 position-sticky bottom-0 shadow" style="z-index:5">
      <div class="d-flex flex-wrap gap-2 align-items-center mb-2">
        <span class="fw-bold">{{ nameOf(s.staffId) }} · {{ s.date }}</span><span class="flex-grow-1"></span>
        <button class="btn btn-sm btn-outline-secondary" (click)="sel.set(null)">Close</button>
      </div>
      <div class="d-flex flex-wrap gap-2 mb-2">
        @for (code of codes; track code) {
          <button class="btn chip shift-{{ code }}" style="min-height:44px;min-width:56px" [style.boxShadow]="s.code === code ? '0 0 0 3px #16201A' : null" (click)="setCode(code)">{{ code }}</button>
        }
      </div>
      @if (working(s.code)) {
        <div class="d-flex flex-wrap gap-2 mb-2 align-items-center">
          <span class="small text-muted-eco">Outlet(s), in order:</span>
          @for (o of groupOutlets(); track o) {
            <button class="btn" [class.btn-dark]="s.outlets.includes(o)" [class.btn-outline-dark]="!s.outlets.includes(o)" (click)="toggle(o)">{{ o }}</button>
          }
        </div>
      }
      <div class="d-flex gap-2">
        <button class="btn btn-primary" [disabled]="busy() || (working(s.code) && !s.outlets.length)" (click)="saveSel()">Save</button>
        <button class="btn btn-outline-danger" [disabled]="busy()" (click)="clearSel()">Clear</button>
      </div>
    </div>
  }
  @if (error()) { <div class="alert alert-danger mt-2">{{ error() }}</div> }`,
})
export class RosterPage implements OnInit {
  protected readonly dir = inject(DirectoryStore);
  protected readonly auth = inject(AuthStore);
  protected readonly store = inject(RosterStore);
  protected readonly today = todayKL();
  protected readonly codes: ShiftCode[] = SHIFT_CODES;

  protected readonly group = signal<GroupCode>('KGR');
  protected readonly sel = signal<RosterCell | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected readonly canEdit = computed(() => this.auth.role() === 'owner');
  protected readonly weeks = computed(() => (this.store.month() ? weeksOfMonth(this.store.month()) : []));
  protected readonly people = computed(() => this.dir.staffInGroup(this.group()));
  protected readonly groupOutlets = computed<OutletCode[]>(() => this.dir.outletsInGroup(this.group()).map((o) => o.code));
  private readonly times = computed(() => {
    const t: Partial<Record<OutletCode, ShiftTimes>> = {};
    for (const o of this.dir.outlets()) t[o.code] = { aStart: o.a_start, aEnd: o.a_end, bStart: o.b_start, bEnd: o.b_end };
    return t;
  });

  async ngOnInit() {
    await this.dir.load();
    const myGroup = this.auth.me()?.group_code;
    if (myGroup) this.group.set(myGroup);
    await this.run(() => this.store.load(monthOf(this.today)));
  }

  dayName(d: string) { return DAY[weekday(d)]; }
  label(c: RosterCell | undefined) { return cellLabel(c); }
  working(c: ShiftCode) { return isWorking(c); }
  nameOf(id: string) { return this.dir.staff().find((s) => s.id === id)?.short_name ?? ''; }
  ot(staffId: string, dates: string[]) {
    return plannedOt(this.store.cells().filter((c) => c.staffId === staffId && dates.includes(c.date)), this.times());
  }

  changeMonth(m: string) { if (m) { this.sel.set(null); this.run(() => this.store.load(m)); } }

  select(staffId: string, date: string) {
    const c = this.store.cell(staffId, date);
    this.sel.set(c ? { ...c, outlets: [...c.outlets] } : { staffId, date, code: 'A', outlets: [this.groupOutlets()[0]] });
  }
  setCode(code: ShiftCode) {
    this.sel.update((s) => s && { ...s, code, outlets: isWorking(code) ? (s.outlets.length ? s.outlets : [this.groupOutlets()[0]]) : [] });
  }
  toggle(o: OutletCode) { this.sel.update((s) => s && { ...s, outlets: toggleOutlet(s.outlets, o) }); }

  saveSel() { const s = this.sel(); if (s) this.run(async () => { await this.store.setCell(s); this.sel.set(null); }); }
  clearSel() { const s = this.sel(); if (s) this.run(async () => { await this.store.clearCell(s.staffId, s.date); this.sel.set(null); }); }
  autoFill(w: string[]) { this.run(() => this.store.autoFill(this.group(), w)); }
  publish() { this.run(() => this.store.publish()); }

  private async run(fn: () => Promise<unknown>) {
    this.busy.set(true); this.error.set('');
    try { await fn(); } catch (e) { this.error.set((e as Error).message); } finally { this.busy.set(false); }
  }
}
