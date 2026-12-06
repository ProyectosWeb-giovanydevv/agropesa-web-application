import { Environment } from '../app/core/config/entorno';

/**
 * Desarrollo (`npm start`). Se conecta al backend levantado con el perfil `dev`
 * (application-dev.properties), que escucha en el puerto 8080 con el prefijo /api/v1.
 * Pon `useMock: true` para probar la app sin backend (datos en el navegador).
 */
export const environment: Environment = {
  production: false,
  apiUrl: 'http://localhost:8080/api/v1',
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
