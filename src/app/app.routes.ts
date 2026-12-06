import { Routes } from '@angular/router';
import { autenticadoGuard, invitadoGuard } from './core/auth/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [invitadoGuard],
    title: 'Iniciar sesión',
    loadComponent: () => import('./features/auth/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'registro',
    canActivate: [invitadoGuard],
    title: 'Crear cuenta',
    loadComponent: () => import('./features/auth/registro.page').then((m) => m.RegistroPage),
  },
  {
    path: '',
    canActivate: [autenticadoGuard],
    loadComponent: () => import('./layout/shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inicio' },
      {
        path: 'inicio',
        title: 'Inicio',
        loadComponent: () => import('./features/inicio/inicio.page').then((m) => m.InicioPage),
      },
      {
        path: 'compras/nueva',
        title: 'Registrar compra',
        loadComponent: () =>
          import('./features/compras/pages/registrar-compra.page').then(
            (m) => m.RegistrarCompraPage,
          ),
      },
      {
        path: 'compras',
        title: 'Compras',
        loadComponent: () =>
          import('./features/compras/pages/compras-lista.page').then((m) => m.ComprasListaPage),
      },
      {
        path: 'proveedores',
        title: 'Proveedores',
        data: { contexto: 'proveedores' },
        loadComponent: () =>
          import('./features/contactos/contactos.page').then((m) => m.ContactosPage),
      },
      {
        path: 'precios',
        title: 'Precios',
        loadComponent: () =>
          import('./features/compras/pages/precios.page').then((m) => m.PreciosPage),
      },
      {
        path: 'ventas/nueva',
        title: 'Registrar venta',
        loadComponent: () =>
          import('./features/ventas/pages/registrar-venta.page').then((m) => m.RegistrarVentaPage),
      },
      {
        path: 'ventas',
        title: 'Ventas',
        loadComponent: () =>
          import('./features/ventas/pages/ventas-lista.page').then((m) => m.VentasListaPage),
      },
      {
        path: 'fabrica',
        title: 'Fábrica',
        loadComponent: () => import('./features/fabrica/fabrica.page').then((m) => m.FabricaPage),
      },
      {
        path: 'fabrica/ventas',
        title: 'Ventas a fábrica',
        data: { modo: 'fabrica' },
        loadComponent: () =>
          import('./features/ventas/pages/ventas-lista.page').then((m) => m.VentasListaPage),
      },
      {
        path: 'fabricas',
        title: 'Fábricas',
        data: { contexto: 'fabricas' },
        loadComponent: () =>
          import('./features/contactos/contactos.page').then((m) => m.ContactosPage),
      },
      {
        path: 'fabrica/nueva',
        title: 'Venta a fábrica',
        data: { modo: 'fabrica' },
        loadComponent: () =>
          import('./features/ventas/pages/registrar-venta.page').then((m) => m.RegistrarVentaPage),
      },
      {
        path: 'compradores',
        title: 'Compradores',
        data: { contexto: 'compradores' },
        loadComponent: () =>
          import('./features/contactos/contactos.page').then((m) => m.ContactosPage),
      },
      {
        path: 'reportes',
        title: 'Reportes',
        loadComponent: () =>
          import('./features/reportes/pages/reportes.page').then((m) => m.ReportesPage),
      },
      {
        path: 'empresa',
        title: 'Mi empresa',
        loadComponent: () => import('./features/empresa/empresa.page').then((m) => m.EmpresaPage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
