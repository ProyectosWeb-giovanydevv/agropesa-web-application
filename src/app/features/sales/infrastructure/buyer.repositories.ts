import { endpointUrl } from '../../../core/config/api';
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AppError } from '../../../core/http/api-error';
import { sortByName } from '../../../shared/domain/partner';
import { PartnerMockRepository } from '../../../shared/infrastructure/partner-mock.repository';
import {
  PartnerDto,
  partnerToDto,
  partnerFromDto,
} from '../../../shared/infrastructure/partner-http.repository';
import { Buyer, BuyerRepository, BuyerData, BuyerType } from '../domain/buyer';

/**
 * In the backend, buyers (market) and factories are two resources with the same shape.
 * This adapter merges them into a single list tagged with their `type`.
 */
@Injectable()
export class BuyerHttpRepository extends BuyerRepository {
  private readonly http = inject(HttpClient);
  private readonly types = new Map<string, BuyerType>();

  private url(type: BuyerType): string {
    return endpointUrl(type === 'FACTORY' ? 'factories' : 'buyers');
  }

  private fromDto(dto: PartnerDto): Buyer {
    const type: BuyerType = dto.type === 'FACTORY' ? 'FACTORY' : 'MERCHANT';
    this.types.set(dto.id, type);
    return { ...partnerFromDto(dto), type };
  }

  async list(): Promise<Buyer[]> {
    const [merchants, factories] = await Promise.all([
      firstValueFrom(this.http.get<PartnerDto[]>(this.url('MERCHANT'))),
      firstValueFrom(this.http.get<PartnerDto[]>(this.url('FACTORY'))),
    ]);
    return sortByName(
      [
        ...merchants.map((d) => ({ ...d, type: 'BUYER' as const })),
        ...factories.map((d) => ({ ...d, type: 'FACTORY' as const })),
      ].map((d) => this.fromDto(d)),
    );
  }

  async create(data: BuyerData): Promise<Buyer> {
    const dto = await firstValueFrom(
      this.http.post<PartnerDto>(this.url(data.type), partnerToDto(data)),
    );
    return this.fromDto({ ...dto, type: data.type === 'FACTORY' ? 'FACTORY' : 'BUYER' });
  }

  async update(id: string, data: BuyerData): Promise<Buyer> {
    const previous = await this.typeOf(id);
    if (previous !== data.type) {
      throw new AppError(
        'No se puede cambiar un comprador a fábrica (o al revés). Dalo de baja y regístralo de nuevo.',
        'TYPE_NOT_EDITABLE',
      );
    }
    const dto = await firstValueFrom(
      this.http.put<PartnerDto>(`${this.url(data.type)}/${id}`, partnerToDto(data)),
    );
    return this.fromDto({ ...dto, type: data.type === 'FACTORY' ? 'FACTORY' : 'BUYER' });
  }

  async changeStatus(id: string, active: boolean): Promise<Buyer> {
    const type = await this.typeOf(id);
    const dto = await firstValueFrom(
      this.http.patch<PartnerDto>(
        `${this.url(type)}/${id}/${active ? 'reactivate' : 'deactivate'}`,
        {},
      ),
    );
    return this.fromDto({ ...dto, type: type === 'FACTORY' ? 'FACTORY' : 'BUYER' });
  }

  private async typeOf(id: string): Promise<BuyerType> {
    if (!this.types.has(id)) await this.list();
    const type = this.types.get(id);
    if (!type) throw new AppError('El comprador no existe.', 'BUYER_NOT_FOUND');
    return type;
  }
}

/** Demo adapter of {@link BuyerRepository} that stores buyers in the browser. */
@Injectable()
export class BuyerMockRepository
  extends PartnerMockRepository<Buyer, BuyerData>
  implements BuyerRepository
{
  protected readonly key = 'demo.buyers';
}
