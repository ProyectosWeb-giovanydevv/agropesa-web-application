import { Container, isContainer } from '../domain/catalogs';

/* DTOs shared by several contexts (purchases, sales, factory). */

/** Weighing as sent by the backend (container type = BOX | CRATE). */
export interface WeighingDto {
  readonly number?: number;
  readonly kilograms: number;
  readonly containerCount: number;
  readonly containerType: string;
}

/** Short partner reference embedded in backend purchases and sales. */
export interface PartnerSummaryDto {
  readonly id: string;
  readonly name: string;
  readonly document: string | null;
}

/** Maps a backend container type into the app {@link Container}. */
export function containerFromDto(value: string | null | undefined): Container {
  return isContainer(value ?? '') ? (value as Container) : 'CRATE';
}
