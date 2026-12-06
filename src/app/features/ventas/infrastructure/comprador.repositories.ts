import { urlApi } from '../../../core/config/api';
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AppError } from '../../../core/http/api-error';
import { ordenarPorNombre } from '../../../shared/domain/contacto';
import { ContactoMockRepository } from '../../../shared/infrastructure/contacto-mock.repository';
import {
  ContactoDto,
  contactoADto,
  contactoDesdeDto,
} from '../../../shared/infrastructure/contacto-http.repository';
import { Comprador, CompradorRepository, DatosComprador, TipoComprador } from '../domain/comprador';

/**
 * En el backend los compradores (mercado) y las fábricas son dos recursos con la misma forma:
 * `/compradores` y `/fabricas`. Este adaptador los une en un solo listado con su `tipo`.
 */
@Injectable()
export class CompradorHttpRepository extends CompradorRepository {
  private readonly http = inject(HttpClient);
  private readonly tipos = new Map<string, TipoComprador>();

  private url(tipo: TipoComprador): string {
    return urlApi(tipo === 'FABRICA' ? 'fabricas' : 'compradores');
  }

  private desdeDto(dto: ContactoDto): Comprador {
    const tipo: TipoComprador = dto.tipo === 'FABRICA' ? 'FABRICA' : 'COMERCIANTE';
    this.tipos.set(dto.id, tipo);
    return { ...contactoDesdeDto(dto), tipo };
  }

  async listar(): Promise<Comprador[]> {
    const [comerciantes, fabricas] = await Promise.all([
      firstValueFrom(this.http.get<ContactoDto[]>(this.url('COMERCIANTE'))),
      firstValueFrom(this.http.get<ContactoDto[]>(this.url('FABRICA'))),
    ]);
    return ordenarPorNombre(
      [
        ...comerciantes.map((d) => ({ ...d, tipo: 'COMPRADOR' as const })),
        ...fabricas.map((d) => ({ ...d, tipo: 'FABRICA' as const })),
      ].map((d) => this.desdeDto(d)),
    );
  }

  async crear(datos: DatosComprador): Promise<Comprador> {
    const dto = await firstValueFrom(
      this.http.post<ContactoDto>(this.url(datos.tipo), contactoADto(datos)),
    );
    return this.desdeDto({ ...dto, tipo: datos.tipo === 'FABRICA' ? 'FABRICA' : 'COMPRADOR' });
  }

  async actualizar(id: string, datos: DatosComprador): Promise<Comprador> {
    const anterior = await this.tipoDe(id);
    if (anterior !== datos.tipo) {
      throw new AppError(
        'No se puede cambiar un comprador a fábrica (o al revés). Dalo de baja y regístralo de nuevo.',
        'TIPO_NO_EDITABLE',
      );
    }
    const dto = await firstValueFrom(
      this.http.put<ContactoDto>(`${this.url(datos.tipo)}/${id}`, contactoADto(datos)),
    );
    return this.desdeDto({ ...dto, tipo: datos.tipo === 'FABRICA' ? 'FABRICA' : 'COMPRADOR' });
  }

  async cambiarEstado(id: string, activo: boolean): Promise<Comprador> {
    const tipo = await this.tipoDe(id);
    const dto = await firstValueFrom(
      this.http.patch<ContactoDto>(`${this.url(tipo)}/${id}/${activo ? 'reactivar' : 'baja'}`, {}),
    );
    return this.desdeDto({ ...dto, tipo: tipo === 'FABRICA' ? 'FABRICA' : 'COMPRADOR' });
  }

  private async tipoDe(id: string): Promise<TipoComprador> {
    if (!this.tipos.has(id)) await this.listar();
    const tipo = this.tipos.get(id);
    if (!tipo) throw new AppError('El comprador no existe.', 'COMPRADOR_NO_ENCONTRADO');
    return tipo;
  }
}

@Injectable()
export class CompradorMockRepository
  extends ContactoMockRepository<Comprador, DatosComprador>
  implements CompradorRepository
{
  protected readonly clave = 'demo.compradores';
}
