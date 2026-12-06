import { COLORS, ReportDocument, downloadBlob, textOn } from './report-document';
import { formatValue } from './format';

type RGB = [number, number, number];

/**
 * The standard PDF fonts only cover WinAnsi: characters outside it (such as the minus sign
 * «−» used in the formulas) are drawn as garbage, so they are replaced by their ASCII form.
 */
export function pdfSafe(text: string): string {
  return text.replace(/−/g, '-');
}

/** Renders a ReportDocument as PDF with a brand header, logo and coloured tables. */
export async function renderPdf(doc: ReportDocument): Promise<void> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const pdf = new jsPDF({
    orientation: doc.orientation === 'horizontal' ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });
  const width = pdf.internal.pageSize.getWidth();
  const height = pdf.internal.pageSize.getHeight();
  const margin = 14;
  const generated = new Date().toLocaleString('es-PE');

  // ---- Header ----
  pdf.setFillColor(...COLORS.purple.rgb);
  pdf.rect(0, 0, width, 34, 'F');
  pdf.setFillColor(...COLORS.yellow.rgb);
  pdf.rect(0, 34, width, 2.5, 'F');
  pdf.setFillColor(...COLORS.green.rgb);
  pdf.rect(0, 36.5, width, 1.2, 'F');

  let textX = margin;
  if (doc.company.logo) {
    try {
      pdf.setFillColor(255, 255, 255);
      pdf.roundedRect(margin, 6, 22, 22, 3, 3, 'F');
      pdf.addImage(doc.company.logo, 'PNG', margin + 1.5, 7.5, 19, 19, undefined, 'FAST');
      textX = margin + 27;
    } catch {
      /* invalid logo: skipped */
    }
  }
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(15);
  pdf.text(doc.company.legalName, textX, 14);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  const companyLine = [
    doc.company.ruc ? `RUC ${doc.company.ruc}` : null,
    doc.company.phone ? `Tel. ${doc.company.phone}` : null,
    doc.company.email,
  ]
    .filter((x): x is string => !!x)
    .join('   ·   ');
  if (companyLine) pdf.text(companyLine, textX, 20);
  if (doc.company.address) pdf.text(doc.company.address, textX, 25);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13);
  pdf.setTextColor(...COLORS.yellow.rgb);
  pdf.text(doc.title, width - margin, 14, { align: 'right' });
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(255, 255, 255);
  pdf.text(doc.subtitle, width - margin, 20, { align: 'right' });

  let y = 46;

  // ---- General data ----
  if (doc.data.length > 0) {
    const dataColumns = doc.orientation === 'horizontal' ? 3 : 2;
    const colWidth = (width - margin * 2) / dataColumns;
    pdf.setFontSize(9);
    doc.data.forEach((d, i) => {
      const col = i % dataColumns;
      const row = Math.floor(i / dataColumns);
      const x = margin + col * colWidth;
      const yy = y + row * 10;
      pdf.setTextColor(...COLORS.gray.rgb);
      pdf.setFont('helvetica', 'normal');
      pdf.text(d.label.toUpperCase(), x, yy);
      pdf.setTextColor(...COLORS.dark.rgb);
      pdf.setFont('helvetica', 'bold');
      pdf.text(d.value, x, yy + 4.5);
    });
    y += Math.ceil(doc.data.length / dataColumns) * 10 + 2;
  }

  // ---- Highlights (total cards) ----
  if (doc.highlights.length > 0) {
    const n = doc.highlights.length;
    const gap = 4;
    const cardWidth = (width - margin * 2 - gap * (n - 1)) / n;
    doc.highlights.forEach((d, i) => {
      const x = margin + i * (cardWidth + gap);
      const color = COLORS[d.tone].rgb;
      pdf.setFillColor(...color);
      pdf.roundedRect(x, y, cardWidth, 18, 2.5, 2.5, 'F');
      pdf.setTextColor(...textOn(d.tone));
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.text(d.label.toUpperCase(), x + 4, y + 6);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(12.5);
      pdf.text(d.value, x + 4, y + 13.5);
    });
    y += 24;
  }

  // ---- Sections ----
  for (const section of doc.sections) {
    if (y > height - 40) {
      pdf.addPage();
      y = 18;
    }
    const color: RGB = COLORS[section.tone].rgb;
    pdf.setFillColor(...color);
    pdf.rect(margin, y, 3, 6, 'F');
    pdf.setTextColor(...COLORS.dark.rgb);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11);
    pdf.text(section.title, margin + 5, y + 4.6);
    y += 8;

    const right = section.columns.map((c) => c.type !== 'text');
    autoTable(pdf, {
      startY: y,
      margin: { left: margin, right: margin, bottom: 18 },
      theme: 'grid',
      head: [section.columns.map((c) => c.title)],
      body: section.rows.length
        ? section.rows.map((row) =>
            row.map((v, i) => formatValue(v, section.columns[i]?.type ?? 'text')),
          )
        : [
            [
              {
                content: 'Sin registros para este filtro.',
                colSpan: section.columns.length,
                styles: { halign: 'center', textColor: COLORS.gray.rgb },
              },
            ],
          ],
      foot: section.totals
        ? [section.totals.map((v, i) => formatValue(v, section.columns[i]?.type ?? 'text'))]
        : undefined,
      showFoot: 'lastPage',
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        cellPadding: 2,
        lineColor: [233, 229, 238],
        lineWidth: 0.2,
        textColor: COLORS.dark.rgb,
      },
      headStyles: { fillColor: color, textColor: textOn(section.tone), fontStyle: 'bold' },
      footStyles: { fillColor: [255, 246, 214], textColor: COLORS.dark.rgb, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: COLORS.light.rgb },
      didParseCell: (data) => {
        if (right[data.column.index]) data.cell.styles.halign = 'right';
      },
      didDrawPage: (data) => {
        if (data.cursor) y = data.cursor.y;
      },
    });
    if (section.explanation?.length) {
      y += 2;
      for (const line of section.explanation) {
        const partes = pdf.splitTextToSize(pdfSafe(line), width - margin * 2 - 6) as string[];
        if (y + partes.length * 5 > height - 20) {
          pdf.addPage();
          y = 18;
        }
        pdf.setFillColor(...COLORS.light.rgb);
        pdf.rect(margin, y, width - margin * 2, partes.length * 4.6 + 2.4, 'F');
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(9);
        pdf.setTextColor(...COLORS.dark.rgb);
        pdf.text(partes, margin + 3, y + 4.4);
        y += partes.length * 4.6 + 3.4;
      }
    }
    y += 8;
  }

  // ---- Footer on every page ----
  const pages = pdf.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    pdf.setPage(p);
    pdf.setDrawColor(...COLORS.yellow.rgb);
    pdf.setLineWidth(0.6);
    pdf.line(margin, height - 12, width - margin, height - 12);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(...COLORS.gray.rgb);
    pdf.text(doc.footerNote ?? `Generado el ${generated}`, margin, height - 7);
    pdf.text(`Página ${p} de ${pages}`, width - margin, height - 7, { align: 'right' });
  }

  downloadBlob(pdf.output('blob'), `${doc.fileName}.pdf`);
}
