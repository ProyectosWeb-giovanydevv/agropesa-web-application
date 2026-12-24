/** Entry of a list: plain text, optionally introduced by a highlighted term. */
export interface LegalItem {
  readonly term?: string;
  readonly text: string;
}

/** Paragraph (text) or list of a legal section. */
export type LegalBlock = string | readonly LegalItem[];

/** Numbered section of a legal text. */
export interface LegalSection {
  readonly title: string;
  readonly blocks: readonly LegalBlock[];
}

/** Legal text rendered by the legal page. */
export interface LegalDocument {
  readonly title: string;
  readonly intro: string;
  readonly sections: readonly LegalSection[];
}
