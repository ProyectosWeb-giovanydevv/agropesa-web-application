import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

/** Minimal typings for Google Identity Services (https://accounts.google.com/gsi/client). */
interface GoogleCredentialResponse {
  readonly credential: string;
}

interface GoogleAccountsId {
  initialize(config: {
    client_id: string;
    callback: (r: GoogleCredentialResponse) => void;
    ux_mode?: 'popup' | 'redirect';
  }): void;
  renderButton(
    element: HTMLElement,
    options: {
      theme?: string;
      size?: string;
      width?: number;
      text?: string;
      shape?: string;
      locale?: string;
    },
  ): void;
}

interface GoogleWindow {
  google?: { accounts?: { id?: GoogleAccountsId } };
}

const URL_SCRIPT = 'https://accounts.google.com/gsi/client';

/** Loads Google Identity Services on demand and renders the official "Sign in with Google" button. */
@Injectable({ providedIn: 'root' })
export class GoogleIdentityService {
  private scriptLoad: Promise<GoogleAccountsId> | null = null;

  /** true with a real backend and a Client ID; otherwise the button works in demo mode. */
  get configured(): boolean {
    return !environment.useMock && environment.googleClientId.length > 0;
  }

  async renderButton(element: HTMLElement, onToken: (idToken: string) => void): Promise<void> {
    const api = await this.load();
    api.initialize({
      client_id: environment.googleClientId,
      callback: (r) => onToken(r.credential),
      ux_mode: 'popup',
    });
    api.renderButton(element, {
      theme: 'outline',
      size: 'large',
      width: Math.min(element.clientWidth || 320, 400),
      text: 'continue_with',
      shape: 'pill',
      locale: 'es',
    });
  }

  private load(): Promise<GoogleAccountsId> {
    this.scriptLoad ??= new Promise<GoogleAccountsId>((resolve, reject) => {
      const existing = (window as GoogleWindow).google?.accounts?.id;
      if (existing) {
        resolve(existing);
        return;
      }
      const script = document.createElement('script');
      script.src = URL_SCRIPT;
      script.async = true;
      script.defer = true;
      script.onload = () => {
        const api = (window as GoogleWindow).google?.accounts?.id;
        if (api) resolve(api);
        else reject(new Error('No se pudo iniciar Google.'));
      };
      script.onerror = () => reject(new Error('No se pudo cargar el inicio de sesión de Google.'));
      document.head.appendChild(script);
    });
    return this.scriptLoad;
  }
}
