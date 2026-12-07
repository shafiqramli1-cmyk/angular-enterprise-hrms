import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthStore } from '../../core/auth.store';
import { todayKL } from '../../core/dates';

@Component({
  selector: 'eco-staff-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: flex; flex-direction: column; min-height: 100dvh; max-width: 560px; margin: 0 auto; }
    header { background: var(--eco-ink); color: #fff; }
    nav { position: sticky; bottom: 0; background: #fff; border-top: 1px solid var(--eco-line); display: grid; grid-template-columns: repeat(4, 1fr); padding: .25rem .5rem calc(.5rem + env(safe-area-inset-bottom)); }
    nav a { min-height: 52px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: .25rem; color: var(--eco-muted); text-decoration: none; font-weight: 600; font-size: .8rem; }
    nav a::before { content: ''; width: 22px; height: 4px; border-radius: 2px; background: transparent; }
    nav a.active { color: var(--eco-accent); }
    nav a.active::before { background: var(--eco-accent); }
  `,
  template: `
  <header class="px-3 py-3 d-flex justify-content-between align-items-center">
    <div><div class="small" style="color:#B9C7BE">{{ today }}</div><div class="fs-5 fw-bold">Hai, {{ auth.me()?.short_name }}</div></div>
    <span class="rounded-circle d-flex align-items-center justify-content-center fw-bold" style="width:38px;height:38px;background:#17804A">{{ auth.me()?.short_name?.[0] }}</span>
  </header>
  <main class="flex-grow-1 p-3"><router-outlet /></main>
  <nav aria-label="Menu">
    <a routerLink="utama" routerLinkActive="active">Utama</a>
    <a routerLink="roster" routerLinkActive="active">Roster</a>
    <a routerLink="jualan" routerLinkActive="active">Jualan</a>
    <a routerLink="saya" routerLinkActive="active">Saya</a>
  </nav>`,
})
export class StaffShell {
  protected readonly auth = inject(AuthStore);
  protected readonly today = new Intl.DateTimeFormat('ms-MY', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date());
  protected readonly todayKey = todayKL();
}
