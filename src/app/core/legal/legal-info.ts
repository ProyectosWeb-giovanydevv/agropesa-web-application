import { APP_INFO, SUPPORT_WHATSAPP } from '../app-info';

/**
 * Data of the owner of the service, printed in the Terms and Conditions and the Privacy Policy.
 * `ruc` and `address` are optional: while they are empty, the texts do not mention them. The WhatsApp
 * number is `SUPPORT_WHATSAPP`, in `core/app-info.ts`.
 */
export const LEGAL_INFO: Readonly<
  Record<'serviceName' | 'ownerName' | 'ruc' | 'address' | 'email' | 'whatsapp', string>
> = {
  serviceName: APP_INFO.name,
  ownerName: 'Giovany Torres Apolinario',
  ruc: '',
  address: '',
  email: 'smithtxp@gmail.com',
  whatsapp: SUPPORT_WHATSAPP,
};

/**
 * Version (publication date, yyyy-MM-dd) of the legal texts, also shown as their last update.
 * It must match `app.legal.terms-version` in the backend, which stores it when a user accepts them.
 */
export const TERMS_VERSION = '2026-12-24';
