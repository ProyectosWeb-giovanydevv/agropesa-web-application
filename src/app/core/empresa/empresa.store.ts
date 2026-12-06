import { Injectable, inject, signal } from '@angular/core';
import { EMPRESA_VACIA, Empresa } from './empresa.models';
import { EmpresaRepository } from './empresa.repository';

/** Datos de la empresa en memoria para la barra lateral y los reportes. */
@Injectable({ providedIn: 'root' })
export class EmpresaStore {
  private readonly repo = inject(EmpresaRepository);
  private readonly _empresa = signal<Empresa>(EMPRESA_VACIA);
  private cargada = false;
  private enCurso: Promise<Empresa> | null = null;
  readonly empresa = this._empresa.asReadonly();

  /** Carga una sola vez (y comparte la petición si varias pantallas la piden a la vez). */
  cargar(forzar = false): Promise<Empresa> {
    if (this.cargada && !forzar) return Promise.resolve(this._empresa());
    this.enCurso ??= this.repo
      .obtener()
      .then((e) => {
        this._empresa.set(e);
        this.cargada = true;
        return e;
      })
      // Si falla, se usan los datos por defecto; la pantalla Mi empresa mostrará el error.
      .catch(() => this._empresa())
      .finally(() => (this.enCurso = null));
    return this.enCurso;
  }

  async guardar(empresa: Empresa): Promise<void> {
    this._empresa.set(await this.repo.guardar(empresa));
    this.cargada = true;
  }
}
