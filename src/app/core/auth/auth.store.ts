import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { LocalDb } from '../storage/local-db';
import { AuthGateway } from './auth.gateway';
import { CredencialesLogin, DatosRegistro, Sesion } from './auth.models';

const CLAVE_SESION = 'sesion';

/** Estado de la sesión (fachada de aplicación para la UI). */
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly gateway = inject(AuthGateway);
  private readonly db = inject(LocalDb);
  private readonly router = inject(Router);

  private readonly _sesion = signal<Sesion | null>(this.db.leer<Sesion | null>(CLAVE_SESION, null));
  readonly sesion = this._sesion.asReadonly();
  readonly usuario = computed(() => this._sesion()?.usuario ?? null);
  readonly autenticado = computed(() => this._sesion() !== null);
  readonly token = computed(() => this._sesion()?.token ?? null);
  /** Tras el primer ingreso con Google hay que completar los datos de la empresa. */
  readonly perfilCompleto = computed(() => this._sesion()?.perfilCompleto !== false);

  async login(credenciales: CredencialesLogin): Promise<void> {
    this.establecer(await this.gateway.login(credenciales));
  }

  async registrar(datos: DatosRegistro): Promise<void> {
    this.establecer(await this.gateway.registrar(datos));
  }

  async loginConGoogle(idToken: string): Promise<void> {
    this.establecer(await this.gateway.loginConGoogle(idToken));
  }

  cerrarSesion(): void {
    this._sesion.set(null);
    this.db.borrar(CLAVE_SESION);
    void this.router.navigate(['/login']);
  }

  private establecer(sesion: Sesion): void {
    this._sesion.set(sesion);
    this.db.escribir(CLAVE_SESION, sesion);
  }
}
