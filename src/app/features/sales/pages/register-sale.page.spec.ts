import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../../../core/http/api-error';
import { ToastService } from '../../../core/ui/toast.service';
import { FactoryLot, FactoryStockService } from '../../factory/factory-stock.service';
import { Buyer, BuyerRepository } from '../domain/buyer';
import { NewSale, Sale, SaleRepository } from '../domain/sale';
import { RegisterSalePage } from './register-sale.page';

const buyer = (over: Partial<Buyer> = {}): Buyer => ({
  id: 'c1',
  name: 'Mercado Central',
  document: null,
  phone: null,
  address: null,
  active: true,
  createdAt: '2026-01-01T00:00:00',
  type: 'MERCHANT',
  ...over,
});

const buyerSale = (over: Partial<Sale> = {}): Sale => ({
  id: 's1',
  code: 'V-000012',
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
  notes: 'Buena fruta',
  cancelled: false,
  editable: true,
  origin: null,
  ...over,
});

const lot = (lotId: string, kilos: number, dateTime: string): FactoryLot => ({
  lotId,
  purchaseId: lotId,
  code: `C-${lotId}`,
  supplierName: 'Juan Pérez',
  dateTime,
  kilos,
  carryOver: false,
  sourceSaleCode: null,
});

/** Lets the async ngOnInit and its mocked repository calls finish. */
async function settle(): Promise<void> {
  for (let i = 0; i < 10; i++) await new Promise((resolve) => setTimeout(resolve));
}

