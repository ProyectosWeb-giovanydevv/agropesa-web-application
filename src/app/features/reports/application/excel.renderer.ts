import { COLORS, ReportDocument, ColumnType, Tone, downloadBlob } from './report-document';

const FORMATS: Record<ColumnType, string | undefined> = {
  text: undefined,
  integer: '#,##0',
  kg: '#,##0.00" kg"',
  soles: '"S/" #,##0.00',
  percentage: '0.00" %"',
};

function argb(hex: string): string {
  return `FF${hex}`;
}

function textColorFor(tone: Tone): string {
  return tone === 'yellow' ? argb(COLORS.dark.hex) : 'FFFFFFFF';
}

/** Renders a ReportDocument as Excel (.xlsx) with logo, colours and totals. */
export async function renderExcel(doc: ReportDocument): Promise<void> {
  const ExcelJS = (await import('exceljs')).default;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = doc.company.legalName;
  workbook.created = new Date();
  const sheet = workbook.addWorksheet('Reporte', {
    views: [{ showGridLines: false }],
    pageSetup: {
      orientation: doc.orientation === 'horizontal' ? 'landscape' : 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      paperSize: 9,
    },
  });

  const nCols = Math.max(4, ...doc.sections.map((s) => s.columns.length));
  const widths = Array.from({ length: nCols }, (_, i) =>
    Math.max(
      12,
      ...doc.sections.map((s) => s.columns[i]?.width ?? (s.columns[i]?.type === 'text' ? 26 : 15)),
    ),
  );
  sheet.columns = widths.map((w) => ({ width: w }));

  const fill = (hex: string) => ({
    type: 'pattern' as const,
    pattern: 'solid' as const,
    fgColor: { argb: argb(hex) },
  });

  // ---- Brand header (rows 1-4) ----
  for (let r = 1; r <= 4; r++) {
    for (let c = 1; c <= nCols; c++) sheet.getCell(r, c).fill = fill(COLORS.purple.hex);
    sheet.getRow(r).height = 20;
  }
  for (let c = 1; c <= nCols; c++) sheet.getCell(5, c).fill = fill(COLORS.yellow.hex);
  sheet.getRow(5).height = 5;

  const textCol = doc.company.logo ? 2 : 1;
  if (doc.company.logo) {
    try {
      const id = workbook.addImage({ base64: doc.company.logo, extension: 'png' });
      sheet.addImage(id, { tl: { col: 0.15, row: 0.25 }, ext: { width: 70, height: 70 } });
    } catch {
      /* invalid logo: skipped */
    }
  }
  const endText = Math.max(textCol, nCols - 2);
  sheet.mergeCells(1, textCol, 2, endText);
  const name = sheet.getCell(1, textCol);
  name.value = doc.company.legalName;
  name.font = { name: 'Calibri', size: 18, bold: true, color: { argb: 'FFFFFFFF' } };
  name.alignment = { vertical: 'middle' };

  sheet.mergeCells(3, textCol, 4, endText);
  const line = sheet.getCell(3, textCol);
  line.value = [
    doc.company.ruc ? `RUC ${doc.company.ruc}` : null,
    doc.company.phone ? `Tel. ${doc.company.phone}` : null,
    doc.company.address,
    doc.company.email,
  ]
    .filter((x): x is string => !!x)
    .join('  ·  ');
  line.font = { size: 10, color: { argb: 'FFE7DCEF' } };
  line.alignment = { vertical: 'top' };

  if (endText < nCols) {
    sheet.mergeCells(1, endText + 1, 2, nCols);
    const title = sheet.getCell(1, endText + 1);
    title.value = doc.title;
    title.font = { size: 14, bold: true, color: { argb: argb(COLORS.yellow.hex) } };
    title.alignment = { horizontal: 'right', vertical: 'middle', wrapText: true };
    sheet.mergeCells(3, endText + 1, 4, nCols);
    const sub = sheet.getCell(3, endText + 1);
    sub.value = doc.subtitle;
    sub.font = { size: 10, color: { argb: 'FFFFFFFF' } };
    sub.alignment = { horizontal: 'right', vertical: 'top', wrapText: true };
  }

  let row = 7;

  // ---- General data ----
  for (const d of doc.data) {
    sheet.getCell(row, 1).value = d.label;
    sheet.getCell(row, 1).font = { bold: true, color: { argb: argb(COLORS.gray.hex) } };
    sheet.mergeCells(row, 2, row, nCols);
    sheet.getCell(row, 2).value = d.value;
    sheet.getCell(row, 2).font = { bold: true, color: { argb: argb(COLORS.dark.hex) } };
    row++;
  }
  if (doc.data.length) row++;

  // ---- Highlights ----
  if (doc.highlights.length) {
    doc.highlights.forEach((d, i) => {
      const c = i + 1;
      if (c > nCols) return;
      const et = sheet.getCell(row, c);
      et.value = d.label;
      et.fill = fill(COLORS[d.tone].hex);
      et.font = { size: 9, color: { argb: textColorFor(d.tone) } };
      const v = sheet.getCell(row + 1, c);
      v.value = d.value;
      v.fill = fill(COLORS[d.tone].hex);
      v.font = { size: 13, bold: true, color: { argb: textColorFor(d.tone) } };
      for (const cell of [et, v]) {
        cell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
        cell.border = {
          left: { style: 'thin', color: { argb: 'FFFFFFFF' } },
          right: { style: 'thin', color: { argb: 'FFFFFFFF' } },
        };
      }
    });
    sheet.getRow(row + 1).height = 24;
    row += 3;
  }

  // ---- Sections ----
  const border = { style: 'thin' as const, color: { argb: 'FFE9E5EE' } };
  for (const s of doc.sections) {
    sheet.mergeCells(row, 1, row, s.columns.length);
    const t = sheet.getCell(row, 1);
    t.value = s.title;
    t.font = { size: 12, bold: true, color: { argb: argb(COLORS.dark.hex) } };
    t.border = { left: { style: 'thick', color: { argb: argb(COLORS[s.tone].hex) } } };
    row++;

    s.columns.forEach((col, i) => {
      const c = sheet.getCell(row, i + 1);
      c.value = col.title;
      c.fill = fill(COLORS[s.tone].hex);
      c.font = { bold: true, color: { argb: textColorFor(s.tone) } };
      c.alignment = { horizontal: col.type === 'text' ? 'left' : 'right', vertical: 'middle' };
      c.border = { top: border, bottom: border, left: border, right: border };
    });
    sheet.getRow(row).height = 20;
    row++;

    if (s.rows.length === 0) {
      sheet.mergeCells(row, 1, row, s.columns.length);
      sheet.getCell(row, 1).value = 'Sin registros para este filtro.';
      sheet.getCell(row, 1).font = { italic: true, color: { argb: argb(COLORS.gray.hex) } };
      row++;
    }
    s.rows.forEach((values, idx) => {
      values.forEach((v, i) => {
        const col = s.columns[i];
        const c = sheet.getCell(row, i + 1);
        c.value = v;
        const fmt = col ? FORMATS[col.type] : undefined;
        if (fmt && typeof v === 'number') c.numFmt = fmt;
        c.border = { top: border, bottom: border, left: border, right: border };
        if (idx % 2 === 1) c.fill = fill(COLORS.light.hex);
        if (col && col.type !== 'text') c.alignment = { horizontal: 'right' };
      });
      row++;
    });

    if (s.totals) {
      s.totals.forEach((v, i) => {
        const col = s.columns[i];
        const c = sheet.getCell(row, i + 1);
        c.value = v;
        const fmt = col ? FORMATS[col.type] : undefined;
        if (fmt && typeof v === 'number') c.numFmt = fmt;
        c.fill = fill('FFF6D6');
        c.font = { bold: true, color: { argb: argb(COLORS.dark.hex) } };
        c.border = {
          top: { style: 'medium', color: { argb: argb(COLORS.yellow.hex) } },
          bottom: border,
        };
        if (col && col.type !== 'text') c.alignment = { horizontal: 'right' };
      });
      row++;
    }
    for (const line of s.explanation ?? []) {
      sheet.mergeCells(row, 1, row, s.columns.length);
      const c = sheet.getCell(row, 1);
      c.value = line;
      c.font = { bold: true, color: { argb: argb(COLORS.dark.hex) } };
      c.fill = fill(COLORS.light.hex);
      c.alignment = { wrapText: true, vertical: 'middle' };
      sheet.getRow(row).height = 20;
      row++;
    }
    row += 2;
  }

  const footer = sheet.getCell(row, 1);
  footer.value = doc.footerNote ?? `Generado el ${new Date().toLocaleString('es-PE')}`;
  footer.font = { italic: true, size: 9, color: { argb: argb(COLORS.gray.hex) } };

  const buffer = await workbook.xlsx.writeBuffer();
  downloadBlob(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    `${doc.fileName}.xlsx`,
  );
}
