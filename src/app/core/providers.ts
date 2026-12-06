import { Provider, Type } from '@angular/core';
import { environment } from '../../environments/environment';
import { AuthGateway } from './auth/auth.gateway';
import { AuthHttpGateway } from './auth/auth-http.gateway';
import { AuthMockGateway } from './auth/auth-mock.gateway';
import {
  EmpresaHttpRepository,
  EmpresaMockRepository,
  EmpresaRepository,
} from './empresa/empresa.repository';
import {
  CatalogoHttpRepository,
  CatalogoMockRepository,
  CatalogoRepository,
} from './catalogo/catalogo';
import {
  PasaPendienteHttpRepository,
  PasaPendienteMockRepository,
} from '../features/fabrica/infrastructure/pasa-pendiente.repositories';
import { PasaPendienteRepository } from '../features/fabrica/stock-pasa.service';
import { CompraRepository } from '../features/compras/domain/compra';
import { PrecioRepository } from '../features/compras/domain/precio';
import { ProveedorRepository } from '../features/compras/domain/proveedor';
import {
  CompraHttpRepository,
  CompraMockRepository,
} from '../features/compras/infrastructure/compra.repositories';
import {
  PrecioHttpRepository,
  PrecioMockRepository,
} from '../features/compras/infrastructure/precio.repositories';
import {
  ProveedorHttpRepository,
  ProveedorMockRepository,
} from '../features/compras/infrastructure/proveedor.repositories';
import { CompradorRepository } from '../features/ventas/domain/comprador';
import { VentaRepository } from '../features/ventas/domain/venta';
import {
  CompradorHttpRepository,
  CompradorMockRepository,
} from '../features/ventas/infrastructure/comprador.repositories';
import {
  VentaHttpRepository,
  VentaMockRepository,
} from '../features/ventas/infrastructure/venta.repositories';

/**
 * Inyección de dependencias de puertos → adaptadores (arquitectura hexagonal).
 * Con `useMock` la app funciona sin backend; al poner `useMock: false` usa el API real
 * sin cambiar ninguna pantalla.
 */
function adaptador<T>(
  puerto: abstract new (...args: never[]) => T,
  http: Type<T>,
  mock: Type<T>,
): Provider {
  return { provide: puerto, useClass: environment.useMock ? mock : http };
}

export const PROVEEDORES_DE_DATOS: Provider[] = [
  adaptador(AuthGateway, AuthHttpGateway, AuthMockGateway),
  adaptador(EmpresaRepository, EmpresaHttpRepository, EmpresaMockRepository),
  adaptador(CatalogoRepository, CatalogoHttpRepository, CatalogoMockRepository),
  adaptador(ProveedorRepository, ProveedorHttpRepository, ProveedorMockRepository),
  adaptador(CompraRepository, CompraHttpRepository, CompraMockRepository),
  adaptador(PrecioRepository, PrecioHttpRepository, PrecioMockRepository),
  adaptador(CompradorRepository, CompradorHttpRepository, CompradorMockRepository),
  adaptador(VentaRepository, VentaHttpRepository, VentaMockRepository),
  adaptador(PasaPendienteRepository, PasaPendienteHttpRepository, PasaPendienteMockRepository),
];
