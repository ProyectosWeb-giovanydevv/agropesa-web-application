import { Injectable, signal } from '@angular/core';
import { aAppError } from '../http/api-error';

export type TipoToast = 'exito' | 'error' | 'info';

export interface Toast {
  readonly id: number;
  readonly tipo: TipoToast;
  readonly mensaje: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private siguienteId = 1;
  private readonly _toasts = signal<readonly Toast[]>([]);
  readonly toasts = this._toasts.asReadonly();

  exito(mensaje: string): void {
    this.mostrar('exito', mensaje);
  }

  info(mensaje: string): void {
    this.mostrar('info', mensaje);
  }

  error(error: unknown): void {
    this.mostrar('error', aAppError(error).message, 6000);
  }

  cerrar(id: number): void {
    this._toasts.update((lista) => lista.filter((t) => t.id !== id));
  }

  private mostrar(tipo: TipoToast, mensaje: string, ms = 3500): void {
    const id = this.siguienteId++;
    this._toasts.update((lista) => [...lista, { id, tipo, mensaje }]);
    setTimeout(() => this.cerrar(id), ms);
  }
}
