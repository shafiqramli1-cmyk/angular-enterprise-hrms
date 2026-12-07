import { Routes } from '@angular/router';
import { ManagerShell } from './shell.component';
import { roleGuard } from '../../core/role.guard';

export const MANAGER_ROUTES: Routes = [
  {
    path: '',
    component: ManagerShell,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'overview' },
      { path: 'overview', loadComponent: () => import('./overview.page').then((m) => m.OverviewPage) },
      { path: 'roster', loadComponent: () => import('./roster.page').then((m) => m.RosterPage) },
      { path: 'attendance', loadComponent: () => import('./attendance.page').then((m) => m.AttendancePage) },
      { path: 'staff', canMatch: [roleGuard('owner')], loadComponent: () => import('./staff.page').then((m) => m.StaffPage) },
      { path: 'outlets', canMatch: [roleGuard('owner')], loadComponent: () => import('./outlets.page').then((m) => m.OutletsPage) },
      { path: 'settings', canMatch: [roleGuard('owner')], loadComponent: () => import('./settings.page').then((m) => m.SettingsPage) },
    ],
  },
];
