import { Routes } from '@angular/router';
import {
  adminGuard,
  authGuard,
  blockedGuard,
  guestGuard,
  pendingGuard,
  sessionGuard,
} from './core/auth/auth.guard';

/**
 * Application routes. Guest-only screens (login, sign-up), public legal pages, screens about the
 * state of the account, the administration area, and the authenticated shell with every feature
 * screen. All of them are lazily loaded.
 */
export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    title: 'Iniciar sesión',
    loadComponent: () => import('./features/auth/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'sign-up',
    canActivate: [guestGuard],
    title: 'Crear cuenta',
    loadComponent: () => import('./features/auth/sign-up.page').then((m) => m.SignUpPage),
  },
  {
    path: 'terms',
    title: 'Términos y Condiciones',
    data: { text: 'terms' },
    loadComponent: () => import('./features/legal/legal.page').then((m) => m.LegalPage),
  },
  {
    path: 'privacy',
    title: 'Política de Privacidad',
    data: { text: 'privacy' },
    loadComponent: () => import('./features/legal/legal.page').then((m) => m.LegalPage),
  },
  {
    path: 'account-pending',
    canActivate: [pendingGuard],
    title: 'Cuenta en revisión',
    loadComponent: () =>
      import('./features/auth/account-status.page').then((m) => m.AccountStatusPage),
  },
  {
    path: 'account-blocked',
    canActivate: [blockedGuard],
    title: 'Cuenta sin acceso',
    loadComponent: () =>
      import('./features/auth/account-status.page').then((m) => m.AccountStatusPage),
  },
  {
    path: 'change-password',
    canActivate: [sessionGuard],
    title: 'Cambiar contraseña',
    loadComponent: () =>
      import('./features/auth/change-password.page').then((m) => m.ChangePasswordPage),
  },
  {
    path: 'admin',
    canActivate: [adminGuard],
    loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'home' },
      {
        path: 'home',
        title: 'Inicio',
        loadComponent: () => import('./features/home/home.page').then((m) => m.HomePage),
      },
      {
        path: 'purchases/new',
        title: 'Registrar compra',
        loadComponent: () =>
          import('./features/purchases/pages/register-purchase.page').then(
            (m) => m.RegisterPurchasePage,
          ),
      },
      {
        path: 'purchases/:id/edit',
        title: 'Editar compra',
        loadComponent: () =>
          import('./features/purchases/pages/register-purchase.page').then(
            (m) => m.RegisterPurchasePage,
          ),
      },
      {
        path: 'purchases',
        title: 'Compras',
        loadComponent: () =>
          import('./features/purchases/pages/purchase-list.page').then((m) => m.PurchaseListPage),
      },
      {
        path: 'suppliers',
        title: 'Proveedores',
        data: { context: 'suppliers' },
        loadComponent: () =>
          import('./features/partners/partners.page').then((m) => m.PartnersPage),
      },
      {
        path: 'prices',
        title: 'Precios',
        loadComponent: () =>
          import('./features/purchases/pages/prices.page').then((m) => m.PricesPage),
      },
      {
        path: 'sales/new',
        title: 'Registrar venta',
        loadComponent: () =>
          import('./features/sales/pages/register-sale.page').then((m) => m.RegisterSalePage),
      },
      {
        path: 'sales/:id/edit',
        title: 'Corregir venta',
        loadComponent: () =>
          import('./features/sales/pages/register-sale.page').then((m) => m.RegisterSalePage),
      },
      {
        path: 'sales',
        title: 'Ventas',
        loadComponent: () =>
          import('./features/sales/pages/sale-list.page').then((m) => m.SaleListPage),
      },
      {
        path: 'factory',
        title: 'Fábrica',
        loadComponent: () => import('./features/factory/factory.page').then((m) => m.FactoryPage),
      },
      {
        path: 'factory/sales',
        title: 'Ventas a fábrica',
        data: { mode: 'factory' },
        loadComponent: () =>
          import('./features/sales/pages/sale-list.page').then((m) => m.SaleListPage),
      },
      {
        path: 'factory/sales/:id/edit',
        title: 'Corregir venta a fábrica',
        data: { mode: 'factory' },
        loadComponent: () =>
          import('./features/sales/pages/register-sale.page').then((m) => m.RegisterSalePage),
      },
      {
        path: 'factories',
        title: 'Fábricas',
        data: { context: 'factories' },
        loadComponent: () =>
          import('./features/partners/partners.page').then((m) => m.PartnersPage),
      },
      {
        path: 'factory/new',
        title: 'Venta a fábrica',
        data: { mode: 'factory' },
        loadComponent: () =>
          import('./features/sales/pages/register-sale.page').then((m) => m.RegisterSalePage),
      },
      {
        path: 'buyers',
        title: 'Compradores',
        data: { context: 'buyers' },
        loadComponent: () =>
          import('./features/partners/partners.page').then((m) => m.PartnersPage),
      },
      {
        path: 'reports',
        title: 'Reportes',
        loadComponent: () =>
          import('./features/reports/pages/reports.page').then((m) => m.ReportsPage),
      },
      {
        path: 'company',
        title: 'Mi empresa',
        loadComponent: () => import('./features/company/company.page').then((m) => m.CompanyPage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
