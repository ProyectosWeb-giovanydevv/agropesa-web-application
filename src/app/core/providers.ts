import { Provider, Type } from '@angular/core';
import { environment } from '../../environments/environment';
import { AuthGateway } from './auth/auth.gateway';
import { AuthHttpGateway } from './auth/auth-http.gateway';
import { AuthMockGateway } from './auth/auth-mock.gateway';
import {
  CompanyHttpRepository,
  CompanyMockRepository,
  CompanyRepository,
} from './company/company.repository';
import { CatalogHttpRepository, CatalogMockRepository, CatalogRepository } from './catalog/catalog';
import {
  FactoryStockHttpRepository,
  FactoryStockMockRepository,
} from '../features/factory/infrastructure/factory-stock.repositories';
import { FactoryStockRepository } from '../features/factory/factory-stock.service';
import { PurchaseRepository } from '../features/purchases/domain/purchase';
import { PriceRepository } from '../features/purchases/domain/price';
import { SupplierRepository } from '../features/purchases/domain/supplier';
import {
  PurchaseHttpRepository,
  PurchaseMockRepository,
} from '../features/purchases/infrastructure/purchase.repositories';
import {
  PriceHttpRepository,
  PriceMockRepository,
} from '../features/purchases/infrastructure/price.repositories';
import {
  SupplierHttpRepository,
  SupplierMockRepository,
} from '../features/purchases/infrastructure/supplier.repositories';
import { AdminRepository } from '../features/admin/domain/admin';
import {
  AdminHttpRepository,
  AdminMockRepository,
} from '../features/admin/infrastructure/admin.repositories';
import { BuyerRepository } from '../features/sales/domain/buyer';
import { SaleRepository } from '../features/sales/domain/sale';
import {
  BuyerHttpRepository,
  BuyerMockRepository,
} from '../features/sales/infrastructure/buyer.repositories';
import {
  SaleHttpRepository,
  SaleMockRepository,
} from '../features/sales/infrastructure/sale.repositories';

/**
 * Dependency injection of ports → adapters (hexagonal architecture).
 * With `useMock` the app runs without a backend; with `useMock: false` it uses the real API
 * without changing any screen.
 */
function adapter<T>(
  port: abstract new (...args: never[]) => T,
  http: Type<T>,
  mock: Type<T>,
): Provider {
  return { provide: port, useClass: environment.useMock ? mock : http };
}

/** Providers that bind every port to its HTTP or demo adapter according to `environment.useMock`. */
export const DATA_PROVIDERS: Provider[] = [
  adapter(AuthGateway, AuthHttpGateway, AuthMockGateway),
  adapter(CompanyRepository, CompanyHttpRepository, CompanyMockRepository),
  adapter(AdminRepository, AdminHttpRepository, AdminMockRepository),
  adapter(CatalogRepository, CatalogHttpRepository, CatalogMockRepository),
  adapter(SupplierRepository, SupplierHttpRepository, SupplierMockRepository),
  adapter(PurchaseRepository, PurchaseHttpRepository, PurchaseMockRepository),
  adapter(PriceRepository, PriceHttpRepository, PriceMockRepository),
  adapter(BuyerRepository, BuyerHttpRepository, BuyerMockRepository),
  adapter(SaleRepository, SaleHttpRepository, SaleMockRepository),
  adapter(FactoryStockRepository, FactoryStockHttpRepository, FactoryStockMockRepository),
];
