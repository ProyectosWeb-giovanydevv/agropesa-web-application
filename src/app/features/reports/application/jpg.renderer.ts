import { AppError } from '../../../core/http/api-error';
import { formatValue } from './format';
import { COLORS, ReportDocument, TableSection, downloadBlob, textOn } from './report-document';

type RGB = readonly [number, number, number];
type Align = 'left' | 'right' | 'center';
/** One drawing step, recorded during layout and replayed on the final canvas. */
type Op = (ctx: CanvasRenderingContext2D) => void;

/** Image width: sharp on a phone screen and small enough to share by chat. */
const WIDTH = 1080;
const MARGIN = 56;
const CONTENT = WIDTH - MARGIN * 2;
const FONT = '"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
/** Browsers refuse taller canvases; longer reports must be exported as PDF. */
const MAX_HEIGHT = 30000;
const JPEG_QUALITY = 0.92;
const GRID: RGB = [233, 229, 238];
const TOTALS_FILL: RGB = [255, 246, 214];
const WHITE: RGB = [255, 255, 255];

function rgb(color: RGB): string {
  return `rgb(${color[0]}, ${color[1]}, ${color[2]})`;
}

function font(size: number, bold = false): string {
  return `${bold ? 'bold' : 'normal'} ${size}px ${FONT}`;
}

/**
 * Lays the content out top to bottom on a measuring context and records every drawing
 * step, so the final canvas can be created with exactly the height the content needs.
 */
class Layout {
  readonly ops: Op[] = [];
  y = 0;

  constructor(private readonly measure: CanvasRenderingContext2D) {}

  width(text: string, f: string): number {
    this.measure.font = f;
    return this.measure.measureText(text).width;
  }

  /** Splits a text into lines no wider than `max` (words longer than a line are kept whole). */
  wrap(text: string, f: string, max: number): string[] {
    const lines: string[] = [];
    let line = '';
    for (const word of text.split(/\s+/).filter((w) => w.length > 0)) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && this.width(candidate, f) > max) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) lines.push(line);
    return lines.length > 0 ? lines : [''];
  }

  /** Largest font size (down to `min`) at which the text fits; ellipsis as a last resort. */
  fit(text: string, size: number, min: number, bold: boolean, max: number): [string, string] {
    for (let s = size; s >= min; s--) {
      if (this.width(text, font(s, bold)) <= max) return [text, font(s, bold)];
    }
    const f = font(min, bold);
    let cut = text;
    while (cut.length > 1 && this.width(`${cut}…`, f) > max) cut = cut.slice(0, -1);
    return [`${cut}…`, f];
  }

  rect(x: number, y: number, w: number, h: number, color: RGB, radius = 0): void {
    this.ops.push((ctx) => {
      ctx.fillStyle = rgb(color);
      ctx.beginPath();
      if (radius > 0) ctx.roundRect(x, y, w, h, radius);
      else ctx.rect(x, y, w, h);
      ctx.fill();
    });
  }

  line(x1: number, y1: number, x2: number, y2: number, color: RGB, width: number): void {
    this.ops.push((ctx) => {
      ctx.strokeStyle = rgb(color);
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    });
  }

  /** Draws one line of text vertically centred on `cy`. */
  text(text: string, x: number, cy: number, f: string, color: RGB, align: Align = 'left'): void {
    this.ops.push((ctx) => {
      ctx.font = f;
      ctx.fillStyle = rgb(color);
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x, cy);
    });
  }

  image(img: HTMLImageElement, x: number, y: number, box: number): void {
    const scale = Math.min(box / img.naturalWidth, box / img.naturalHeight);
    const w = img.naturalWidth * scale;
    const h = img.naturalHeight * scale;
    this.ops.push((ctx) => ctx.drawImage(img, x + (box - w) / 2, y + (box - h) / 2, w, h));
  }
}

async function loadImage(src: string | null | undefined): Promise<HTMLImageElement | null> {
  if (!src) return null;
  const img = new Image();
  img.src = src;
  try {
    await img.decode();
    return img.naturalWidth > 0 ? img : null;
  } catch {
    return null; // invalid logo: skipped
  }
}

