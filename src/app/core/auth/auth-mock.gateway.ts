import { Injectable, inject } from '@angular/core';
import { AppError } from '../http/api-error';
import { LocalDb, demora, nuevoId } from '../storage/local-db';
import { EmpresaRepository } from '../empresa/empresa.repository';
import { AuthGateway } from './auth.gateway';
import { CredencialesLogin, DatosRegistro, Sesion, Usuario } from './auth.models';

interface UsuarioGuardado extends Usuario {
  readonly passwordHash: string;
}

const CLAVE = 'demo.usuarios';

async function hash(texto: string): Promise<string> {
  const datos = new TextEncoder().encode(texto);
  const digest = await crypto.subtle.digest('SHA-256', datos);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Adaptador demo: guarda usuarios en el navegador. Solo para probar sin backend. */
@Injectable()
export class AuthMockGateway extends AuthGateway {
  private readonly db = inject(LocalDb);
  private readonly empresa = inject(EmpresaRepository);

  async login({ email, password }: CredencialesLogin): Promise<Sesion> {
    const usuarios = this.db.leer<UsuarioGuardado[]>(CLAVE, []);
    const u = usuarios.find((x) => x.email === email.trim().toLowerCase());
    if (!u || u.passwordHash !== (await hash(password))) {
      throw new AppError('Correo o contraseña incorrectos.', 'CREDENCIALES_INVALIDAS');
    }
    return demora(this.sesion(u));
  }

  async registrar(datos: DatosRegistro): Promise<Sesion> {
    const usuarios = this.db.leer<UsuarioGuardado[]>(CLAVE, []);
    const email = datos.email.trim().toLowerCase();
    if (usuarios.some((x) => x.email === email)) {
      throw new AppError('Ya existe una cuenta con ese correo.', 'EMAIL_DUPLICADO');
    }
    const nuevo: UsuarioGuardado = {
      id: nuevoId(),
      nombre: datos.nombre.trim(),
      email,
      passwordHash: await hash(datos.password),
    };
    this.db.escribir(CLAVE, [...usuarios, nuevo]);
    await this.empresa.guardar({
      razonSocial: datos.empresa.razonSocial,
      ruc: datos.empresa.ruc,
      telefono: datos.empresa.telefono,
      direccion: null,
      email,
      logo: datos.empresa.logo,
    });
    return demora(this.sesion(nuevo));
  }

  async loginConGoogle(idToken: string): Promise<Sesion> {
    // En modo demo no se valida el token: se crea/usa una cuenta de prueba.
    const usuario: Usuario = {
      id: 'google-demo',
      nombre: idToken === 'demo' ? 'Usuario Google (demo)' : 'Usuario Google',
      email: 'google.demo@maracuya.app',
    };
    return demora(this.sesion(usuario));
  }

  private sesion(u: Usuario): Sesion {
    return {
      token: `demo.${nuevoId()}`,
      usuario: { id: u.id, nombre: u.nombre, email: u.email },
      perfilCompleto: true,
    };
  }
}
