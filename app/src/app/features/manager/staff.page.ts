import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DirectoryStore } from '../../core/directory.store';
import { SupabaseService, unwrap } from '../../core/supabase.service';
import { normalizePhone, isValidPin } from '../../core/phone';
import type { Staff, StaffPrivate } from '../../core/models';

@Component({
  selector: 'eco-staff-page',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="d-flex flex-wrap gap-2 justify-content-between align-items-center mb-3">
    <h1 class="h3 fw-bold mb-0">Staff</h1>
    <button class="btn btn-primary" (click)="edit(null)">Add staff</button>
  </div>
  <div class="card p-2 mb-3" style="overflow-x:auto">
    <table class="table align-middle mb-0">
      <thead><tr><th>Name</th><th>Phone</th><th>Group</th><th>Role</th><th>Login</th><th></th></tr></thead>
      <tbody>
        @for (s of dir.staff(); track s.id) {
          <tr [class.text-muted]="!s.active">
            <td><div class="fw-semibold">{{ s.short_name }}</div><div class="small text-muted-eco">{{ s.full_name }}</div></td>
            <td>{{ s.phone }}</td><td>{{ s.group_code ?? '—' }}</td><td>{{ s.role }}</td>
            <td>
              @if (s.locked) { <span class="chip shift-UPL">Locked</span> }
              @else if (s.user_id) { <span class="chip shift-F">Active</span> }
              @else { <span class="chip shift-OFF">No PIN yet</span> }
            </td>
            <td class="text-end"><button class="btn btn-sm btn-outline-dark" (click)="edit(s)">Edit</button></td>
          </tr>
        }
      </tbody>
    </table>
  </div>

  @if (open()) {
    <form class="card p-3 d-grid gap-3" style="max-width:760px" [formGroup]="form" (ngSubmit)="save()">
      <h2 class="h5 fw-bold mb-0">{{ editingId() ? 'Edit staff' : 'New staff' }}</h2>
      <div class="row g-2">
        <label class="col-md-8 form-label">Full name (as per IC)<input class="form-control" formControlName="full_name"></label>
        <label class="col-md-4 form-label">Short name<input class="form-control" formControlName="short_name"></label>
        <label class="col-md-4 form-label">Phone<input class="form-control" formControlName="phone" inputmode="tel"></label>
        <label class="col-md-4 form-label">Group
          <select class="form-select" formControlName="group_code"><option value="KGR">Kangar</option><option value="PNG">Bayan Lepas + Bukit Mertajam</option><option value="">— (owner)</option></select>
        </label>
        <label class="col-md-4 form-label">Role
          <select class="form-select" formControlName="role"><option value="staff">Staff</option><option value="supervisor">Supervisor</option><option value="owner">Owner</option></select>
        </label>
        <label class="col-md-6 form-label">Position<input class="form-control" formControlName="position"></label>
        <label class="col-md-6 form-check mt-4 ms-2"><input class="form-check-input" type="checkbox" formControlName="active"> Active</label>
      </div>
      <h3 class="h6 fw-bold mb-0">Pay &amp; bank (owner only)</h3>
      <div class="row g-2">
        <label class="col-md-4 form-label">Basic (RM)<input class="form-control" type="number" step="0.01" formControlName="basic"></label>
        <label class="col-md-4 form-label">Allowance (RM)<input class="form-control" type="number" step="0.01" formControlName="allowance"></label>
        <label class="col-md-4 form-label">AL days / year<input class="form-control" type="number" formControlName="al_days"></label>
        <label class="col-md-4 form-label">IC no.<input class="form-control" formControlName="ic_no"></label>
        <label class="col-md-4 form-label">Bank<input class="form-control" formControlName="bank_name"></label>
        <label class="col-md-4 form-label">Account no.<input class="form-control" formControlName="bank_acc"></label>
      </div>
      @if (editingId()) {
        <div class="d-flex flex-wrap gap-2 align-items-end">
          <label class="form-label mb-0">New 6-digit PIN<input class="form-control" [value]="pin()" (input)="pin.set($any($event.target).value)" inputmode="numeric" maxlength="6"></label>
          <button type="button" class="btn btn-outline-primary" (click)="setPin()" [disabled]="busy()">Set PIN &amp; unlock</button>
        </div>
      }
      @if (msg()) { <div class="alert py-2 mb-0" [class.alert-danger]="isError()" [class.alert-success]="!isError()">{{ msg() }}</div> }
      <div class="d-flex gap-2">
        <button class="btn btn-primary" [disabled]="busy() || form.invalid">Save</button>
        <button type="button" class="btn btn-outline-secondary" (click)="open.set(false)">Close</button>
      </div>
    </form>
  }`,
})
export class StaffPage implements OnInit {
  protected readonly dir = inject(DirectoryStore);
  private readonly db = inject(SupabaseService).client;
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly open = signal(false);
  protected readonly editingId = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly msg = signal('');
  protected readonly isError = signal(false);
  protected readonly pin = signal('');

  protected readonly form = this.fb.group({
    full_name: ['', Validators.required], short_name: ['', Validators.required], phone: ['', Validators.required],
    group_code: ['KGR'], role: ['staff'], position: [''], active: [true],
    basic: [0], allowance: [0], al_days: [8], ic_no: [''], bank_name: [''], bank_acc: [''],
  });

  async ngOnInit() { await this.dir.load(); }

  async edit(s: Staff | null) {
    this.msg.set(''); this.pin.set('');
    this.editingId.set(s?.id ?? null);
    this.form.reset();
    if (s) {
      const priv = (await this.db.from('staff_private').select('*').eq('staff_id', s.id).maybeSingle()).data as StaffPrivate | null;
      this.form.patchValue({ ...s, group_code: s.group_code ?? '', position: s.position ?? '', ...(priv ?? {}), ic_no: priv?.ic_no ?? '', bank_name: priv?.bank_name ?? '', bank_acc: priv?.bank_acc ?? '' });
    }
    this.open.set(true);
  }

  async save() {
    const v = this.form.getRawValue();
    const phone = normalizePhone(v.phone);
    if (!phone) return this.show('Phone number is not valid.', true);
    this.busy.set(true);
    try {
      const staffRow = { full_name: v.full_name.trim(), short_name: v.short_name.trim(), phone, group_code: v.group_code || null, role: v.role, position: v.position || null, active: v.active };
      const id = this.editingId();
      const saved = id
        ? unwrap(await this.db.from('staff').update(staffRow).eq('id', id).select('id').single())
        : unwrap(await this.db.from('staff').insert(staffRow).select('id').single());
      const staffId = (saved as unknown as { id: string }).id;
      unwrap(await this.db.from('staff_private').upsert({ staff_id: staffId, basic: v.basic, allowance: v.allowance, al_days: v.al_days, ic_no: v.ic_no || null, bank_name: v.bank_name || null, bank_acc: v.bank_acc || null }));
      this.editingId.set(staffId);
      await this.dir.load(true);
      this.show('Saved.');
    } catch (e) {
      this.show((e as Error).message, true);
    } finally { this.busy.set(false); }
  }

  async setPin() {
    if (!isValidPin(this.pin())) return this.show('PIN must be 6 digits.', true);
    this.busy.set(true);
    const { error } = await this.db.functions.invoke('admin-staff', { body: { staffId: this.editingId(), pin: this.pin() } });
    this.busy.set(false);
    if (error) return this.show('Could not set PIN: ' + error.message, true);
    this.pin.set('');
    await this.dir.load(true);
    this.show('PIN set. Tell the staff member their new PIN in person.');
  }

  private show(m: string, err = false) { this.msg.set(m); this.isError.set(err); }
}