/** Purple band with the logo and the company data, plus the brand stripes. */
function header(l: Layout, doc: ReportDocument, logo: HTMLImageElement | null): void {
  const logoBox = 130;
  const textX = logo ? MARGIN + logoBox + 28 : MARGIN;
  const textWidth = WIDTH - MARGIN - textX;
  const nameFont = font(40, true);
  const infoFont = font(23);
  const nameLines = l.wrap(doc.company.legalName, nameFont, textWidth).slice(0, 2);
  const companyLine = [
    doc.company.ruc ? `RUC ${doc.company.ruc}` : null,
    doc.company.phone ? `Tel. ${doc.company.phone}` : null,
    doc.company.email,
  ]
    .filter((x): x is string => !!x)
    .join('  ·  ');
  const infoLines = [
    ...(companyLine ? l.wrap(companyLine, infoFont, textWidth) : []),
    ...(doc.company.address ? l.wrap(doc.company.address, infoFont, textWidth) : []),
  ];
  const textHeight = nameLines.length * 50 + infoLines.length * 34;
  const band = Math.max(200, textHeight + 64, logo ? logoBox + 64 : 0);

  l.rect(0, 0, WIDTH, band, COLORS.purple.rgb);
  l.rect(0, band, WIDTH, 10, COLORS.yellow.rgb);
  l.rect(0, band + 10, WIDTH, 5, COLORS.green.rgb);
  if (logo) {
    const top = (band - logoBox) / 2;
    l.rect(MARGIN, top, logoBox, logoBox, WHITE, 18);
    l.image(logo, MARGIN + 8, top + 8, logoBox - 16);
  }
  let y = (band - textHeight) / 2;
  for (const line of nameLines) {
    l.text(line, textX, y + 25, nameFont, WHITE);
    y += 50;
  }
  for (const line of infoLines) {
    l.text(line, textX, y + 17, infoFont, WHITE);
    y += 34;
  }
  l.y = band + 15;
}

/** Report title and subtitle below the band. */
function title(l: Layout, doc: ReportDocument): void {
  l.y += 40;
  const titleFont = font(42, true);
  for (const line of l.wrap(doc.title, titleFont, CONTENT)) {
    l.text(line, MARGIN, l.y + 26, titleFont, COLORS.purple.rgb);
    l.y += 52;
  }
  if (doc.subtitle) {
    l.text(doc.subtitle, MARGIN, l.y + 18, font(26), COLORS.gray.rgb);
    l.y += 40;
  }
  l.y += 16;
}

/** General data (label above, value below) in two columns. */
function generalData(l: Layout, doc: ReportDocument): void {
  if (doc.data.length === 0) return;
  l.line(MARGIN, l.y, WIDTH - MARGIN, l.y, GRID, 2);
  l.y += 24;
  const gap = 32;
  const colWidth = (CONTENT - gap) / 2;
  const valueFont = font(29, true);
  for (let i = 0; i < doc.data.length; i += 2) {
    let rowHeight = 0;
    doc.data.slice(i, i + 2).forEach((d, col) => {
      const x = MARGIN + col * (colWidth + gap);
      l.text(d.label.toUpperCase(), x, l.y + 13, font(20), COLORS.gray.rgb);
      const lines = l.wrap(d.value, valueFont, colWidth);
      lines.forEach((line, n) =>
        l.text(line, x, l.y + 30 + n * 38 + 19, valueFont, COLORS.dark.rgb),
      );
      rowHeight = Math.max(rowHeight, 30 + lines.length * 38);
    });
    l.y += rowHeight + 18;
  }
  l.y += 8;
}

/** Key figures as coloured cards, two per row (a last odd card takes the whole row). */
function highlights(l: Layout, doc: ReportDocument): void {
  const n = doc.highlights.length;
  if (n === 0) return;
  const perRow = Math.min(n, 2);
  const gap = 20;
  const height = 124;
  const cardWidth = (CONTENT - gap * (perRow - 1)) / perRow;
  doc.highlights.forEach((h, i) => {
    const x = MARGIN + (i % perRow) * (cardWidth + gap);
    const y = l.y + Math.floor(i / perRow) * (height + gap);
    const w = i === n - 1 && i % perRow === 0 ? CONTENT : cardWidth;
    const color = textOn(h.tone);
    l.rect(x, y, w, height, COLORS[h.tone].rgb, 16);
    const [label, labelFont] = l.fit(h.label.toUpperCase(), 21, 16, false, w - 48);
    l.text(label, x + 24, y + 36, labelFont, color);
    const [value, valueFont] = l.fit(h.value, 42, 26, true, w - 48);
    l.text(value, x + 24, y + 84, valueFont, color);
  });
  l.y += Math.ceil(n / perRow) * (height + gap) + 16;
}

