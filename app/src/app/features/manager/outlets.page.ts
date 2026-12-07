import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DirectoryStore } from '../../core/directory.store';
import { SupabaseService, unwrap } from '../../core/supabase.service';
import { parseLatLng } from '../../core/maps';
import type { Outlet } from '../../core/models';

@Component({
  selector: 'eco-outlets-page',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <h1 class="h3 fw-bold">Outlets</h1>
  <p class="text-muted-eco">Shift times drive OT and the clock-in window. The map pin and radius drive the GPS check.</p>
  <div class="row g-3">
    @for (o of draft(); track o.code) {
      <div class="col-12 col-xl-6">
        <form class="card p-3 d-grid gap-2" (ngSubmit)="save(o)">
          <div class="d-flex justify-content-between"><span class="fw-bold">{{ o.name }}</span><span class="chip shift-OFF">{{ o.code }}</span></div>
          <div class="row g-2">
            <label class="col-6 col-md-3 form-label">A start<input class="form-control" type="time" [(ngModel)]="o.a_start" name="as"></label>
            <label class="col-6 col-md-3 form-label">A end<input class="form-control" type="time" [(ngModel)]="o.a_end" name="ae"></label>
            <label class="col-6 col-md-3 form-label">B start<input class="form-control" type="time" [(ngModel)]="o.b_start" name="bs"></label>
            <label class="col-6 col-md-3 form-label">B end<input class="form-control" [(ngModel)]="o.b_end" name="be" placeholder="24:00"></label>
          </div>
          <label class="form-label">Google Maps link or "lat, lng"
            <input class="form-control" [ngModel]="''" (ngModelChange)="pin(o, $event)" name="maps" placeholder="https://www.google.com/maps/place/…/@6.44,100.19,17z">
          </label>
          <div class="small text-muted-eco">Pin: {{ o.lat ?? '—' }}, {{ o.lng ?? '—' }} @if (pinError()[o.code]) { <span class="text-danger">· {{ pinError()[o.code] }}</span> }</div>
          <label class="form-label">GPS radius (m)<input class="form-control" type="number" min="20" max="2000" [(ngModel)]="o.radius_m" name="r"></label>
          <button class="btn btn-primary justify-self-start">Save {{ o.code }}</button>
        </form>
      </div>
    }
  </div>
  @if (msg()) { <div class="alert alert-info mt-3">{{ msg() }}</div> }`,
})
export class OutletsPage implements OnInit {
  private readonly dir = inject(DirectoryStore);
  private readonly db = inject(SupabaseService).client;
  protected readonly draft = signal<Outlet[]>([]);
  protected readonly msg = signal('');
  protected readonly pinError = signal<Record<string, string>>({});

  async ngOnInit() {
    await this.dir.load();
    this.draft.set(this.dir.outlets().map((o) => ({ ...o })));
  }

  pin(o: Outlet, text: string) {
    const p = parseLatLng(text);
    this.pinError.update((e) => ({ ...e, [o.code]: text && !p ? 'Open the link in a browser and copy the long URL, or type "lat, lng".' : '' }));
    if (p) { o.lat = p.lat; o.lng = p.lng; this.draft.update((d) => [...d]); }
  }

  async save(o: Outlet) {
    try {
      unwrap(await this.db.from('outlets').update({ a_start: o.a_start, a_end: o.a_end, b_start: o.b_start, b_end: o.b_end, lat: o.lat, lng: o.lng, radius_m: o.radius_m }).eq('code', o.code));
      await this.dir.load(true);
      this.msg.set(`${o.name} saved.`);
    } catch (e) { this.msg.set((e as Error).message); }
  }
}
