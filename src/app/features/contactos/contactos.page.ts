import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ToastService } from '../../core/ui/toast.service';
import { Contacto, DatosContacto, normalizarTexto } from '../../shared/domain/contacto';
import { FechaHoraPipe } from '../../shared/pipes/fecha-hora.pipe';
import { Icono } from '../../shared/ui/icono';
import { documentoValidator } from '../../shared/ui/validadores';
import { ProveedorRepository } from '../compras/domain/proveedor';
import { CompradorRepository, TipoComprador } from '../ventas/domain/comprador';

type Contexto = 'proveedores' | 'compradores' | 'fabricas';

interface Config {
  readonly titulo: string;
  readonly singular: string;
  readonly descripcion: string;
  readonly tipo: TipoComprador | null;
}

const CONFIG: Record<Contexto, Config> = {
  proveedores: {
    titulo: 'Proveedores',
    singular: 'proveedor',
    descripcion: 'Agricultores que te venden la fruta. Da de baja a quien ya no te vende.',
    tipo: null,
  },
  compradores: {
    titulo: 'Compradores',
    singular: 'comprador',
    descripcion: 'Comerciantes y mercados a los que vendes la primera.',
    tipo: 'COMERCIANTE',
  },
  fabricas: {
    titulo: 'Fábricas',
    singular: 'fábrica',
    descripcion: 'Fábricas a las que vendes la pasa.',
    tipo: 'FABRICA',
  },
};

/** Administración de proveedores, compradores y fábricas (misma pantalla, distinto contexto). */
@Component({
  selector: 'app-contactos-page',
  imports: [ReactiveFormsModule, FechaHoraPipe, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './contactos.page.html',
})
export class ContactosPage implements OnInit {
  private readonly proveedores = inject(ProveedorRepository);
  private readonly compradores = inject(CompradorRepository);
  private readonly toast = inject(ToastService);

  /** Viene de `data` de la ruta (withComponentInputBinding). */
  readonly contexto = input<Contexto>('proveedores');
  protected readonly config = computed(() => CONFIG[this.contexto()]);

  protected readonly lista = signal<Contacto[]>([]);
  protected readonly vista = signal<'activos' | 'baja'>('activos');
  protected readonly busqueda = signal('');
  protected readonly editando = signal<Contacto | null>(null);
  protected readonly formVisible = signal(false);
  protected readonly guardando = signal(false);

  protected readonly filtrados = computed(() => {
    const q = this.busqueda().trim().toLowerCase();
    return this.lista().filter(
      (c) =>
        c.activo === (this.vista() === 'activos') &&
        (!q || c.nombre.toLowerCase().includes(q) || (c.documento ?? '').includes(q)),
    );
  });
  protected readonly cuentaActivos = computed(() => this.lista().filter((c) => c.activo).length);
  protected readonly cuentaBaja = computed(() => this.lista().filter((c) => !c.activo).length);

  protected readonly form = new FormGroup({
    nombre: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(120)],
    }),
    documento: new FormControl('', { nonNullable: true, validators: [documentoValidator] }),
    telefono: new FormControl('', {
      nonNullable: true,
      validators: [Validators.pattern(/^[0-9 +]{6,15}$/)],
    }),
    direccion: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(200)] }),
  });

  async ngOnInit(): Promise<void> {
    await this.cargar();
  }

  protected nuevo(): void {
    this.editando.set(null);
    this.form.reset();
    this.formVisible.set(true);
  }

  protected editar(c: Contacto): void {
    this.editando.set(c);
    this.form.setValue({
      nombre: c.nombre,
      documento: c.documento ?? '',
      telefono: c.telefono ?? '',
      direccion: c.direccion ?? '',
    });
    this.formVisible.set(true);
  }

  protected cancelar(): void {
    this.formVisible.set(false);
    this.editando.set(null);
  }

  protected async guardar(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const datos: DatosContacto = {
      nombre: v.nombre.trim(),
      documento: normalizarTexto(v.documento),
      telefono: normalizarTexto(v.telefono),
      direccion: normalizarTexto(v.direccion),
    };
    const actual = this.editando();
    this.guardando.set(true);
    try {
      const tipo = this.config().tipo;
      if (tipo === null) {
        if (actual) await this.proveedores.actualizar(actual.id, datos);
        else await this.proveedores.crear(datos);
      } else {
        if (actual) await this.compradores.actualizar(actual.id, { ...datos, tipo });
        else await this.compradores.crear({ ...datos, tipo });
      }
      this.toast.exito(
        actual
          ? 'Cambios guardados.'
          : `${this.config().singular} registrado.`.replace(/^./, (c) => c.toUpperCase()),
      );
      this.cancelar();
      await this.cargar();
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.guardando.set(false);
    }
  }

  protected async cambiarEstado(c: Contacto): Promise<void> {
    const accion = c.activo ? 'dar de baja' : 'reactivar';
    if (
      c.activo &&
      !confirm(`¿Seguro que quieres ${accion} a ${c.nombre}? Su historial se conserva.`)
    )
      return;
    try {
      if (this.config().tipo === null) await this.proveedores.cambiarEstado(c.id, !c.activo);
      else await this.compradores.cambiarEstado(c.id, !c.activo);
      this.toast.exito(c.activo ? `${c.nombre} dado de baja.` : `${c.nombre} reactivado.`);
      await this.cargar();
    } catch (e) {
      this.toast.error(e);
    }
  }

  private async cargar(): Promise<void> {
    try {
      const tipo = this.config().tipo;
      if (tipo === null) this.lista.set(await this.proveedores.listar());
      else this.lista.set((await this.compradores.listar()).filter((c) => c.tipo === tipo));
    } catch (e) {
      this.toast.error(e);
    }
  }
}
