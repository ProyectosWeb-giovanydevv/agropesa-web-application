import { endpointUrl } from '../../../core/config/api';
import { Injectable } from '@angular/core';
import { PartnerMockRepository } from '../../../shared/infrastructure/partner-mock.repository';
import {
  PartnerDto,
  PartnerHttpRepository,
  partnerToDto,
  partnerFromDto,
} from '../../../shared/infrastructure/partner-http.repository';
import { SupplierData, Supplier, SupplierRepository } from '../domain/supplier';

/** HTTP adapter of {@link SupplierRepository}. */
@Injectable()
export class SupplierHttpRepository
  extends PartnerHttpRepository<Supplier, SupplierData, PartnerDto>
  implements SupplierRepository
{
  protected readonly url = endpointUrl('suppliers');
  protected fromDto(dto: PartnerDto): Supplier {
    return partnerFromDto(dto);
  }
  protected toDto(data: SupplierData): unknown {
    return partnerToDto(data);
  }
}

/** Demo adapter of {@link SupplierRepository}. */
@Injectable()
export class SupplierMockRepository
  extends PartnerMockRepository<Supplier, SupplierData>
  implements SupplierRepository
{
  protected readonly key = 'demo.suppliers';
}
