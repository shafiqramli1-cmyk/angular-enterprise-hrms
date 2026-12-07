import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthStore } from '../../core/auth.store';

@Component({
  selector: 'eco-manager-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .side { background: var(--eco-ink); color: #fff; flex: 1 1 220px; max-width: 240px; }
    .side a { color: #C9D4CC; text-decoration: none; border-radius: .625rem; padding: .7rem .8rem; font-weight: 600; display: block; }
    .side a.active { background: var(--eco-accent); color: #fff; }
    .side a:hover:not(.active) { background: #2A382F; color: #fff; }
    @media (max-width: 767px) { .side { max-width: none; } .side nav { display: flex; flex-wrap: wrap; gap: .25rem; } }
  `,
  template: `
  <div class="d-flex flex-wrap min-vh-100">
    <aside class="side p-3 d-flex flex-column gap-1">
      <div class="fs-5 fw-bold px-2 pb-3">Eco District HR</div>
      <nav class="d-grid gap-1">
        @for (n of nav(); track n.path) {
          <a [routerLink]="n.path" routerLinkActive="active">{{ n.label }}</a>
        }
      </nav>
      <div class="mt-auto pt-3 small text-white-50 px-2">
        {{ auth.me()?.short_name }} · {{ auth.role() }}
        <button type="button" class="btn btn-sm btn-outline-light w-100 mt-2" (click)="logout()">Sign out</button>
      </div>
    </aside>
    <main class="flex-grow-1 p-3 p-md-4" style="flex: 999 1 560px; min-width: 0">
      <router-outlet />
    </main>
  </div>`,
})
export class ManagerShell {
  protected readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  protected readonly nav = computed(() => {
    const all = [
      { path: 'overview', label: 'Overview' },
      { path: 'roster', label: 'Roster' },
      { path: 'attendance', label: 'Attendance' },
      { path: 'staff', label: 'Staff', owner: true },
      { path: 'outlets', label: 'Outlets', owner: true },
      { path: 'settings', label: 'Targets & incentives', owner: true },
    ];
    return all.filter((n) => !n.owner || this.auth.role() === 'owner');
  });
  async logout() {
    await this.auth.logout();
    await this.router.navigateByUrl('/login');
  }
}
