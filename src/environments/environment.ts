import { Environment } from '../app/core/config/entorno';

/**
 * Producción (`npm run build`). El backend corre con el perfil `prod`
 * (application-prod.properties) y Nginx reenvía `/api` hacia él.
 */
export const environment: Environment = {
  production: true,
  // Con Docker, Nginx reenvía /api/v1 al backend. Si el backend está en otro dominio,
  // pon aquí su URL real, por ejemplo 'https://api.tu-dominio.pe/api/v1'.
  apiUrl: '/api/v1',
  useMock: false,
  googleClientId: '',
  endpoints: {
    auth: '/auth',
    empresa: '/empresa',
    productos: '/productos',
    calidades: '/calidades',
    precios: '/precios',
    proveedores: '/proveedores',
    compradores: '/compradores',
    fabricas: '/fabricas',
    compras: '/compras',
    ventas: '/ventas',
    ventasFabrica: '/fabrica/ventas',
    pasaPendiente: '/fabrica/pendiente',
  },
};
