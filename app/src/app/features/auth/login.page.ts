import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthStore } from '../../core/auth.store';
import { homeFor } from '../../core/home-for';

@Component({
  selector: 'eco-login',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <main class="min-vh-100 d-flex align-items-center justify-content-center p-3">
    <div class="card p-4" style="width:100%;max-width:380px">
      <h1 class="h4 fw-bold mb-1">Eco District HR</h1>
      <p class="text-muted-eco mb-3">{{ mode() === 'staff' ? 'Log masuk staf' : 'Manager sign in' }}</p>

      @if (mode() === 'staff') {
        <form [formGroup]="staffForm" (ngSubmit)="submitStaff()" class="d-grid gap-3">
          <label class="form-label mb-0">Nombor telefon
            <input class="form-control form-control-lg" formControlName="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="013-570 6570">
          </label>
          <label class="form-label mb-0">PIN (6 digit)
            <input class="form-control form-control-lg" formControlName="pin" type="password" inputmode="numeric" maxlength="6" autocomplete="current-password">
          </label>
          <button class="btn btn-primary btn-lg" [disabled]="busy()">{{ busy() ? 'Sebentar…' : 'Log masuk' }}</button>
        </form>
      } @else {
        <form [formGroup]="managerForm" (ngSubmit)="submitManager()" class="d-grid gap-3">
          <label class="form-label mb-0">Email
            <input class="form-control form-control-lg" formControlName="email" type="email" autocomplete="username">
          </label>
          <label class="form-label mb-0">Password
            <input class="form-control form-control-lg" formControlName="password" type="password" autocomplete="current-password">
          </label>
          <button class="btn btn-dark btn-lg" [disabled]="busy()">{{ busy() ? 'Signing in…' : 'Sign in' }}</button>
        </form>
      }

      @if (error()) { <div class="alert alert-danger mt-3 mb-0 py-2" role="alert">{{ error() }}</div> }

      <button type="button" class="btn btn-link mt-3" (click)="toggle()">
        {{ mode() === 'staff' ? 'Manager? Sign in with email' : 'Staf? Log masuk dengan telefon' }}
      </button>
    </div>
  </main>`,
})
export class LoginPage {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder).nonNullable;

  readonly mode = signal<'staff' | 'manager'>('staff');
  readonly busy = signal(false);
  readonly error = signal('');

  readonly staffForm = this.fb.group({ phone: ['', Validators.required], pin: ['', Validators.required] });
  readonly managerForm = this.fb.group({ email: ['', [Validators.required, Validators.email]], password: ['', Validators.required] });

  toggle() {
    this.mode.update((m) => (m === 'staff' ? 'manager' : 'staff'));
    this.error.set('');
  }

  async submitStaff() {
    const { phone, pin } = this.staffForm.getRawValue();
    await this.run(() => this.auth.loginStaff(phone, pin));
  }

  async submitManager() {
    const { email, password } = this.managerForm.getRawValue();
    await this.run(() => this.auth.loginManager(email, password));
  }

  private async run(fn: () => Promise<{ ok: boolean; message?: string }>) {
    this.busy.set(true);
    this.error.set('');
    try {
      const res = await fn();
      if (res.ok) await this.router.navigateByUrl(homeFor(this.auth.role()));
      else this.error.set(res.message ?? 'Error');
    } catch {
      this.error.set('Tiada sambungan. Cuba lagi.');
    } finally {
      this.busy.set(false);
    }
  }
}
