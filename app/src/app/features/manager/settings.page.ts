import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DirectoryStore } from '../../core/directory.store';
import { SupabaseService, unwrap } from '../../core/supabase.service';
import type { OutletGroup } from '../../core/models';

@Component({
  selector: 'eco-settings-page',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <h1 class="h3 fw-bold">Targets &amp; incentives</h1>
  <p class="text-muted-eco">Daily incentive: when a group's sales for the day reach a tier, every staff working in that group that day earns the amount.</p>
  <div class="row g-3">
    @for (g of draft(); track g.code) {
      <div class="col-12 col-xl-6">
        <form class="card p-3 d-grid gap-2" (ngSubmit)="save(g)">
          <div class="fw-bold">{{ g.name }}</div>
          <label class="form-label">Monthly sales target (RM)<input class="form-control" type="number" step="1" [(ngModel)]="g.monthly_target" name="t"></label>
          <div class="fw-semibold small">Daily tiers</div>
          @for (t of g.tiers; track $index) {
            <div class="d-flex gap-2 align-items-end">
              <label class="form-label mb-0 flex-fill">Sales ≥ RM<input class="form-control" type="number" [(ngModel)]="t.min" [name]="'min' + $index"></label>
              <label class="form-label mb-0 flex-fill">Pays RM each<input class="form-control" type="number" [(ngModel)]="t.amount" [name]="'amt' + $index"></label>
              <button type="button" class="btn btn-outline-danger" (click)="g.tiers.splice($index, 1)" aria-label="Remove tier">×</button>
            </div>
          }
          <button type="button" class="btn btn-outline-dark" (click)="g.tiers.push({ min: 0, amount: 0 })">Add tier</button>
          <button class="btn btn-primary">Save {{ g.name }}</button>
        </form>
      </div>
    }
  </div>
  @if (msg()) { <div class="alert alert-info mt-3">{{ msg() }}</div> }`,
})
export class SettingsPage implements OnInit {
  private readonly dir = inject(DirectoryStore);
  private readonly db = inject(SupabaseService).client;
  protected readonly draft = signal<OutletGroup[]>([]);
  protected readonly msg = signal('');

  async ngOnInit() {
    await this.dir.load();
    this.draft.set(this.dir.groups().map((g) => ({ ...g, tiers: (g.tiers ?? []).map((t) => ({ ...t })) })));
  }

  async save(g: OutletGroup) {
    const tiers = g.tiers.filter((t) => t.min > 0 && t.amount > 0).sort((a, b) => a.min - b.min);
    try {
      unwrap(await this.db.from('outlet_groups').update({ tiers, monthly_target: g.monthly_target || null }).eq('code', g.code));
      await this.dir.load(true);
      this.msg.set(`${g.name} saved.`);
    } catch (e) { this.msg.set((e as Error).message); }
  }
}
