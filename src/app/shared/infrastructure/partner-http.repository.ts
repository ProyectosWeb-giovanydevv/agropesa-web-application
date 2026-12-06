import { HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Partner, PartnerRepository, PartnerData, sortByName } from '../domain/partner';

/**
 * Reusable HTTP implementation. Each subclass defines the URL and its
 * DTO → domain mapper (anti-corruption layer), so the backend model never leaks into the UI.
 */
export abstract class PartnerHttpRepository<
  T extends Partner,
  D extends PartnerData,
  Dto,
> extends PartnerRepository<T, D> {
  protected readonly http = inject(HttpClient);
  protected abstract readonly url: string;
  protected abstract fromDto(dto: Dto): T;
  protected abstract toDto(data: D): unknown;

  async list(): Promise<T[]> {
    // Without the `active` filter the backend returns both active and deactivated partners.
    const dtos = await firstValueFrom(this.http.get<Dto[]>(this.url));
    return sortByName(dtos.map((d) => this.fromDto(d)));
  }

  async create(data: D): Promise<T> {
    return this.fromDto(await firstValueFrom(this.http.post<Dto>(this.url, this.toDto(data))));
  }

  async update(id: string, data: D): Promise<T> {
    return this.fromDto(
      await firstValueFrom(this.http.put<Dto>(`${this.url}/${id}`, this.toDto(data))),
    );
  }

  async changeStatus(id: string, active: boolean): Promise<T> {
    return this.fromDto(
      await firstValueFrom(
        this.http.patch<Dto>(`${this.url}/${id}/${active ? 'reactivate' : 'deactivate'}`, {}),
      ),
    );
  }
}

/** Partner (supplier, buyer or factory) as sent by the backend. */
export interface PartnerDto {
  readonly id: string;
  readonly type: 'SUPPLIER' | 'BUYER' | 'FACTORY';
  readonly name: string;
  readonly document: string | null;
  readonly phone: string | null;
  readonly address: string | null;
  readonly notes?: string | null;
  readonly active: boolean;
  readonly createdAt: string;
}

/** Maps a backend partner into the domain {@link Partner}. */
export function partnerFromDto(dto: PartnerDto): Partner {
  return {
    id: dto.id,
    name: dto.name,
    document: dto.document,
    phone: dto.phone,
    address: dto.address,
    active: dto.active,
    createdAt: dto.createdAt,
  };
}

/** POST/PUT request body for a partner. */
export function partnerToDto(d: PartnerData): unknown {
  return {
    name: d.name,
    document: d.document,
    phone: d.phone,
    address: d.address,
  };
}
