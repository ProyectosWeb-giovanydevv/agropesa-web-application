import { Injectable } from '@angular/core';

/**
 * Almacenamiento local usado por los adaptadores "mock" (modo demo sin backend).
 * Nunca lanza errores: si el navegador bloquea el storage, trabaja en memoria.
 */
@Injectable({ providedIn: 'root' })
export class LocalDb {
  private readonly prefijo = 'maracuya.';
  private readonly memoria = new Map<string, string>();

  leer<T>(clave: string, porDefecto: T): T {
    const crudo = this.obtener(clave);
    if (crudo === null) return porDefecto;
    try {
      return JSON.parse(crudo) as T;
    } catch {
      return porDefecto;
    }
  }

  escribir<T>(clave: string, valor: T): void {
    const texto = JSON.stringify(valor);
    this.memoria.set(clave, texto);
    try {
      localStorage.setItem(this.prefijo + clave, texto);
    } catch {
      /* sin storage: queda en memoria */
    }
  }

  borrar(clave: string): void {
    this.memoria.delete(clave);
    try {
      localStorage.removeItem(this.prefijo + clave);
    } catch {
      /* ignorado */
    }
  }

  private obtener(clave: string): string | null {
    try {
      const v = localStorage.getItem(this.prefijo + clave);
      if (v !== null) return v;
    } catch {
      /* ignorado */
    }
    return this.memoria.get(clave) ?? null;
  }
}

export function nuevoId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Simula la latencia de red para que el modo demo se comporte como el real. */
export function demora<T>(valor: T, ms = 150): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(valor), ms));
}
