import { Injectable, signal } from '@angular/core';
import { isAccountAccessError, toAppError } from '../http/api-error';

/** Visual style of a toast notification. */
export type ToastType = 'success' | 'error' | 'info';

/** A short notification shown to the user. */
export interface Toast {
  readonly id: number;
  readonly type: ToastType;
  readonly message: string;
}

/** Shows short success, error and info notifications that disappear on their own. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;
  private readonly _toasts = signal<readonly Toast[]>([]);
  readonly toasts = this._toasts.asReadonly();

  success(message: string): void {
    this.show('success', message);
  }

  info(message: string): void {
    this.show('info', message);
  }

  /** Shows the message of an error, unless a full screen already explains it. */
  error(error: unknown): void {
    const appError = toAppError(error);
    if (!isAccountAccessError(appError)) this.show('error', appError.message, 6000);
  }

  close(id: number): void {
    this._toasts.update((list) => list.filter((t) => t.id !== id));
  }

  private show(type: ToastType, message: string, ms = 3500): void {
    const id = this.nextId++;
    this._toasts.update((list) => [...list, { id, type, message }]);
    setTimeout(() => this.close(id), ms);
  }
}
