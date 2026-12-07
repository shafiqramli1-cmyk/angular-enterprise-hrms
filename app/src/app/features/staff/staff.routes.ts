import { Routes } from '@angular/router';
import { StaffShell } from './shell.component';

export const STAFF_ROUTES: Routes = [
  {
    path: '',
    component: StaffShell,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'utama' },
      { path: 'utama', loadComponent: () => import('./home.page').then((m) => m.HomePage) },
      { path: 'roster', loadComponent: () => import('./roster.page').then((m) => m.StaffRosterPage) },
      { path: 'jualan', loadComponent: () => import('./soon.page').then((m) => m.SoonPage), data: { title: 'Jualan' } },
      { path: 'saya', loadComponent: () => import('./me.page').then((m) => m.MePage) },
    ],
  },
];
