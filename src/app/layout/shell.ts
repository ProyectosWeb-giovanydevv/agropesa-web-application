import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { NgTemplateOutlet } from '@angular/common';
import { APP_INFO } from '../core/app-info';
import { AuthStore } from '../core/auth/auth.store';
import { EmpresaStore } from '../core/empresa/empresa.store';
import { environment } from '../../environments/environment';
import { Icono, NombreIcono } from '../shared/ui/icono';
import { LogoMarca } from '../shared/ui/logo-marca';

interface ItemMenu {
  readonly ruta: string;
  readonly etiqueta: string;
  readonly icono: NombreIcono;
  readonly exacto?: boolean;
}

interface GrupoMenu {
  readonly id: string;
  readonly titulo: string;
  readonly icono: NombreIcono;
  readonly items: readonly ItemMenu[];
}

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NgTemplateOutlet, Icono, LogoMarca],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell implements OnInit {
  protected readonly auth = inject(AuthStore);
  protected readonly empresaStore = inject(EmpresaStore);
  protected readonly app = APP_INFO;
  protected readonly modoDemo = environment.useMock;
  protected readonly menuAbierto = signal(false);

  protected readonly principales: readonly ItemMenu[] = [
    { ruta: '/inicio', etiqueta: 'Inicio', icono: 'inicio' },
  ];

  /** Secciones plegables: se abren al pulsarlas. */
  protected readonly grupos: readonly GrupoMenu[] = [
    {
      id: 'compras',
      titulo: 'Compras',
      icono: 'balanza',
      items: [
        { ruta: '/compras/nueva', etiqueta: 'Registrar compra', icono: 'mas' },
        { ruta: '/compras', etiqueta: 'Compras', icono: 'lista', exacto: true },
        { ruta: '/proveedores', etiqueta: 'Proveedores', icono: 'agricultor' },
        { ruta: '/precios', etiqueta: 'Precios', icono: 'precio' },
      ],
    },
    {
      id: 'ventas',
      titulo: 'Ventas',
      icono: 'venta',
      items: [
        { ruta: '/ventas/nueva', etiqueta: 'Registrar venta', icono: 'mas' },
        { ruta: '/ventas', etiqueta: 'Ventas', icono: 'recibo', exacto: true },
        { ruta: '/compradores', etiqueta: 'Compradores', icono: 'compradores' },
      ],
    },
    {
      id: 'fabrica',
      titulo: 'Fábrica',
      icono: 'fabrica',
      items: [
        { ruta: '/fabrica', etiqueta: 'Stock de pasa y merma', icono: 'balanza', exacto: true },
        { ruta: '/fabrica/nueva', etiqueta: 'Registrar venta a fábrica', icono: 'mas' },
        { ruta: '/fabrica/ventas', etiqueta: 'Ventas a fábrica', icono: 'recibo' },
        { ruta: '/fabricas', etiqueta: 'Fábricas', icono: 'empresa' },
      ],
    },
  ];

  protected readonly secundarios: readonly ItemMenu[] = [
    { ruta: '/reportes', etiqueta: 'Reportes', icono: 'reporte' },
    { ruta: '/empresa', etiqueta: 'Mi empresa', icono: 'empresa' },
  ];

  private readonly abiertos = signal<ReadonlySet<string>>(new Set());

  constructor() {
    // Abre automáticamente la sección de la pantalla actual.
    const router = inject(Router);
    router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        const url = router.url;
        const grupo = this.grupos.find((g) =>
          g.items.some((i) => url === i.ruta || url.startsWith(i.ruta + '/')),
        );
        if (grupo) this.abiertos.update((s) => new Set([...s, grupo.id]));
      });
  }

  protected estaAbierto(id: string): boolean {
    return this.abiertos().has(id);
  }

  protected alternarGrupo(id: string): void {
    this.abiertos.update((s) => {
      const nuevo = new Set(s);
      if (nuevo.has(id)) nuevo.delete(id);
      else nuevo.add(id);
      return nuevo;
    });
  }

  ngOnInit(): void {
    void this.empresaStore.cargar();
  }

  protected alternarMenu(): void {
    this.menuAbierto.update((v) => !v);
  }

  protected cerrarMenu(): void {
    this.menuAbierto.set(false);
  }
}
