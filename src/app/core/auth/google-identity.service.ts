import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

/** Tipado mínimo de Google Identity Services (https://accounts.google.com/gsi/client). */
interface RespuestaCredencialGoogle {
  readonly credential: string;
}

interface GoogleAccountsId {
  initialize(config: {
    client_id: string;
    callback: (r: RespuestaCredencialGoogle) => void;
    ux_mode?: 'popup' | 'redirect';
  }): void;
  renderButton(
    elemento: HTMLElement,
    opciones: {
      theme?: string;
      size?: string;
      width?: number;
      text?: string;
      shape?: string;
      locale?: string;
    },
  ): void;
}

interface VentanaConGoogle {
  google?: { accounts?: { id?: GoogleAccountsId } };
}

const URL_SCRIPT = 'https://accounts.google.com/gsi/client';

@Injectable({ providedIn: 'root' })
export class GoogleIdentityService {
  private carga: Promise<GoogleAccountsId> | null = null;

  /** true si hay Client ID configurado; si no, el botón trabaja en modo demo. */
  get configurado(): boolean {
    return environment.googleClientId.length > 0;
  }

  async renderizarBoton(
    elemento: HTMLElement,
    alObtenerToken: (idToken: string) => void,
  ): Promise<void> {
    const api = await this.cargar();
    api.initialize({
      client_id: environment.googleClientId,
      callback: (r) => alObtenerToken(r.credential),
      ux_mode: 'popup',
    });
    api.renderButton(elemento, {
      theme: 'outline',
      size: 'large',
      width: Math.min(elemento.clientWidth || 320, 400),
      text: 'continue_with',
      shape: 'pill',
      locale: 'es',
    });
  }

  private cargar(): Promise<GoogleAccountsId> {
    this.carga ??= new Promise<GoogleAccountsId>((resolve, reject) => {
      const existente = (window as VentanaConGoogle).google?.accounts?.id;
      if (existente) {
        resolve(existente);
        return;
      }
      const script = document.createElement('script');
      script.src = URL_SCRIPT;
      script.async = true;
      script.defer = true;
      script.onload = () => {
        const api = (window as VentanaConGoogle).google?.accounts?.id;
        if (api) resolve(api);
        else reject(new Error('No se pudo iniciar Google.'));
      };
      script.onerror = () => reject(new Error('No se pudo cargar el inicio de sesión de Google.'));
      document.head.appendChild(script);
    });
    return this.carga;
  }
}