/** Horizontal padding inside a table cell. */
const CELL_PAD = 12;

/** Column positions and the font sizes shared by the whole table. */
interface TableLayout {
  readonly cols: readonly { readonly x: number; readonly w: number }[];
  /** Font size of the body and totals cells (the same for every cell, so rows line up). */
  readonly size: number;
  /** Font size of the header titles. */
  readonly headSize: number;
}

/**
 * Column widths from their content: each column gets the room its longest value (and its
 * longest header word) needs, scaled to the content width. Then the largest common font size
 * at which every cell fits is chosen, so wide tables shrink evenly instead of cutting values.
 */
function tableLayout(
  l: Layout,
  s: TableSection,
  body: readonly (readonly string[])[],
): TableLayout {
  const base = 20;
  const natural = s.columns.map((c, i) => {
    const cells = body.map((row) => l.width(row[i] ?? '', font(base, true)));
    const words = titleWords(c.title).map((w) => l.width(w, font(base, true)));
    return Math.max(...cells, ...words, 24) + CELL_PAD * 2;
  });
  const total = natural.reduce((a, b) => a + b, 0);
  let x = MARGIN;
  const cols = natural.map((n) => {
    const col = { x, w: (n / total) * CONTENT };
    x += col.w;
    return col;
  });
  const fits = (size: number, rows: readonly (readonly string[])[]): boolean =>
    rows.every((row) =>
      row.every((v, i) => !v || l.width(v, font(size, true)) <= cols[i].w - CELL_PAD * 2),
    );
  let size = 24;
  while (size > 14 && !fits(size, body)) size--;
  // Header words never break, so the header size is the largest at which every word fits.
  const headerFits = (size: number): boolean =>
    s.columns.every((c, i) =>
      titleWords(c.title).every((w) => l.width(w, font(size, true)) <= cols[i].w - CELL_PAD * 2),
    );
  let headSize = Math.min(21, size);
  while (headSize > 13 && !headerFits(headSize)) headSize--;
  return { cols, size, headSize };
}

/** Words of a column title (the header wraps between them). */
function titleWords(title: string): string[] {
  return title.split(/\s+/).filter((w) => w.length > 0);
}

/** One table row: fill, then each value in its cell at the table font size (numbers right-aligned). */
function tableRow(
  l: Layout,
  section: TableSection,
  t: TableLayout,
  values: readonly string[],
  fill: RGB | null,
  bold: boolean,
  textColor: RGB,
): void {
  const height = Math.max(44, Math.round(t.size * 2.3));
  const pad = CELL_PAD;
  if (fill) l.rect(MARGIN, l.y, CONTENT, height, fill);
  t.cols.forEach((col, i) => {
    const raw = values[i] ?? '';
    if (!raw) return;
    const [text, f] = l.fit(raw, t.size, Math.min(t.size, 13), bold, col.w - pad * 2);
    const right = section.columns[i].type !== 'text';
    l.text(
      text,
      right ? col.x + col.w - pad : col.x + pad,
      l.y + height / 2,
      f,
      textColor,
      right ? 'right' : 'left',
    );
  });
  l.line(MARGIN, l.y + height, WIDTH - MARGIN, l.y + height, GRID, 1.5);
  l.y += height;
}

