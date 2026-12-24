import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { NgTemplateOutlet } from '@angular/common';
import { APP_INFO } from '../core/app-info';
import { AuthStore } from '../core/auth/auth.store';
import { CompanyStore } from '../core/company/company.store';
import { environment } from '../../environments/environment';
import { Icon, IconName } from '../shared/ui/icon';
import { BrandLogo } from '../shared/ui/brand-logo';
import { LegalLinks } from '../shared/ui/legal-links';

interface MenuItem {
  readonly route: string;
  readonly label: string;
  readonly icon: IconName;
  readonly exact?: boolean;
}

interface MenuGroup {
  readonly id: string;
  readonly title: string;
  readonly icon: IconName;
  readonly items: readonly MenuItem[];
}

/** Authenticated layout: collapsible sidebar navigation plus the routed content. */
@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    NgTemplateOutlet,
    Icon,
    BrandLogo,
    LegalLinks,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell implements OnInit {
  protected readonly auth = inject(AuthStore);
  protected readonly companyStore = inject(CompanyStore);
  protected readonly app = APP_INFO;
  protected readonly demoMode = environment.useMock;
  protected readonly menuOpen = signal(false);

  protected readonly main: readonly MenuItem[] = [
    { route: '/home', label: 'Inicio', icon: 'home' },
  ];

  /** Collapsible sections: they open when clicked. */
  protected readonly groups: readonly MenuGroup[] = [
    {
      id: 'purchases',
      title: 'Compras',
      icon: 'scale',
      items: [
        { route: '/purchases/new', label: 'Registrar compra', icon: 'plus' },
        { route: '/purchases', label: 'Compras', icon: 'list', exact: true },
        { route: '/suppliers', label: 'Proveedores', icon: 'farmer' },
        { route: '/prices', label: 'Precios', icon: 'price' },
      ],
    },
    {
      id: 'sales',
      title: 'Ventas',
      icon: 'sale',
      items: [
        { route: '/sales/new', label: 'Registrar venta', icon: 'plus' },
        { route: '/sales', label: 'Ventas', icon: 'receipt', exact: true },
        { route: '/buyers', label: 'Compradores', icon: 'buyers' },
      ],
    },
    {
      id: 'factory',
      title: 'Fábrica',
      icon: 'factory',
      items: [
        { route: '/factory', label: 'Stock de pasa y merma', icon: 'scale', exact: true },
        { route: '/factory/new', label: 'Registrar venta a fábrica', icon: 'plus' },
        { route: '/factory/sales', label: 'Ventas a fábrica', icon: 'receipt' },
        { route: '/factories', label: 'Fábricas', icon: 'company' },
      ],
    },
  ];

  protected readonly secondary: readonly MenuItem[] = [
    { route: '/reports', label: 'Reportes', icon: 'report' },
    { route: '/company', label: 'Mi empresa', icon: 'company' },
  ];

  private readonly open = signal<ReadonlySet<string>>(new Set());

  constructor() {
    // Automatically opens the section of the current screen.
    const router = inject(Router);
    router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        const url = router.url;
        const group = this.groups.find((g) =>
          g.items.some((i) => url === i.route || url.startsWith(i.route + '/')),
        );
        if (group) this.open.update((s) => new Set([...s, group.id]));
      });
  }

  protected isOpen(id: string): boolean {
    return this.open().has(id);
  }

  protected toggleGroup(id: string): void {
    this.open.update((s) => {
      const created = new Set(s);
      if (created.has(id)) created.delete(id);
      else created.add(id);
      return created;
    });
  }

  ngOnInit(): void {
    this.companyStore.reset();
    void this.companyStore.load();
  }

  protected toggleMenu(): void {
    this.menuOpen.update((v) => !v);
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }
}
