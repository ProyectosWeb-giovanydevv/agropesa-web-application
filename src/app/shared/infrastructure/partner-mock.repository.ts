import { inject } from '@angular/core';
import { AppError } from '../../core/http/api-error';
import { LocalDb, delay, newId } from '../../core/storage/local-db';
import { Partner, PartnerRepository, PartnerData, sortByName } from '../domain/partner';

/** Reusable demo implementation for any partner directory. */
export abstract class PartnerMockRepository<
  T extends Partner,
  D extends PartnerData,
> extends PartnerRepository<T, D> {
  protected readonly db = inject(LocalDb);
  protected abstract readonly key: string;

  async list(): Promise<T[]> {
    return delay(sortByName(this.findAll()));
  }

  async create(data: D): Promise<T> {
    const list = this.findAll();
    this.validateDuplicate(list, data, null);
    const created = {
      ...data,
      id: newId(),
      active: true,
      createdAt: new Date().toISOString(),
    } as unknown as T;
    this.db.write(this.key, [...list, created]);
    return delay(created);
  }

  async update(id: string, data: D): Promise<T> {
    const list = this.findAll();
    this.validateDuplicate(list, data, id);
    return delay(this.replace(list, id, (current) => ({ ...current, ...data })));
  }

  async changeStatus(id: string, active: boolean): Promise<T> {
    return delay(this.replace(this.findAll(), id, (current) => ({ ...current, active })));
  }

  protected findAll(): T[] {
    return this.db.read<T[]>(this.key, []);
  }

  private replace(list: T[], id: string, change: (current: T) => T): T {
    const current = list.find((x) => x.id === id);
    if (!current) throw new AppError('El registro ya no existe.', 'NOT_FOUND');
    const updated = change(current);
    this.db.write(
      this.key,
      list.map((x) => (x.id === id ? updated : x)),
    );
    return updated;
  }

  private validateDuplicate(list: readonly T[], data: D, currentId: string | null): void {
    const name = data.name.trim().toLowerCase();
    if (list.some((x) => x.id !== currentId && x.name.trim().toLowerCase() === name)) {
      throw new AppError(`Ya existe un registro llamado "${data.name}".`, 'DUPLICATE');
    }
    if (data.document && list.some((x) => x.id !== currentId && x.document === data.document)) {
      throw new AppError(`El documento ${data.document} ya está registrado.`, 'DUPLICATE_DOCUMENT');
    }
  }
}
