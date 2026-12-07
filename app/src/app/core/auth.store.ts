import { Injectable, computed, inject, signal } from '@angular/core';
import type { Session } from '@supabase/supabase-js';
import { SupabaseService } from './supabase.service';
import { environment } from '../../environments/environment';
import { isValidPin, normalizePhone, staffEmail } from './phone';
import type { Role, Staff } from './models';

export type LoginResult = { ok: true } | { ok: false; message: string };

@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly db = inject(SupabaseService).client;
  readonly session = signal<Session | null>(null);
  readonly me = signal<Staff | null>(null);
  readonly ready = signal(false);
  readonly role = computed<Role | null>(() => this.me()?.role ?? null);

  private initPromise?: Promise<void>;

  /** Restores the saved session once; guards await this. */
  init(): Promise<void> {
    this.initPromise ??= (async () => {
      const { data } = await this.db.auth.getSession();
      this.session.set(data.session);
      if (data.session) await this.loadMe();
      this.db.auth.onAuthStateChange((_e, s) => this.session.set(s));
      this.ready.set(true);
    })();
    return this.initPromise;
  }

  async loginStaff(phone: string, pin: string): Promise<LoginResult> {
    const p = normalizePhone(phone);
    if (!p) return { ok: false, message: 'Nombor telefon tidak sah.' };
    if (!isValidPin(pin)) return { ok: false, message: 'PIN mesti 6 digit.' };
    const locked = await this.db.rpc('pin_locked', { p_phone: p });
    if (locked.data === true) return { ok: false, message: 'Akaun dikunci. Hubungi pengurus untuk reset PIN.' };
    const { error } = await this.db.auth.signInWithPassword({ email: staffEmail(p, environment.staffEmailDomain)!, password: pin });
    if (error) {
      const left = await this.db.rpc('register_failed_pin', { p_phone: p });
      const n = typeof left.data === 'number' ? left.data : null;
      return { ok: false, message: n === 0 ? 'Akaun dikunci selepas 5 cubaan.' : `PIN salah.${n !== null ? ` ${n} cubaan lagi.` : ''}` };
    }
    await this.db.rpc('reset_failed_pin');
    return this.afterLogin();
  }

  async loginManager(email: string, password: string): Promise<LoginResult> {
    const { error } = await this.db.auth.signInWithPassword({ email: email.trim(), password });
    if (error) return { ok: false, message: 'Wrong email or password.' };
    return this.afterLogin();
  }

  async logout() {
    await this.db.auth.signOut();
    this.me.set(null);
    this.session.set(null);
  }

  private async afterLogin(): Promise<LoginResult> {
    const { data } = await this.db.auth.getSession();
    this.session.set(data.session);
    await this.loadMe();
    if (!this.me()) {
      await this.db.auth.signOut();
      return { ok: false, message: 'Akaun ini belum aktif. Hubungi pengurus.' };
    }
    return { ok: true };
  }

  private async loadMe() {
    const uid = (await this.db.auth.getUser()).data.user?.id;
    if (!uid) return this.me.set(null);
    const { data } = await this.db
      .from('staff')
      .select('id,user_id,full_name,short_name,phone,role,group_code,position,active,locked')
      .eq('user_id', uid)
      .eq('active', true)
      .eq('locked', false)
      .maybeSingle();
    this.me.set((data as Staff) ?? null);
  }
}
