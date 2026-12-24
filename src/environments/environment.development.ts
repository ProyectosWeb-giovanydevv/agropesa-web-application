import { Environment } from '../app/core/config/app-environment';

/**
 * Development (`npm start`). Connects to the backend started with the `dev` profile
 * (application-dev.properties), listening on port 8080 under /api/v1.
 * Set `useMock: true` to try the app without a backend (data stored in the browser).
 */
export const environment: Environment = {
  production: false,
  apiUrl: 'http://localhost:8080/api/v1',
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
