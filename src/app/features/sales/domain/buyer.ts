import { Partner, PartnerRepository, PartnerData } from '../../../shared/domain/partner';

/** Buyer type: merchant/market (first grade) or factory (factory grade). */
export type BuyerType = 'MERCHANT' | 'FACTORY';

/** Editable fields of a buyer. */
export interface BuyerData extends PartnerData {
  readonly type: BuyerType;
}

/** Buyer of the company's fruit: a market merchant or a factory. */
export type Buyer = Partner & BuyerData;

/** Port for the buyer directory (merchants and factories). */
export abstract class BuyerRepository extends PartnerRepository<Buyer, BuyerData> {}
