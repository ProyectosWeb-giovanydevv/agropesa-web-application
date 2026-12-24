import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  ViewEncapsulation,
  inject,
  signal,
} from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { APP_INFO } from '../../../core/app-info';
import { AuthStore } from '../../../core/auth/auth.store';
import { BrandLogo } from '../../../shared/ui/brand-logo';
import { Icon } from '../../../shared/ui/icon';
import { AdminStore } from '../application/admin.store';

/** Layout of the administration area: green side menu and the routed content. */
@Component({
  selector: 'app-admin-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, BrandLogo, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The green theme and the table helpers also apply to the routed screens.
  encapsulation: ViewEncapsulation.None,
  templateUrl: './admin-shell.html',
  styleUrl: './admin-shell.scss',
})
export class AdminShell implements OnInit {
  protected readonly auth = inject(AuthStore);
  protected readonly store = inject(AdminStore);
  protected readonly app = APP_INFO;
  protected readonly menuOpen = signal(false);

  ngOnInit(): void {
    void this.store.refresh();
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }
}
