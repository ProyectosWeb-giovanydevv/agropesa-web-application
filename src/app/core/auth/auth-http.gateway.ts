import { endpointUrl } from '../config/api';
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { logoFormData } from '../http/files';
import { AuthGateway } from './auth.gateway';
import { LoginCredentials, SignUpData, Session } from './auth.models';

/** Session returned by the backend. Mapped here (anti-corruption layer). */
interface SessionDto {
  readonly token: string;
  readonly user: { readonly id: string; readonly name: string; readonly email: string };
  readonly company?: { readonly profileComplete?: boolean } | null;
}

/** Maps the backend authentication response into the app {@link Session}. */
export function sessionFromDto(dto: SessionDto): Session {
  if (!dto.token || !dto.user) {
    throw new Error('Respuesta de autenticación inválida del servidor.');
  }
  return {
    token: dto.token,
    user: { id: dto.user.id, name: dto.user.name, email: dto.user.email },
    profileComplete: dto.company?.profileComplete ?? true,
  };
}

/** Maps the sign-up form data into the backend sign-up request body. */
export function signUpToDto(d: SignUpData): unknown {
  return {
    name: d.name,
    email: d.email,
    password: d.password,
    companyName: d.company.legalName,
    ruc: d.company.ruc,
    phone: d.company.phone,
    address: null,
  };
}

/** HTTP adapter of {@link AuthGateway} that talks to the backend authentication endpoints. */
@Injectable()
export class AuthHttpGateway extends AuthGateway {
  private readonly http = inject(HttpClient);
  private readonly url = endpointUrl('auth');

  async login(c: LoginCredentials): Promise<Session> {
    const dto = await firstValueFrom(
      this.http.post<SessionDto>(`${this.url}/login`, { email: c.email, password: c.password }),
    );
    return sessionFromDto(dto);
  }

  async register(data: SignUpData): Promise<Session> {
    const session = sessionFromDto(
      await firstValueFrom(this.http.post<SessionDto>(`${this.url}/register`, signUpToDto(data))),
    );
    // The logo is sent separately (multipart). If it fails the account already exists: it can be uploaded later in My company.
    if (data.company.logo) {
      try {
        await firstValueFrom(
          this.http.put<void>(
            `${endpointUrl('company')}/logo`,
            await logoFormData(data.company.logo),
            {
              headers: { Authorization: `Bearer ${session.token}` },
            },
          ),
        );
      } catch {
        /* does not block the sign-up */
      }
    }
    return session;
  }

  async loginWithGoogle(idToken: string): Promise<Session> {
    const dto = await firstValueFrom(this.http.post<SessionDto>(`${this.url}/google`, { idToken }));
    return sessionFromDto(dto);
  }
}
