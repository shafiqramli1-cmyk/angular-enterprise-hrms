import type { GroupCode, OutletCode } from './rules/types';

export type Role = 'owner' | 'supervisor' | 'staff';

export interface Staff {
  id: string;
  user_id: string | null;
  full_name: string;
  short_name: string;
  phone: string;
  role: Role;
  group_code: GroupCode | null;
  position: string | null;
  active: boolean;
  locked: boolean;
}

export interface StaffPrivate {
  staff_id: string;
  ic_no: string | null;
  basic: number;
  allowance: number;
  bank_name: string | null;
  bank_acc: string | null;
  al_days: number;
}

export interface Outlet {
  code: OutletCode;
  group_code: GroupCode;
  name: string;
  lat: number | null;
  lng: number | null;
  radius_m: number;
  a_start: string;
  a_end: string;
  b_start: string;
  b_end: string;
}

export interface Tier { min: number; amount: number }

export interface OutletGroup {
  code: GroupCode;
  name: string;
  tiers: Tier[];
  monthly_target: number | null;
}
