import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { CompanyStore } from '../../../core/company/company.store';
import { FactoryStockService } from '../../factory/factory-stock.service';
import { ReportExporter } from '../../reports/application/report-exporter';
import { BuyerRepository } from '../domain/buyer';
import { Sale, SaleRepository } from '../domain/sale';
import { SaleListPage } from './sale-list.page';

const sale = (over: Partial<Sale>): Sale => ({
  id: 's1',
  code: 'V-000001',
  buyerId: 'c1',
  buyerName: 'Mercado Central',
  buyerType: 'MERCHANT',
  dateTime: '2026-12-05T07:30:00',
  grade: 'FIRST',
  container: null,
  containerCount: 0,
  kilos: 120,
  pricePerKg: 3.5,
  total: 420,
  weighings: [],
  notes: null,
  cancelled: false,
  editable: true,
  origin: null,
  ...over,
});

async function render(sales: Sale[], mode: 'normal' | 'factory' = 'normal') {
  TestBed.configureTestingModule({
    imports: [SaleListPage],
    providers: [
      provideRouter([]),
      { provide: SaleRepository, useValue: { list: () => Promise.resolve(sales) } },
      { provide: BuyerRepository, useValue: { list: () => Promise.resolve([]) } },
      { provide: FactoryStockService, useValue: {} },
      { provide: ReportExporter, useValue: {} },
      { provide: CompanyStore, useValue: {} },
    ],
  });
  const fixture = TestBed.createComponent(SaleListPage);
  fixture.componentRef.setInput('mode', mode);
  fixture.detectChanges();
  await settle();
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

function correctLinks(el: HTMLElement): string[] {
  return [...el.querySelectorAll('a')]
    .filter((a) => a.textContent?.includes('Corregir'))
    .map((a) => a.getAttribute('href') ?? '');
}

/** Lets the async ngOnInit and its mocked repository calls finish. */
async function settle(): Promise<void> {
  for (let i = 0; i < 10; i++) await new Promise((resolve) => setTimeout(resolve));
}

describe('SaleListPage correction action', () => {
  it('links each editable sale to its correction screen', async () => {
    const el = await render([sale({ id: 's1' }), sale({ id: 's2', code: 'V-000002' })]);
    expect(correctLinks(el)).toEqual(['/sales/s1/edit', '/sales/s2/edit']);
  });

  it('hides the action for cancelled sales and sales that are no longer editable', async () => {
    const el = await render([
      sale({ id: 's1', cancelled: true, editable: false }),
      sale({ id: 's2', editable: false }),
      sale({ id: 's3' }),
    ]);
    expect(correctLinks(el)).toEqual(['/sales/s3/edit']);
  });

  it('links factory sales to the factory correction screen', async () => {
    const el = await render(
      [sale({ id: 'vf1', code: 'VF-000001', buyerType: 'FACTORY', grade: 'FACTORY' })],
      'factory',
    );
    expect(correctLinks(el)).toEqual(['/factory/sales/vf1/edit']);
  });
});
