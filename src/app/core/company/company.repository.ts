import { endpointUrl } from '../config/api';
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { blobToDataUrl, logoFormData } from '../http/files';
import { LocalDb, delay } from '../storage/local-db';
import { EMPTY_COMPANY, Company } from './company.models';

/** Port for the company profile and its logo. */
export abstract class CompanyRepository {
  abstract get(): Promise<Company>;
  abstract save(company: Company): Promise<Company>;
}

interface CompanyDto {
  readonly companyName: string;
  readonly ruc: string | null;
  readonly phone: string | null;
  readonly address: string | null;
  readonly hasLogo: boolean;
}

function fromDto(dto: CompanyDto, logo: string | null): Company {
  return {
    legalName: dto.companyName,
    ruc: dto.ruc,
    phone: dto.phone,
    address: dto.address,
    email: null,
    logo,
  };
}

function toDto(e: Company): unknown {
  return {
    companyName: e.legalName,
    ruc: e.ruc,
    phone: e.phone,
    address: e.address,
  };
}

/**
 * Company: data through GET/PUT and the logo separately (binary GET, multipart PUT, DELETE).
 * Inside the app the logo is still a data URL, which is what the UI, PDF and Excel use.
 */
@Injectable()
export class CompanyHttpRepository extends CompanyRepository {
  private readonly http = inject(HttpClient);
  private readonly url = endpointUrl('company');
  private currentLogo: string | null = null;

  async get(): Promise<Company> {
    const dto = await firstValueFrom(this.http.get<CompanyDto>(this.url));
    this.currentLogo = dto.hasLogo ? await this.readLogo() : null;
    return fromDto(dto, this.currentLogo);
  }

  async save(company: Company): Promise<Company> {
    const dto = await firstValueFrom(this.http.put<CompanyDto>(this.url, toDto(company)));
    if (company.logo !== this.currentLogo) {
      if (company.logo) {
        await firstValueFrom(
          this.http.put<void>(`${this.url}/logo`, await logoFormData(company.logo)),
        );
      } else {
        await firstValueFrom(this.http.delete<void>(`${this.url}/logo`));
      }
      this.currentLogo = company.logo;
    }
    return fromDto(dto, this.currentLogo);
  }

  private async readLogo(): Promise<string | null> {
    try {
      const blob = await firstValueFrom(
        this.http.get(`${this.url}/logo`, { responseType: 'blob' }),
      );
      return await blobToDataUrl(blob);
    } catch {
      return null;
    }
  }
}

/** Demo adapter of {@link CompanyRepository} that stores the company in the browser. */
@Injectable()
export class CompanyMockRepository extends CompanyRepository {
  private readonly db = inject(LocalDb);

  get(): Promise<Company> {
    return delay(this.db.read<Company>('demo.company', EMPTY_COMPANY));
  }

  save(company: Company): Promise<Company> {
    this.db.write('demo.company', company);
    return delay(company);
  }
}
