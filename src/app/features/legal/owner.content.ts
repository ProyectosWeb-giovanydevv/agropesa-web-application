import { LEGAL_INFO } from '../../core/legal/legal-info';
import { LegalItem } from './legal-document';

const { ownerName, ruc, address, email, whatsapp } = LEGAL_INFO;

const details = [ruc && `con RUC ${ruc}`, address && `con domicilio en ${address}`].filter(Boolean);

/** Owner of the service, followed by the RUC and the address when they are filled in. */
export const OWNER = [ownerName, ...details].join(', ');

/** Contact data of the owner, without the empty ones. */
export const OWNER_CONTACT: readonly LegalItem[] = [
  { term: 'Titular', text: ownerName },
  { term: 'RUC', text: ruc },
  { term: 'Dirección', text: address },
  { term: 'Correo', text: email },
  { term: 'WhatsApp', text: whatsapp },
].filter((item) => item.text);