describe('RegisterSalePage (correction)', () => {
  let sales: {
    list: ReturnType<typeof vi.fn>;
    get: ReturnType<typeof vi.fn>;
    register: ReturnType<typeof vi.fn>;
    correct: ReturnType<typeof vi.fn>;
    cancel: ReturnType<typeof vi.fn>;
  };
  let stock: { get: ReturnType<typeof vi.fn>; lotsForCorrection: ReturnType<typeof vi.fn> };
  let buyers: Buyer[];

  function setUp(id: string | null): void {
    TestBed.configureTestingModule({
      imports: [RegisterSalePage],
      providers: [
        provideRouter([]),
        { provide: BuyerRepository, useValue: { list: () => Promise.resolve(buyers) } },
        { provide: SaleRepository, useValue: sales },
        { provide: FactoryStockService, useValue: stock },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap(id ? { id } : {}) } },
        },
      ],
    });
  }

  async function render(mode: 'normal' | 'factory' = 'normal') {
    const fixture = TestBed.createComponent(RegisterSalePage);
    fixture.componentRef.setInput('mode', mode);
    fixture.detectChanges();
    await settle();
    fixture.detectChanges();
    return fixture;
  }

  beforeEach(() => {
    sales = {
      list: vi.fn(),
      get: vi.fn(),
      register: vi.fn(),
      correct: vi.fn((s: Sale, d: NewSale) => Promise.resolve({ ...s, ...d })),
      cancel: vi.fn(),
    };
    stock = { get: vi.fn(), lotsForCorrection: vi.fn() };
    buyers = [buyer(), buyer({ id: 'c2', name: 'Otro', active: false })];
  });

  it('loads the buyer sale into the form and shows the correction title', async () => {
    sales.get.mockResolvedValue(buyerSale());
    setUp('s1');
    const fixture = await render();
    const page = fixture.componentInstance;

    expect(sales.get).toHaveBeenCalledWith('s1', 'MERCHANT');
    expect(page['form'].getRawValue()).toMatchObject({
      buyerId: 'c1',
      dateTime: '2026-12-05T07:30',
      pricePerKg: 3.5,
      kilos: 120,
      withWeighings: false,
      notes: 'Buena fruta',
    });
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Corregir venta V-000012');
    expect(text).toContain('Guardar cambios');
  });

  it('loads the separate weighings of the sale', async () => {
    sales.get.mockResolvedValue(
      buyerSale({
        kilos: 70,
        containerCount: 5,
        weighings: [
          { number: 1, container: 'CRATE', containerCount: 3, kilos: 40 },
          { number: 2, container: 'BOX', containerCount: 2, kilos: 30 },
        ],
      }),
    );
    setUp('s1');
    const page = (await render()).componentInstance;

    expect(page['form'].controls.withWeighings.value).toBe(true);
    expect(page['saleKilos']()).toBe(70);
  });

  it('keeps a deactivated buyer selectable when it is the sale buyer', async () => {
    sales.get.mockResolvedValue(buyerSale({ buyerId: 'c2', buyerName: 'Otro' }));
    setUp('s1');
    const page = (await render()).componentInstance;

    expect(page['buyers']().map((c) => c.id)).toEqual(['c1', 'c2']);
  });

  it('saves the correction with the full body and goes back to the list', async () => {
    const sale = buyerSale();
    sales.get.mockResolvedValue(sale);
    setUp('s1');
    const fixture = await render();
    const page = fixture.componentInstance;
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const success = vi.spyOn(TestBed.inject(ToastService), 'success');

    page['form'].patchValue({ pricePerKg: 4, kilos: 100, dateTime: '2026-12-04T06:15' });
    await page['save']();

    expect(sales.register).not.toHaveBeenCalled();
    expect(sales.correct).toHaveBeenCalledWith(
      sale,
      expect.objectContaining({
        buyerId: 'c1',
        dateTime: '2026-12-04T06:15:00',
        grade: 'FIRST',
        kilos: 100,
        pricePerKg: 4,
        notes: 'Buena fruta',
        origin: null,
      }),
    );
    expect(success).toHaveBeenCalledWith('Venta V-000012 corregida.');
    expect(navigate).toHaveBeenCalledWith(['/sales']);
  });

  it('shows the backend error and stays on the screen when the correction is rejected', async () => {
    sales.get.mockResolvedValue(buyerSale());
    sales.correct.mockRejectedValue(
      new AppError('No hay stock suficiente de primera.', 'INSUFFICIENT_STOCK'),
    );
    setUp('s1');
    const page = (await render()).componentInstance;
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');
    const error = vi.spyOn(TestBed.inject(ToastService), 'error');

    await page['save']();

    expect(error).toHaveBeenCalledWith(expect.objectContaining({ code: 'INSUFFICIENT_STOCK' }));
    expect(navigate).not.toHaveBeenCalled();
  });

  it('loads a factory sale with its settled lots selected and its carry-over', async () => {
    buyers = [buyer({ id: 'f1', name: 'Fábrica Norte', type: 'FACTORY' })];
    const sale = buyerSale({
      id: 'vf1',
      code: 'VF-000003',
      buyerId: 'f1',
      buyerType: 'FACTORY',
      grade: 'FACTORY',
      kilos: 200,
      pricePerKg: 0.8,
      origin: {
        lotIds: ['l1'],
        purchasedKilos: 235.5,
        firstPickup: '2026-12-01T08:00:00',
        carriedOverKilos: 30,
      },
    });
    sales.get.mockResolvedValue(sale);
    stock.lotsForCorrection.mockResolvedValue([
      lot('l1', 235.5, '2026-12-01T08:00:00'),
      lot('l2', 50, '2026-12-03T08:00:00'),
    ]);
    setUp('vf1');
    const fixture = await render('factory');
    const page = fixture.componentInstance;
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    expect(sales.get).toHaveBeenCalledWith('vf1', 'FACTORY');
    expect(stock.get).not.toHaveBeenCalled();
    expect(page['lots']().map((l) => l.lotId)).toEqual(['l1', 'l2']);
    expect([...page['selection']()]).toEqual(['l1']);
    expect(page['storedKilos']()).toBe(235.5);
    expect(page['form'].controls.carriedOverKilos.value).toBe(30);

    await page['save']();
    expect(sales.correct).toHaveBeenCalledWith(
      sale,
      expect.objectContaining({
        grade: 'FACTORY',
        kilos: 200,
        origin: expect.objectContaining({ lotIds: ['l1'], carriedOverKilos: 30 }),
      }),
    );
    expect(navigate).toHaveBeenCalledWith(['/factory/sales']);
  });

  it('goes back to the list when the sale can no longer be corrected', async () => {
    sales.get.mockResolvedValue(buyerSale({ editable: false }));
    setUp('s1');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const error = vi.spyOn(TestBed.inject(ToastService), 'error');
    await render();

    expect(error).toHaveBeenCalledWith(expect.objectContaining({ code: 'NOT_EDITABLE' }));
    expect(navigate).toHaveBeenCalledWith(['/sales']);
  });

  it('registers a new sale when there is no id', async () => {
    setUp(null);
    const fixture = await render();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(sales.get).not.toHaveBeenCalled();
    expect(text).toContain('Registrar venta');
    expect(text).toContain('Guardar venta');
  });
});
