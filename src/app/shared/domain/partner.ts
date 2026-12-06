/**
 * Contact data shared by suppliers (farmers) and buyers.
 * Each context defines its own entity; this only avoids repeating fields.
 */
export interface PartnerData {
  readonly name: string;
  /** Optional DNI, RUC or foreigner ID card. */
  readonly document: string | null;
  readonly phone: string | null;
  readonly address: string | null;
}

/** Entity that can be deactivated and reactivated instead of deleted. */
export interface ActivatableEntity {
  readonly id: string;
  readonly active: boolean;
  readonly createdAt: string;
}

/** Business partner (supplier, buyer or factory) with its contact data. */
export type Partner = PartnerData & ActivatableEntity;

/** Trims a text and returns null when it is empty. */
export function normalizeText(value: string | null | undefined): string | null {
  const clean = (value ?? '').trim();
  return clean.length > 0 ? clean : null;
}

/** Generic port for partner directories (suppliers, buyers). */
export abstract class PartnerRepository<T extends Partner, D extends PartnerData> {
  abstract list(): Promise<T[]>;
  abstract create(data: D): Promise<T>;
  abstract update(id: string, data: D): Promise<T>;
  abstract changeStatus(id: string, active: boolean): Promise<T>;
}

/** Sorts partners alphabetically by name (Spanish collation). */
export function sortByName<T extends PartnerData>(list: readonly T[]): T[] {
  return [...list].sort((a, b) => a.name.localeCompare(b.name, 'es'));
}
