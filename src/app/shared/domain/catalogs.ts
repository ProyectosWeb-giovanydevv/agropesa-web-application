/**
 * Ubiquitous language shared by the Purchases and Sales contexts.
 * If more fruits are added in the future, extend `Fruit` without touching the rest.
 */
export type Fruit = 'PASSION_FRUIT';

/** Product grade after sorting it in the field. */
export type Grade = 'FIRST' | 'FACTORY';

/** Container the product is weighed or sold in. */
export type Container = 'BOX' | 'CRATE';

/** Value with its Spanish label for selects and segmented controls. */
export interface Option<T extends string> {
  readonly value: T;
  readonly label: string;
}

/** Product grades with their Spanish labels. */
export const GRADES: readonly Option<Grade>[] = [
  { value: 'FIRST', label: 'Primera' },
  { value: 'FACTORY', label: 'Fábrica (pasa)' },
];

/** Container types with their Spanish labels. */
export const CONTAINERS: readonly Option<Container>[] = [
  { value: 'BOX', label: 'Caja' },
  { value: 'CRATE', label: 'Jaba' },
];

/** Spanish label of a grade. */
export function gradeLabel(value: Grade): string {
  return GRADES.find((c) => c.value === value)?.label ?? value;
}

/** Spanish label of a container type. */
export function containerLabel(value: Container): string {
  return CONTAINERS.find((e) => e.value === value)?.label ?? value;
}

/** Type guard for {@link Grade}. */
export function isGrade(value: unknown): value is Grade {
  return GRADES.some((c) => c.value === value);
}

/** Type guard for {@link Container}. */
export function isContainer(value: unknown): value is Container {
  return CONTAINERS.some((e) => e.value === value);
}
