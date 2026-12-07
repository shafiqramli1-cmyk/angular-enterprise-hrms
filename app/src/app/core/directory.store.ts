import { Injectable, computed, inject, signal } from '@angular/core';
import { SupabaseService, unwrap } from './supabase.service';
import type { Outlet, OutletGroup, Staff } from './models';
import type { GroupCode } from './rules/types';

/** Staff, outlets and groups: small, read often, loaded once and cached. */
@Injectable({ providedIn: 'root' })
export class DirectoryStore {
  private readonly db = inject(SupabaseService).client;
  readonly staff = signal<Staff[]>([]);
  readonly outlets = signal<Outlet[]>([]);
  readonly groups = signal<OutletGroup[]>([]);
  readonly loaded = signal(false);

  readonly activeStaff = computed(() => this.staff().filter((s) => s.active && s.role !== 'owner'));

  staffInGroup(group: GroupCode) {
    return this.activeStaff().filter((s) => s.group_code === group);
  }
  outletsInGroup(group: GroupCode) {
    return this.outlets().filter((o) => o.group_code === group);
  }

  async load(force = false) {
    if (this.loaded() && !force) return;
    const [staff, outlets, groups] = await Promise.all([
      this.db.from('staff').select('id,user_id,full_name,short_name,phone,role,group_code,position,active,locked').order('group_code').order('short_name'),
      this.db.from('outlets').select('*').order('code'),
      this.db.from('outlet_groups').select('*').order('code'),
    ]);
    this.staff.set(unwrap(staff) as Staff[]);
    this.outlets.set(unwrap(outlets) as Outlet[]);
    this.groups.set(unwrap(groups) as OutletGroup[]);
    this.loaded.set(true);
  }
}
