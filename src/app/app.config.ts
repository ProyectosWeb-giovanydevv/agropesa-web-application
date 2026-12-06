import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeEsPe from '@angular/common/locales/es-PE';
import {
  TitleStrategy,
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
} from '@angular/router';
import { PageTitleStrategy } from './core/page-title.strategy';
import { routes } from './app.routes';
import { authInterceptor } from './core/auth/auth.interceptor';
import { DATA_PROVIDERS } from './core/providers';

registerLocaleData(localeEsPe);

/**
 * Root application configuration: zoneless change detection, router, HTTP client with the auth
 * interceptor, and the port → adapter providers.
 */
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'top' }),
    ),
    provideHttpClient(withInterceptors([authInterceptor])),
    { provide: LOCALE_ID, useValue: 'es-PE' },
    { provide: TitleStrategy, useClass: PageTitleStrategy },
    ...DATA_PROVIDERS,
  ],
};
