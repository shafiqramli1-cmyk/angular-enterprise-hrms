import type { Role } from './models';

export function homeFor(role: Role | null | undefined): string {
  if (role === 'staff') return '/s';
  if (role === 'owner' || role === 'supervisor') return '/m';
  return '/login';
}