/** Section title, its table (header, rows, totals) and the lines explaining the calculation. */
function section(l: Layout, s: TableSection): void {
  const tone = COLORS[s.tone].rgb;
  l.rect(MARGIN, l.y, 8, 40, tone, 3);
  const titleFont = font(30, true);
  const titleLines = l.wrap(s.title, titleFont, CONTENT - 24);
  titleLines.forEach((line, i) =>
    l.text(line, MARGIN + 22, l.y + 20 + i * 40, titleFont, COLORS.dark.rgb),
  );
  l.y += titleLines.length * 40 + 16;

  const tableTop = l.y;
  const rows = s.rows.map((row) => row.map((v, i) => formatValue(v, s.columns[i]?.type ?? 'text')));
  const totals = s.totals?.map((v, i) => formatValue(v, s.columns[i]?.type ?? 'text'));
  const t = tableLayout(l, s, totals ? [...rows, totals] : rows);
  const cols = t.cols;
  // Header: titles wrap word by word (up to three lines) at a size where every word fits.
  const headFont = font(t.headSize, true);
  const lineHeight = Math.round(t.headSize * 1.25);
  const headLines = s.columns.map((c, i) =>
    l.wrap(c.title, headFont, cols[i].w - CELL_PAD * 2).slice(0, 3),
  );
  const headHeight = Math.max(...headLines.map((x) => x.length)) * lineHeight + 28;
  l.rect(MARGIN, l.y, CONTENT, headHeight, tone);
  headLines.forEach((lines, i) => {
    const right = s.columns[i].type !== 'text';
    const x = right ? cols[i].x + cols[i].w - CELL_PAD : cols[i].x + CELL_PAD;
    const top = l.y + (headHeight - lines.length * lineHeight) / 2;
    lines.forEach((line, n) =>
      l.text(
        line,
        x,
        top + n * lineHeight + lineHeight / 2,
        headFont,
        textOn(s.tone),
        right ? 'right' : 'left',
      ),
    );
  });
  l.y += headHeight;

  if (s.rows.length === 0) {
    l.text(
      'Sin registros para este filtro.',
      WIDTH / 2,
      l.y + 28,
      font(23),
      COLORS.gray.rgb,
      'center',
    );
    l.y += 56;
  }
  rows.forEach((values, r) => {
    tableRow(l, s, t, values, r % 2 === 1 ? COLORS.light.rgb : null, false, COLORS.dark.rgb);
  });
  if (totals) tableRow(l, s, t, totals, TOTALS_FILL, true, COLORS.dark.rgb);
  // Outer border and column separators.
  const top = tableTop;
  const bottom = l.y;
  for (const col of cols.slice(1)) l.line(col.x, top + headHeight, col.x, bottom, GRID, 1.5);
  l.ops.push((ctx) => {
    ctx.strokeStyle = rgb(GRID);
    ctx.lineWidth = 2;
    ctx.strokeRect(MARGIN, top, CONTENT, bottom - top);
  });

  if (s.explanation?.length) {
    l.y += 12;
    const f = font(25, true);
    for (const text of s.explanation) {
      const lines = l.wrap(text, f, CONTENT - 48);
      const height = lines.length * 36 + 28;
      l.rect(MARGIN, l.y, CONTENT, height, COLORS.light.rgb, 10);
      l.rect(MARGIN, l.y, 6, height, tone, 3);
      lines.forEach((line, n) =>
        l.text(line, MARGIN + 26, l.y + 14 + n * 36 + 18, f, COLORS.dark.rgb),
      );
      l.y += height + 10;
    }
  }
  l.y += 34;
}

/** Yellow rule and the generation note. */
function footer(l: Layout, doc: ReportDocument): void {
  l.line(MARGIN, l.y, WIDTH - MARGIN, l.y, COLORS.yellow.rgb, 3);
  const note = doc.footerNote ?? `Generado el ${new Date().toLocaleString('es-PE')}`;
  const f = font(20);
  for (const line of l.wrap(note, f, CONTENT)) {
    l.y += 32;
    l.text(line, MARGIN, l.y, f, COLORS.gray.rgb);
  }
  l.y += 40;
}

function context(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new AppError('Tu navegador no permite generar imágenes.');
  return ctx;
}

/**
 * Renders a ReportDocument as a JPG image about 1080 px wide (legible on a phone): brand header
 * with logo, general data, highlights, every table with its explanation lines and the footer.
 * Drawn on an HTML canvas, with no extra dependencies.
 */
export async function renderJpg(doc: ReportDocument): Promise<void> {
  const logo = await loadImage(doc.company.logo);
  const layout = new Layout(context(document.createElement('canvas')));
  header(layout, doc, logo);
  title(layout, doc);
  generalData(layout, doc);
  highlights(layout, doc);
  for (const s of doc.sections) section(layout, s);
  footer(layout, doc);

  const height = Math.ceil(layout.y);
  if (height > MAX_HEIGHT) {
    throw new AppError('El reporte es demasiado largo para una imagen; descárgalo en PDF.');
  }
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = height;
  const ctx = context(canvas);
  // JPG has no transparency: white background first.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, WIDTH, height);
  for (const op of layout.ops) op(ctx);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
  );
  if (!blob) throw new AppError('No se pudo generar la imagen.');
  downloadBlob(blob, `${doc.fileName}.jpg`);
}
