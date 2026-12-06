import { COLORES, DocumentoReporte, descargarBlob, textoSobre } from './documento';
import { formatearValor } from './formato';

type RGB = [number, number, number];

/** Dibuja un DocumentoReporte como PDF con cabecera de marca, logo y tablas a color. */
export async function renderizarPdf(doc: DocumentoReporte): Promise<void> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const pdf = new jsPDF({
    orientation: doc.orientacion === 'horizontal' ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });
  const ancho = pdf.internal.pageSize.getWidth();
  const alto = pdf.internal.pageSize.getHeight();
  const margen = 14;
  const generado = new Date().toLocaleString('es-PE');

  // ---- Cabecera ----
  pdf.setFillColor(...COLORES.morado.rgb);
  pdf.rect(0, 0, ancho, 34, 'F');
  pdf.setFillColor(...COLORES.amarillo.rgb);
  pdf.rect(0, 34, ancho, 2.5, 'F');
  pdf.setFillColor(...COLORES.verde.rgb);
  pdf.rect(0, 36.5, ancho, 1.2, 'F');

  let xTexto = margen;
  if (doc.empresa.logo) {
    try {
      pdf.setFillColor(255, 255, 255);
      pdf.roundedRect(margen, 6, 22, 22, 3, 3, 'F');
      pdf.addImage(doc.empresa.logo, 'PNG', margen + 1.5, 7.5, 19, 19, undefined, 'FAST');
      xTexto = margen + 27;
    } catch {
      /* logo inválido: se omite */
    }
  }
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(15);
  pdf.text(doc.empresa.razonSocial, xTexto, 14);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  const lineaEmpresa = [
    doc.empresa.ruc ? `RUC ${doc.empresa.ruc}` : null,
    doc.empresa.telefono ? `Tel. ${doc.empresa.telefono}` : null,
    doc.empresa.email,
  ]
    .filter((x): x is string => !!x)
    .join('   ·   ');
  if (lineaEmpresa) pdf.text(lineaEmpresa, xTexto, 20);
  if (doc.empresa.direccion) pdf.text(doc.empresa.direccion, xTexto, 25);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13);
  pdf.setTextColor(...COLORES.amarillo.rgb);
  pdf.text(doc.titulo, ancho - margen, 14, { align: 'right' });
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(255, 255, 255);
  pdf.text(doc.subtitulo, ancho - margen, 20, { align: 'right' });

  let y = 46;

  // ---- Datos generales ----
  if (doc.datos.length > 0) {
    const columnasDatos = doc.orientacion === 'horizontal' ? 3 : 2;
    const anchoCol = (ancho - margen * 2) / columnasDatos;
    pdf.setFontSize(9);
    doc.datos.forEach((d, i) => {
      const col = i % columnasDatos;
      const fila = Math.floor(i / columnasDatos);
      const x = margen + col * anchoCol;
      const yy = y + fila * 10;
      pdf.setTextColor(...COLORES.gris.rgb);
      pdf.setFont('helvetica', 'normal');
      pdf.text(d.etiqueta.toUpperCase(), x, yy);
      pdf.setTextColor(...COLORES.oscuro.rgb);
      pdf.setFont('helvetica', 'bold');
      pdf.text(d.valor, x, yy + 4.5);
    });
    y += Math.ceil(doc.datos.length / columnasDatos) * 10 + 2;
  }

  // ---- Destacados (tarjetas de totales) ----
  if (doc.destacados.length > 0) {
    const n = doc.destacados.length;
    const gap = 4;
    const anchoTarjeta = (ancho - margen * 2 - gap * (n - 1)) / n;
    doc.destacados.forEach((d, i) => {
      const x = margen + i * (anchoTarjeta + gap);
      const color = COLORES[d.tono].rgb;
      pdf.setFillColor(...color);
      pdf.roundedRect(x, y, anchoTarjeta, 18, 2.5, 2.5, 'F');
      pdf.setTextColor(...textoSobre(d.tono));
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.text(d.etiqueta.toUpperCase(), x + 4, y + 6);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(12.5);
      pdf.text(d.valor, x + 4, y + 13.5);
    });
    y += 24;
  }

  // ---- Secciones ----
  for (const seccion of doc.secciones) {
    if (y > alto - 40) {
      pdf.addPage();
      y = 18;
    }
    const color: RGB = COLORES[seccion.tono].rgb;
    pdf.setFillColor(...color);
    pdf.rect(margen, y, 3, 6, 'F');
    pdf.setTextColor(...COLORES.oscuro.rgb);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11);
    pdf.text(seccion.titulo, margen + 5, y + 4.6);
    y += 8;

    const derecha = seccion.columnas.map((c) => c.tipo !== 'texto');
    autoTable(pdf, {
      startY: y,
      margin: { left: margen, right: margen, bottom: 18 },
      theme: 'grid',
      head: [seccion.columnas.map((c) => c.titulo)],
      body: seccion.filas.length
        ? seccion.filas.map((fila) =>
            fila.map((v, i) => formatearValor(v, seccion.columnas[i]?.tipo ?? 'texto')),
          )
        : [
            [
              {
                content: 'Sin registros para este filtro.',
                colSpan: seccion.columnas.length,
                styles: { halign: 'center', textColor: COLORES.gris.rgb },
              },
            ],
          ],
      foot: seccion.totales
        ? [seccion.totales.map((v, i) => formatearValor(v, seccion.columnas[i]?.tipo ?? 'texto'))]
        : undefined,
      showFoot: 'lastPage',
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        cellPadding: 2,
        lineColor: [233, 229, 238],
        lineWidth: 0.2,
        textColor: COLORES.oscuro.rgb,
      },
      headStyles: { fillColor: color, textColor: textoSobre(seccion.tono), fontStyle: 'bold' },
      footStyles: { fillColor: [255, 246, 214], textColor: COLORES.oscuro.rgb, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: COLORES.claro.rgb },
      didParseCell: (data) => {
        if (derecha[data.column.index]) data.cell.styles.halign = 'right';
      },
      didDrawPage: (data) => {
        if (data.cursor) y = data.cursor.y;
      },
    });
    if (seccion.explicacion?.length) {
      y += 2;
      for (const linea of seccion.explicacion) {
        const partes = pdf.splitTextToSize(linea, ancho - margen * 2 - 6) as string[];
        if (y + partes.length * 5 > alto - 20) {
          pdf.addPage();
          y = 18;
        }
        pdf.setFillColor(...COLORES.claro.rgb);
        pdf.rect(margen, y, ancho - margen * 2, partes.length * 4.6 + 2.4, 'F');
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(9);
        pdf.setTextColor(...COLORES.oscuro.rgb);
        pdf.text(partes, margen + 3, y + 4.4);
        y += partes.length * 4.6 + 3.4;
      }
    }
    y += 8;
  }

  // ---- Pie en todas las páginas ----
  const paginas = pdf.getNumberOfPages();
  for (let p = 1; p <= paginas; p++) {
    pdf.setPage(p);
    pdf.setDrawColor(...COLORES.amarillo.rgb);
    pdf.setLineWidth(0.6);
    pdf.line(margen, alto - 12, ancho - margen, alto - 12);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(...COLORES.gris.rgb);
    pdf.text(doc.notaPie ?? `Generado el ${generado}`, margen, alto - 7);
    pdf.text(`Página ${p} de ${paginas}`, ancho - margen, alto - 7, { align: 'right' });
  }

  descargarBlob(pdf.output('blob'), `${doc.nombreArchivo}.pdf`);
}
