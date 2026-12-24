/** Commercial name of the app: change it here and the whole UI is updated. */
export const APP_INFO = {
  name: 'AgroPesa',
  tagline: 'Compras, pesajes y ventas de fruta en orden',
} as const;

/**
 * WhatsApp number shown to customers (account under review, legal pages…).
 * It is displayed as written here; the link to the chat is built from its digits.
 */
export const SUPPORT_WHATSAPP = '+51 928 283 639';

const PERU_PREFIX = '51';

/**
 * Link that opens a WhatsApp chat with `phone`, or null when it is not a complete number.
 * Nine-digit numbers are taken as Peruvian mobiles.
 */
export function whatsappUrl(phone: string = SUPPORT_WHATSAPP): string | null {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 9) return null;
  return `https://wa.me/${digits.length === 9 ? PERU_PREFIX + digits : digits}`;
}
