import { Company } from '../../../core/company/company.models';

/**
 * Neutral report model. Screens build a `ReportDocument` and the renderers
 * (PDF, Excel) draw it: Strategy pattern, with no duplicated logic.
 */
export type ColumnType = 'text' | 'integer' | 'kg' | 'soles' | 'percentage';
/** Raw value of a report cell. */
export type Value = string | number | null;
/** Colour tone of a report section or highlight. */
export type Tone = 'purple' | 'yellow' | 'orange' | 'green';

/** Column of a report table. */
export interface Column {
  readonly title: string;
  readonly type: ColumnType;
  /** Relative width (Excel: characters). */
  readonly width?: number;
}

/** Report section rendered as a table with optional totals and explanation lines. */
export interface TableSection {
  readonly title: string;
  readonly tone: Tone;
  readonly columns: readonly Column[];
  readonly rows: readonly (readonly Value[])[];
  readonly totals?: readonly Value[];
  /** Lines explaining the calculation below the table (e.g. «582 kg × S/ 2.80 = S/ 1,629.60»). */
  readonly explanation?: readonly string[];
}

/** Label/value pair shown in the report general data block. */
export interface DataField {
  readonly label: string;
  readonly value: string;
}

/** Key figure shown as a card at the top of a report. */
export interface Highlight {
  readonly label: string;
  readonly value: string;
  readonly tone: Tone;
}

/** Complete report ready to be rendered as PDF or Excel. */
export interface ReportDocument {
  readonly fileName: string;
  readonly title: string;
  readonly subtitle: string;
  readonly company: Company;
  readonly data: readonly DataField[];
  readonly highlights: readonly Highlight[];
  readonly sections: readonly TableSection[];
  readonly orientation: 'vertical' | 'horizontal';
  readonly footerNote?: string;
}

/** Brand colours used by the report renderers. */
export const COLORS: Record<
  Tone | 'dark' | 'light' | 'gray',
  { readonly hex: string; readonly rgb: [number, number, number] }
> = {
  purple: { hex: '4F1F70', rgb: [79, 31, 112] },
  yellow: { hex: 'F6C026', rgb: [246, 192, 38] },
  orange: { hex: 'F08A24', rgb: [240, 138, 36] },
  green: { hex: '3C9343', rgb: [60, 147, 67] },
  dark: { hex: '2A0F3D', rgb: [42, 15, 61] },
  light: { hex: 'F8F3FB', rgb: [248, 243, 251] },
  gray: { hex: '7B7584', rgb: [123, 117, 132] },
};

/** Text colour readable on top of the tone background. */
export function textOn(tone: Tone): [number, number, number] {
  return tone === 'yellow' ? COLORS.dark.rgb : [255, 255, 255];
}

/** Builds a file-name-safe slug from a text (no accents, lowercase, dashes). */
export function slug(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
}

/** Starts a browser download of the given blob with the given file name. */
export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
