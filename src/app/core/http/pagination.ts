import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

/** Page as returned by the backend. */
export interface Page<T> {
  readonly content: readonly T[];
  readonly page: number;
  readonly size: number;
  readonly totalElements: number;
  readonly totalPages: number;
}

const PAGE_SIZE = 200;
const MAX_PAGES = 50;

/** Walks through every page of a listing (up to 10,000 records). */
export async function fetchAllPages<T>(
  http: HttpClient,
  url: string,
  params: HttpParams,
): Promise<T[]> {
  const result: T[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const p = await firstValueFrom(
      http.get<Page<T>>(url, { params: params.set('page', page).set('size', PAGE_SIZE) }),
    );
    result.push(...p.content);
    if (page + 1 >= p.totalPages || p.content.length === 0) break;
  }
  return result;
}
