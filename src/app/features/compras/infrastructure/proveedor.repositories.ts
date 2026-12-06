import { urlApi } from '../../../core/config/api';
import { Injectable } from '@angular/core';
import { ContactoMockRepository } from '../../../shared/infrastructure/contacto-mock.repository';
import {
  ContactoDto,
  ContactoHttpRepository,
  contactoADto,
  contactoDesdeDto,
} from '../../../shared/infrastructure/contacto-http.repository';
import { DatosProveedor, Proveedor, ProveedorRepository } from '../domain/proveedor';

@Injectable()
export class ProveedorHttpRepository
  extends ContactoHttpRepository<Proveedor, DatosProveedor, ContactoDto>
  implements ProveedorRepository
{
  protected readonly url = urlApi('proveedores');
  protected desdeDto(dto: ContactoDto): Proveedor {
    return contactoDesdeDto(dto);
  }
  protected aDto(datos: DatosProveedor): unknown {
    return contactoADto(datos);
  }
}

@Injectable()
export class ProveedorMockRepository
  extends ContactoMockRepository<Proveedor, DatosProveedor>
  implements ProveedorRepository
{
  protected readonly clave = 'demo.proveedores';
}
