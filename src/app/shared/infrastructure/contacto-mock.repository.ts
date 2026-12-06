import { inject } from '@angular/core';
import { AppError } from '../../core/http/api-error';
import { LocalDb, demora, nuevoId } from '../../core/storage/local-db';
import { Contacto, ContactoRepository, DatosContacto, ordenarPorNombre } from '../domain/contacto';

/** Implementación demo reutilizable para cualquier catálogo de contactos. */
export abstract class ContactoMockRepository<
  T extends Contacto,
  D extends DatosContacto,
> extends ContactoRepository<T, D> {
  protected readonly db = inject(LocalDb);
  protected abstract readonly clave: string;

  async listar(): Promise<T[]> {
    return demora(ordenarPorNombre(this.todos()));
  }

  async crear(datos: D): Promise<T> {
    const lista = this.todos();
    this.validarDuplicado(lista, datos, null);
    const nuevo = {
      ...datos,
      id: nuevoId(),
      activo: true,
      creadoEn: new Date().toISOString(),
    } as unknown as T;
    this.db.escribir(this.clave, [...lista, nuevo]);
    return demora(nuevo);
  }

  async actualizar(id: string, datos: D): Promise<T> {
    const lista = this.todos();
    this.validarDuplicado(lista, datos, id);
    return demora(this.reemplazar(lista, id, (actual) => ({ ...actual, ...datos })));
  }

  async cambiarEstado(id: string, activo: boolean): Promise<T> {
    return demora(this.reemplazar(this.todos(), id, (actual) => ({ ...actual, activo })));
  }

  protected todos(): T[] {
    return this.db.leer<T[]>(this.clave, []);
  }

  private reemplazar(lista: T[], id: string, cambio: (actual: T) => T): T {
    const actual = lista.find((x) => x.id === id);
    if (!actual) throw new AppError('El registro ya no existe.', 'NO_ENCONTRADO');
    const actualizado = cambio(actual);
    this.db.escribir(
      this.clave,
      lista.map((x) => (x.id === id ? actualizado : x)),
    );
    return actualizado;
  }

  private validarDuplicado(lista: readonly T[], datos: D, idActual: string | null): void {
    const nombre = datos.nombre.trim().toLowerCase();
    if (lista.some((x) => x.id !== idActual && x.nombre.trim().toLowerCase() === nombre)) {
      throw new AppError(`Ya existe un registro llamado "${datos.nombre}".`, 'DUPLICADO');
    }
    if (
      datos.documento &&
      lista.some((x) => x.id !== idActual && x.documento === datos.documento)
    ) {
      throw new AppError(
        `El documento ${datos.documento} ya está registrado.`,
        'DOCUMENTO_DUPLICADO',
      );
    }
  }
}
