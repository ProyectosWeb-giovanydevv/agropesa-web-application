import { Routes } from '@angular/router';

/** Screens of the platform administration, only for the `PLATFORM_ADMIN` role. */
export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./layout/admin-shell').then((m) => m.AdminShell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'requests' },
      {
        path: 'requests',
        title: 'Solicitudes',
        loadComponent: () => import('./pages/requests.page').then((m) => m.RequestsPage),
      },
      {
        path: 'companies',
        title: 'Empresas',
        loadComponent: () => import('./pages/companies.page').then((m) => m.CompaniesPage),
      },
      {
        path: 'companies/:id',
        title: 'Detalle de empresa',
        loadComponent: () => import('./pages/company-detail.page').then((m) => m.CompanyDetailPage),
      },
      {
        path: 'users',
        title: 'Usuarios',
        loadComponent: () => import('./pages/users.page').then((m) => m.UsersPage),
      },
    ],
  },
];
