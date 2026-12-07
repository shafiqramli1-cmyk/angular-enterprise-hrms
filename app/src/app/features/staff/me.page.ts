import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthStore } from '../../core/auth.store';

@Component({
  selector: 'eco-staff-me',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <h1 class="h5 fw-bold">Saya</h1>
  <div class="card p-3 mb-3"><div class="fw-semibold">{{ auth.me()?.full_name }}</div><div class="small text-muted-eco">{{ auth.me()?.position }}</div></div>
  <div class="card p-3 mb-3 text-muted-eco">Slip gaji, baki cuti dan mohon cuti akan datang tidak lama lagi.</div>
  @if (auth.role() === 'supervisor') { <a class="btn btn-outline-dark w-100 mb-2" href="/m">Buka dashboard supervisor</a> }
  <button class="btn btn-outline-danger w-100" (click)="logout()">Log keluar</button>`,
})
export class MePage {
  protected readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  async logout() { await this.auth.logout(); await this.router.navigateByUrl('/login'); }
}
