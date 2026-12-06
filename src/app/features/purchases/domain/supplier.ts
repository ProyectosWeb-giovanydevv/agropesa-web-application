import { Partner, PartnerRepository, PartnerData } from '../../../shared/domain/partner';

/** Farmer who sells fruit to the company. */
export type Supplier = Partner;
/** Editable fields of a supplier. */
export type SupplierData = PartnerData;

/** Port for the supplier (farmer) directory. */
export abstract class SupplierRepository extends PartnerRepository<Supplier, SupplierData> {}
