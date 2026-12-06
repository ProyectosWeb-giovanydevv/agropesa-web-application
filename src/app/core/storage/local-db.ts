import { Injectable } from '@angular/core';

/**
 * Local storage used by the mock adapters (demo mode without a backend).
 * Never throws: if the browser blocks storage, it works in memory.
 */
@Injectable({ providedIn: 'root' })
export class LocalDb {
  private readonly prefix = 'agropesa.';
  private readonly memory = new Map<string, string>();

  read<T>(key: string, byDefault: T): T {
    const raw = this.get(key);
    if (raw === null) return byDefault;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return byDefault;
    }
  }

  write<T>(key: string, value: T): void {
    const text = JSON.stringify(value);
    this.memory.set(key, text);
    try {
      localStorage.setItem(this.prefix + key, text);
    } catch {
      /* no storage: kept in memory */
    }
  }

  remove(key: string): void {
    this.memory.delete(key);
    try {
      localStorage.removeItem(this.prefix + key);
    } catch {
      /* ignored */
    }
  }

  private get(key: string): string | null {
    try {
      const v = localStorage.getItem(this.prefix + key);
      if (v !== null) return v;
    } catch {
      /* ignored */
    }
    return this.memory.get(key) ?? null;
  }
}

/** Generates a unique id (UUID when the browser supports it). */
export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Simulates network latency so demo mode behaves like the real one. */
export function delay<T>(value: T, ms = 150): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}
