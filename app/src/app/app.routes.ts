import { Routes } from '@angular/router';
import { guestGuard, roleGuard } from './core/role.guard';

export const routes: Routes = [
  { path: 'login', canMatch: [guestGuard], loadComponent: () => import('./features/auth/login.page').then((m) => m.LoginPage) },
  { path: 's', canMatch: [roleGuard('staff', 'supervisor')], loadChildren: () => import('./features/staff/staff.routes').then((m) => m.STAFF_ROUTES) },
  { path: 'm', canMatch: [roleGuard('owner', 'supervisor')], loadChildren: () => import('./features/manager/manager.routes').then((m) => m.MANAGER_ROUTES) },
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: '**', redirectTo: 'login' },
];
