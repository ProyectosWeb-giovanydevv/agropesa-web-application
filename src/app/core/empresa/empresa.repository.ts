import { urlApi } from '../config/api';
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { blobADataUrl, formularioLogo } from '../http/archivos';
import { LocalDb, demora } from '../storage/local-db';
import { EMPRESA_VACIA, Empresa } from './empresa.models';

export abstract class EmpresaRepository {
  abstract obtener(): Promise<Empresa>;
  abstract guardar(empresa: Empresa): Promise<Empresa>;
}

interface EmpresaDto {
  readonly nombreEmpresa: string;
  readonly ruc: string | null;
  readonly telefono: string | null;
  readonly direccion: string | null;
  readonly tieneLogo: boolean;
}

function desdeDto(dto: EmpresaDto, logo: string | null): Empresa {
  return {
    razonSocial: dto.nombreEmpresa,
    ruc: dto.ruc,
    telefono: dto.telefono,
    direccion: dto.direccion,
    email: null,
    logo,
  };
}

function aDto(e: Empresa): unknown {
  return {
    nombreEmpresa: e.razonSocial,
    ruc: e.ruc,
    telefono: e.telefono,
    direccion: e.direccion,
  };
}

/**
 * Empresa: datos con GET/PUT /empresa y logo aparte (binario con GET, multipart con PUT, DELETE).
 * Hacia la app el logo sigue siendo un data URL, que es lo que usan la UI, el PDF y el Excel.
 */
@Injectable()
export class EmpresaHttpRepository extends EmpresaRepository {
  private readonly http = inject(HttpClient);
  private readonly url = urlApi('empresa');
  private logoActual: string | null = null;

  async obtener(): Promise<Empresa> {
    const dto = await firstValueFrom(this.http.get<EmpresaDto>(this.url));
    this.logoActual = dto.tieneLogo ? await this.leerLogo() : null;
    return desdeDto(dto, this.logoActual);
  }

  async guardar(empresa: Empresa): Promise<Empresa> {
    const dto = await firstValueFrom(this.http.put<EmpresaDto>(this.url, aDto(empresa)));
    if (empresa.logo !== this.logoActual) {
      if (empresa.logo) {
        await firstValueFrom(
          this.http.put<void>(`${this.url}/logo`, await formularioLogo(empresa.logo)),
        );
      } else {
        await firstValueFrom(this.http.delete<void>(`${this.url}/logo`));
      }
      this.logoActual = empresa.logo;
    }
    return desdeDto(dto, this.logoActual);
  }

  private async leerLogo(): Promise<string | null> {
    try {
      const blob = await firstValueFrom(
        this.http.get(`${this.url}/logo`, { responseType: 'blob' }),
      );
      return await blobADataUrl(blob);
    } catch {
      return null;
    }
  }
}

@Injectable()
export class EmpresaMockRepository extends EmpresaRepository {
  private readonly db = inject(LocalDb);

  obtener(): Promise<Empresa> {
    return demora(this.db.leer<Empresa>('demo.empresa', EMPRESA_VACIA));
  }

  guardar(empresa: Empresa): Promise<Empresa> {
    this.db.escribir('demo.empresa', empresa);
    return demora(empresa);
  }
}
