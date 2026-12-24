import { Environment } from '../app/core/config/app-environment';

/**
 * Production (`npm run build`). The backend runs with the `prod` profile
 * (application-prod.properties) on its own server, and this app is hosted on Cloudflare Pages.
 */
export const environment: Environment = {
  production: true,
  // The backend must list the URL of this app in CORS_ALLOWED_ORIGINS.
  // For the Docker image, where Nginx forwards /api to the backend, use '/api/v1' instead.
  apiUrl: 'https://35-253-2-221.sslip.io/api/v1',
  useMock: false,
  googleClientId: '436854976303-cptcqiakh3jmff8obrc3f2evfusqokoo.apps.googleusercontent.com',
  endpoints: {
    auth: '/auth',
    company: '/company',
    admin: '/admin',
    products: '/products',
    grades: '/grades',
    prices: '/prices',
    suppliers: '/suppliers',
    buyers: '/buyers',
    factories: '/factories',
    purchases: '/purchases',
    sales: '/sales',
    factorySales: '/factory/sales',
    factoryStock: '/factory/pending',
  },
};
