import { Environment } from '../app/core/config/app-environment';

/**
 * Production (`npm run build`). The backend runs with the `prod` profile
 * (application-prod.properties) and Nginx forwards `/api` to it.
 */
export const environment: Environment = {
  production: true,
  // With Docker, Nginx forwards /api/v1 to the backend. If the backend lives on another domain,
  // put its real URL here, for example 'https://api.your-domain.pe/api/v1'.
  apiUrl: '/api/v1',
  useMock: false,
  googleClientId: '436854976303-cptcqiakh3jmff8obrc3f2evfusqokoo.apps.googleusercontent.com',
  endpoints: {
    auth: '/auth',
    company: '/company',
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
