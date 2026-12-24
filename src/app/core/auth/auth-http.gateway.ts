import { endpointUrl } from '../config/api';
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthGateway } from './auth.gateway';
import {
  AccountRole,
  CompanyStatus,
  LoginCredentials,
  SignInResult,
  SignUpData,
  Session,
} from './auth.models';

/** Session returned by the backend. Mapped here (anti-corruption layer). */
interface SessionDto {
  /** null when the company waits for approval. */
  readonly token: string | null;
  readonly user: {
    readonly id: string;
    readonly name: string;
    readonly email: string;
    readonly role: AccountRole;
    readonly hasPassword: boolean;
    readonly mustChangePassword: boolean;
    readonly termsVersion: string | null;
  };
  readonly company: {
    readonly companyName: string;
    readonly profileComplete: boolean;
    readonly status: CompanyStatus;
  } | null;
}

/** Maps the backend authentication response into the app {@link Session}. */
export function sessionFromDto(dto: SessionDto): Session {
  if (!dto.token || !dto.user) {
    throw new Error('Respuesta de autenticación inválida del servidor.');
  }
  const { id, name, email, role, hasPassword, mustChangePassword, termsVersion } = dto.user;
  return {
    token: dto.token,
    user: { id, name, email, role, hasPassword, mustChangePassword, termsVersion },
    company: dto.company && { name: dto.company.companyName, status: dto.company.status },
    profileComplete: dto.company?.profileComplete ?? true,
  };
}

/** Maps a sign-up or Google response: without a token, the company waits for approval. */
export function signInResultFromDto(dto: SessionDto): SignInResult {
  return dto.token
    ? { status: 'SIGNED_IN', session: sessionFromDto(dto) }
    : { status: 'PENDING', companyName: dto.company?.companyName ?? null };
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
    acceptTerms: d.acceptTerms,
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

  async register(data: SignUpData): Promise<SignInResult> {
    return signInResultFromDto(
      await firstValueFrom(this.http.post<SessionDto>(`${this.url}/register`, signUpToDto(data))),
    );
  }

  async loginWithGoogle(idToken: string, acceptTerms: boolean): Promise<SignInResult> {
    return signInResultFromDto(
      await firstValueFrom(
        this.http.post<SessionDto>(`${this.url}/google`, { idToken, acceptTerms }),
      ),
    );
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await firstValueFrom(
      this.http.patch<void>(`${this.url}/me/password`, { currentPassword, newPassword }),
    );
  }
}
