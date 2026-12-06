import { COLORES, DocumentoReporte, TipoColumna, Tono, descargarBlob } from './documento';

const FORMATOS: Record<TipoColumna, string | undefined> = {
  texto: undefined,
  entero: '#,##0',
  kg: '#,##0.00" kg"',
  soles: '"S/" #,##0.00',
  porcentaje: '0.00" %"',
};

function argb(hex: string): string {
  return `FF${hex}`;
}

function colorTexto(tono: Tono): string {
  return tono === 'amarillo' ? argb(COLORES.oscuro.hex) : 'FFFFFFFF';
}

/** Dibuja un DocumentoReporte como Excel (.xlsx) con logo, colores y totales. */
export async function renderizarExcel(doc: DocumentoReporte): Promise<void> {
  const ExcelJS = (await import('exceljs')).default;
  const libro = new ExcelJS.Workbook();
  libro.creator = doc.empresa.razonSocial;
  libro.created = new Date();
  const hoja = libro.addWorksheet('Reporte', {
    views: [{ showGridLines: false }],
    pageSetup: {
      orientation: doc.orientacion === 'horizontal' ? 'landscape' : 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      paperSize: 9,
    },
  });

  const nCols = Math.max(4, ...doc.secciones.map((s) => s.columnas.length));
  const anchos = Array.from({ length: nCols }, (_, i) =>
    Math.max(
      12,
      ...doc.secciones.map(
        (s) => s.columnas[i]?.ancho ?? (s.columnas[i]?.tipo === 'texto' ? 26 : 15),
      ),
    ),
  );
  hoja.columns = anchos.map((w) => ({ width: w }));

  const relleno = (hex: string) => ({
    type: 'pattern' as const,
    pattern: 'solid' as const,
    fgColor: { argb: argb(hex) },
  });

  // ---- Cabecera de marca (filas 1-4) ----
  for (let r = 1; r <= 4; r++) {
    for (let c = 1; c <= nCols; c++) hoja.getCell(r, c).fill = relleno(COLORES.morado.hex);
    hoja.getRow(r).height = 20;
  }
  for (let c = 1; c <= nCols; c++) hoja.getCell(5, c).fill = relleno(COLORES.amarillo.hex);
  hoja.getRow(5).height = 5;

  const colTexto = doc.empresa.logo ? 2 : 1;
  if (doc.empresa.logo) {
    try {
      const id = libro.addImage({ base64: doc.empresa.logo, extension: 'png' });
      hoja.addImage(id, { tl: { col: 0.15, row: 0.25 }, ext: { width: 70, height: 70 } });
    } catch {
      /* logo inválido: se omite */
    }
  }
  const finTexto = Math.max(colTexto, nCols - 2);
  hoja.mergeCells(1, colTexto, 2, finTexto);
  const nombre = hoja.getCell(1, colTexto);
  nombre.value = doc.empresa.razonSocial;
  nombre.font = { name: 'Calibri', size: 18, bold: true, color: { argb: 'FFFFFFFF' } };
  nombre.alignment = { vertical: 'middle' };

  hoja.mergeCells(3, colTexto, 4, finTexto);
  const linea = hoja.getCell(3, colTexto);
  linea.value = [
    doc.empresa.ruc ? `RUC ${doc.empresa.ruc}` : null,
    doc.empresa.telefono ? `Tel. ${doc.empresa.telefono}` : null,
    doc.empresa.direccion,
    doc.empresa.email,
  ]
    .filter((x): x is string => !!x)
    .join('  ·  ');
  linea.font = { size: 10, color: { argb: 'FFE7DCEF' } };
  linea.alignment = { vertical: 'top' };

  if (finTexto < nCols) {
    hoja.mergeCells(1, finTexto + 1, 2, nCols);
    const titulo = hoja.getCell(1, finTexto + 1);
    titulo.value = doc.titulo;
    titulo.font = { size: 14, bold: true, color: { argb: argb(COLORES.amarillo.hex) } };
    titulo.alignment = { horizontal: 'right', vertical: 'middle', wrapText: true };
    hoja.mergeCells(3, finTexto + 1, 4, nCols);
    const sub = hoja.getCell(3, finTexto + 1);
    sub.value = doc.subtitulo;
    sub.font = { size: 10, color: { argb: 'FFFFFFFF' } };
    sub.alignment = { horizontal: 'right', vertical: 'top', wrapText: true };
  }

  let fila = 7;

  // ---- Datos generales ----
  for (const d of doc.datos) {
    hoja.getCell(fila, 1).value = d.etiqueta;
    hoja.getCell(fila, 1).font = { bold: true, color: { argb: argb(COLORES.gris.hex) } };
    hoja.mergeCells(fila, 2, fila, nCols);
    hoja.getCell(fila, 2).value = d.valor;
    hoja.getCell(fila, 2).font = { bold: true, color: { argb: argb(COLORES.oscuro.hex) } };
    fila++;
  }
  if (doc.datos.length) fila++;

  // ---- Destacados ----
  if (doc.destacados.length) {
    doc.destacados.forEach((d, i) => {
      const c = i + 1;
      if (c > nCols) return;
      const et = hoja.getCell(fila, c);
      et.value = d.etiqueta;
      et.fill = relleno(COLORES[d.tono].hex);
      et.font = { size: 9, color: { argb: colorTexto(d.tono) } };
      const v = hoja.getCell(fila + 1, c);
      v.value = d.valor;
      v.fill = relleno(COLORES[d.tono].hex);
      v.font = { size: 13, bold: true, color: { argb: colorTexto(d.tono) } };
      for (const cel of [et, v]) {
        cel.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
        cel.border = {
          left: { style: 'thin', color: { argb: 'FFFFFFFF' } },
          right: { style: 'thin', color: { argb: 'FFFFFFFF' } },
        };
      }
    });
    hoja.getRow(fila + 1).height = 24;
    fila += 3;
  }

  // ---- Secciones ----
  const borde = { style: 'thin' as const, color: { argb: 'FFE9E5EE' } };
  for (const s of doc.secciones) {
    hoja.mergeCells(fila, 1, fila, s.columnas.length);
    const t = hoja.getCell(fila, 1);
    t.value = s.titulo;
    t.font = { size: 12, bold: true, color: { argb: argb(COLORES.oscuro.hex) } };
    t.border = { left: { style: 'thick', color: { argb: argb(COLORES[s.tono].hex) } } };
    fila++;

    s.columnas.forEach((col, i) => {
      const c = hoja.getCell(fila, i + 1);
      c.value = col.titulo;
      c.fill = relleno(COLORES[s.tono].hex);
      c.font = { bold: true, color: { argb: colorTexto(s.tono) } };
      c.alignment = { horizontal: col.tipo === 'texto' ? 'left' : 'right', vertical: 'middle' };
      c.border = { top: borde, bottom: borde, left: borde, right: borde };
    });
    hoja.getRow(fila).height = 20;
    fila++;

    if (s.filas.length === 0) {
      hoja.mergeCells(fila, 1, fila, s.columnas.length);
      hoja.getCell(fila, 1).value = 'Sin registros para este filtro.';
      hoja.getCell(fila, 1).font = { italic: true, color: { argb: argb(COLORES.gris.hex) } };
      fila++;
    }
    s.filas.forEach((valores, idx) => {
      valores.forEach((v, i) => {
        const col = s.columnas[i];
        const c = hoja.getCell(fila, i + 1);
        c.value = v;
        const fmt = col ? FORMATOS[col.tipo] : undefined;
        if (fmt && typeof v === 'number') c.numFmt = fmt;
        c.border = { top: borde, bottom: borde, left: borde, right: borde };
        if (idx % 2 === 1) c.fill = relleno(COLORES.claro.hex);
        if (col && col.tipo !== 'texto') c.alignment = { horizontal: 'right' };
      });
      fila++;
    });

    if (s.totales) {
      s.totales.forEach((v, i) => {
        const col = s.columnas[i];
        const c = hoja.getCell(fila, i + 1);
        c.value = v;
        const fmt = col ? FORMATOS[col.tipo] : undefined;
        if (fmt && typeof v === 'number') c.numFmt = fmt;
        c.fill = relleno('FFF6D6');
        c.font = { bold: true, color: { argb: argb(COLORES.oscuro.hex) } };
        c.border = {
          top: { style: 'medium', color: { argb: argb(COLORES.amarillo.hex) } },
          bottom: borde,
        };
        if (col && col.tipo !== 'texto') c.alignment = { horizontal: 'right' };
      });
      fila++;
    }
    for (const linea of s.explicacion ?? []) {
      hoja.mergeCells(fila, 1, fila, s.columnas.length);
      const c = hoja.getCell(fila, 1);
      c.value = linea;
      c.font = { bold: true, color: { argb: argb(COLORES.oscuro.hex) } };
      c.fill = relleno(COLORES.claro.hex);
      c.alignment = { wrapText: true, vertical: 'middle' };
      hoja.getRow(fila).height = 20;
      fila++;
    }
    fila += 2;
  }

  const pie = hoja.getCell(fila, 1);
  pie.value = doc.notaPie ?? `Generado el ${new Date().toLocaleString('es-PE')}`;
  pie.font = { italic: true, size: 9, color: { argb: argb(COLORES.gris.hex) } };

  const buffer = await libro.xlsx.writeBuffer();
  descargarBlob(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    `${doc.nombreArchivo}.xlsx`,
  );
}
