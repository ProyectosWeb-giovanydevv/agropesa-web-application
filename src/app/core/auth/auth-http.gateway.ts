import { urlApi } from '../config/api';
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { formularioLogo } from '../http/archivos';
import { AuthGateway } from './auth.gateway';
import { CredencialesLogin, DatosRegistro, Sesion } from './auth.models';

/** Sesión que devuelve el backend. Se traduce aquí (capa anticorrupción). */
interface SesionDto {
  readonly token: string;
  readonly usuario: { readonly id: string; readonly nombre: string; readonly email: string };
  readonly empresa?: { readonly perfilCompleto?: boolean } | null;
}

export function sesionDesdeDto(dto: SesionDto): Sesion {
  if (!dto.token || !dto.usuario) {
    throw new Error('Respuesta de autenticación inválida del servidor.');
  }
  return {
    token: dto.token,
    usuario: { id: dto.usuario.id, nombre: dto.usuario.nombre, email: dto.usuario.email },
    perfilCompleto: dto.empresa?.perfilCompleto ?? true,
  };
}

export function registroADto(d: DatosRegistro): unknown {
  return {
    nombre: d.nombre,
    email: d.email,
    contrasenia: d.password,
    nombreEmpresa: d.empresa.razonSocial,
    ruc: d.empresa.ruc,
    telefono: d.empresa.telefono,
    direccion: null,
  };
}

@Injectable()
export class AuthHttpGateway extends AuthGateway {
  private readonly http = inject(HttpClient);
  private readonly url = urlApi('auth');

  async login(c: CredencialesLogin): Promise<Sesion> {
    const dto = await firstValueFrom(
      this.http.post<SesionDto>(`${this.url}/login`, { email: c.email, contrasenia: c.password }),
    );
    return sesionDesdeDto(dto);
  }

  async registrar(datos: DatosRegistro): Promise<Sesion> {
    const sesion = sesionDesdeDto(
      await firstValueFrom(this.http.post<SesionDto>(`${this.url}/registro`, registroADto(datos))),
    );
    // El logo va aparte (multipart). Si falla, la cuenta ya existe: se puede subir luego en Mi empresa.
    if (datos.empresa.logo) {
      try {
        await firstValueFrom(
          this.http.put<void>(
            `${urlApi('empresa')}/logo`,
            await formularioLogo(datos.empresa.logo),
            { headers: { Authorization: `Bearer ${sesion.token}` } },
          ),
        );
      } catch {
        /* no bloquea el registro */
      }
    }
    return sesion;
  }

  async loginConGoogle(idToken: string): Promise<Sesion> {
    const dto = await firstValueFrom(this.http.post<SesionDto>(`${this.url}/google`, { idToken }));
    return sesionDesdeDto(dto);
  }
}
