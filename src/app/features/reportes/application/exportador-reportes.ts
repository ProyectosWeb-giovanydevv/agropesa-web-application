import { Injectable } from '@angular/core';
import { Empresa } from '../../../core/empresa/empresa.models';
import { etiquetaCalidad, etiquetaEnvase } from '../../../shared/domain/catalogos';
import { formatoFechaHora } from '../../../shared/domain/fechas';
import { sumar } from '../../../shared/domain/numeros';
import { formatearKg } from '../../../shared/pipes/kg.pipe';
import { formatearSoles } from '../../../shared/pipes/soles.pipe';
import { Compra, PesajeCompra, resumirCompra } from '../../compras/domain/compra';
import { Venta, mermaKg, mermaPorcentaje } from '../../ventas/domain/venta';
import { Columna, DocumentoReporte, SeccionTabla, Valor, slug } from './documento';
import { renderizarExcel } from './excel.renderer';
import { renderizarPdf } from './pdf.renderer';

export type Formato = 'pdf' | 'excel';

const COLS_PESAJE: readonly Columna[] = [
  { titulo: 'Pesa', tipo: 'entero', ancho: 10 },
  { titulo: 'Envase', tipo: 'texto', ancho: 14 },
  { titulo: 'Cant. envases', tipo: 'entero', ancho: 15 },
  { titulo: 'Kilos', tipo: 'kg', ancho: 16 },
];

function seccionPesajes(
  titulo: string,
  tono: SeccionTabla['tono'],
  pesajes: readonly PesajeCompra[],
): SeccionTabla {
  return {
    titulo,
    tono,
    columnas: COLS_PESAJE,
    filas: pesajes.map((p, i) => [i + 1, etiquetaEnvase(p.envase), p.cantidadEnvases, p.kilos]),
    totales: [
      'Total',
      `${pesajes.length} pesas`,
      pesajes.reduce((a, p) => a + p.cantidadEnvases, 0),
      sumar(pesajes.map((p) => p.kilos)),
    ],
  };
}

/** Arma los reportes del negocio y los exporta a PDF o Excel. */
@Injectable({ providedIn: 'root' })
export class ExportadorReportes {
  async exportar(doc: DocumentoReporte, formato: Formato): Promise<void> {
    if (formato === 'pdf') await renderizarPdf(doc);
    else await renderizarExcel(doc);
  }

  /** Liquidación de una compra para entregar al agricultor: todas sus pesas y el total en soles. */
  comprobanteCompra(compra: Compra, empresa: Empresa, formato: Formato): Promise<void> {
    const r = resumirCompra(compra);
    const bloques = [
      {
        nombre: 'Primera',
        corto: 'primera',
        tono: 'amarillo' as const,
        pesajes: compra.pesajes.filter((p) => p.calidad === 'PRIMERA'),
        detalle: r.primera,
        precio: compra.precios.primera,
      },
      {
        nombre: 'Pasa (fábrica)',
        corto: 'pasa',
        tono: 'naranja' as const,
        pesajes: compra.pesajes.filter((p) => p.calidad === 'FABRICA'),
        detalle: r.fabrica,
        precio: compra.precios.fabrica,
      },
    ].filter((b) => b.pesajes.length > 0);

    const calculo = (b: (typeof bloques)[number]) =>
      `${formatearKg(b.detalle.kilos)} × ${formatearSoles(b.precio)} por kg = ${formatearSoles(b.detalle.importe)}`;

    // 1) Cada calidad con todas sus pesas y su cálculo: kilos sumados × precio = importe.
    const secciones: SeccionTabla[] = bloques.map((b, i) => ({
      ...seccionPesajes(`${i + 1}. Pesas de ${b.nombre.toLowerCase()}`, b.tono, b.pesajes),
      explicacion: [`${b.detalle.pesas} pesas (${b.detalle.envases} envases): ${calculo(b)}`],
    }));

    // 2) Liquidación: cada calidad con su precio y la suma de ambas.
    secciones.push({
      titulo: `${bloques.length + 1}. Liquidación (cada calidad tiene su precio)`,
      tono: 'morado',
      columnas: [
        { titulo: 'Calidad', tipo: 'texto', ancho: 16 },
        { titulo: 'Pesas', tipo: 'entero' },
        { titulo: 'Envases', tipo: 'entero' },
        { titulo: 'Kilos', tipo: 'kg' },
        { titulo: 'Precio por kg', tipo: 'soles' },
        { titulo: 'Importe', tipo: 'soles' },
      ],
      filas: bloques.map((b): Valor[] => [
        b.nombre,
        b.detalle.pesas,
        b.detalle.envases,
        b.detalle.kilos,
        b.precio,
        b.detalle.importe,
      ]),
      totales: ['TOTAL A PAGAR', compra.pesajes.length, r.envases, r.kilos, null, r.total],
      explicacion: [
        `Total a pagar = ${bloques.map((b) => `${formatearSoles(b.detalle.importe)} de ${b.corto}`).join(' + ')} = ${formatearSoles(r.total)}.`,
      ],
    });

    return this.exportar(
      {
        nombreArchivo: `liquidacion-${compra.codigo}-${slug(compra.proveedorNombre)}`,
        titulo: `Liquidación de compra ${compra.codigo}`,
        subtitulo: formatoFechaHora(compra.fechaHora),
        empresa,
        orientacion: 'vertical',
        datos: [
          { etiqueta: 'Proveedor', valor: compra.proveedorNombre },
          { etiqueta: 'Fecha y hora', valor: formatoFechaHora(compra.fechaHora) },
          ...(compra.observacion ? [{ etiqueta: 'Observación', valor: compra.observacion }] : []),
          ...(compra.anulada ? [{ etiqueta: 'Estado', valor: 'ANULADA' }] : []),
        ],
        destacados: [
          { etiqueta: 'Primera', valor: formatearSoles(r.primera.importe), tono: 'amarillo' },
          { etiqueta: 'Pasa', valor: formatearSoles(r.fabrica.importe), tono: 'naranja' },
          { etiqueta: 'Kilaje total', valor: formatearKg(r.kilos), tono: 'verde' },
          { etiqueta: 'Total a pagar', valor: formatearSoles(r.total), tono: 'morado' },
        ],
        secciones,
      },
      formato,
    );
  }

  /** Reporte de compras de un periodo/proveedor; opcionalmente con el detalle de cada pesa. */
  reporteCompras(
    compras: readonly Compra[],
    empresa: Empresa,
    filtroTexto: string,
    conPesajes: boolean,
    formato: Formato,
  ): Promise<void> {
    const resumenes = compras.map((c) => ({ c, r: resumirCompra(c) }));
    const total = (f: (x: (typeof resumenes)[number]) => number) => sumar(resumenes.map(f));
    const secciones: SeccionTabla[] = [
      {
        titulo: 'Compras del periodo',
        tono: 'morado',
        columnas: [
          { titulo: 'Código', tipo: 'texto', ancho: 12 },
          { titulo: 'Fecha', tipo: 'texto', ancho: 18 },
          { titulo: 'Proveedor', tipo: 'texto', ancho: 28 },
          { titulo: 'Kg primera', tipo: 'kg' },
          { titulo: 'Kg pasa', tipo: 'kg' },
          { titulo: 'Kg total', tipo: 'kg' },
          { titulo: 'Total S/', tipo: 'soles' },
        ],
        filas: resumenes.map(({ c, r }) => [
          c.codigo,
          formatoFechaHora(c.fechaHora),
          c.proveedorNombre,
          r.primera.kilos,
          r.fabrica.kilos,
          r.kilos,
          r.total,
        ]),
        totales: [
          'TOTAL',
          `${compras.length} compras`,
          null,
          total((x) => x.r.primera.kilos),
          total((x) => x.r.fabrica.kilos),
          total((x) => x.r.kilos),
          total((x) => x.r.total),
        ],
      },
    ];
    if (conPesajes) {
      secciones.push({
        titulo: 'Detalle de pesajes',
        tono: 'verde',
        columnas: [
          { titulo: 'Compra', tipo: 'texto', ancho: 12 },
          { titulo: 'Proveedor', tipo: 'texto', ancho: 26 },
          { titulo: 'Calidad', tipo: 'texto', ancho: 14 },
          { titulo: 'Pesa', tipo: 'entero' },
          { titulo: 'Envase', tipo: 'texto', ancho: 12 },
          { titulo: 'Envases', tipo: 'entero' },
          { titulo: 'Kilos', tipo: 'kg' },
        ],
        filas: compras.flatMap((c) =>
          c.pesajes.map((p) => [
            c.codigo,
            c.proveedorNombre,
            etiquetaCalidad(p.calidad),
            p.numero,
            etiquetaEnvase(p.envase),
            p.cantidadEnvases,
            p.kilos,
          ]),
        ),
        totales: [
          'TOTAL',
          null,
          null,
          compras.reduce((a, c) => a + c.pesajes.length, 0),
          null,
          compras.reduce((a, c) => a + c.pesajes.reduce((b, p) => b + p.cantidadEnvases, 0), 0),
          total((x) => x.r.kilos),
        ],
      });
    }
    return this.exportar(
      {
        nombreArchivo: `reporte-compras-${new Date().toISOString().slice(0, 10)}`,
        titulo: 'Reporte de compras',
        subtitulo: filtroTexto,
        empresa,
        orientacion: 'horizontal',
        datos: [],
        destacados: [
          { etiqueta: 'Compras', valor: String(compras.length), tono: 'verde' },
          {
            etiqueta: 'Kg primera',
            valor: formatearKg(total((x) => x.r.primera.kilos)),
            tono: 'amarillo',
          },
          {
            etiqueta: 'Kg pasa',
            valor: formatearKg(total((x) => x.r.fabrica.kilos)),
            tono: 'naranja',
          },
          {
            etiqueta: 'Total pagado',
            valor: formatearSoles(total((x) => x.r.total)),
            tono: 'morado',
          },
        ],
        secciones,
      },
      formato,
    );
  }

  reporteVentas(
    ventas: readonly Venta[],
    empresa: Empresa,
    filtroTexto: string,
    formato: Formato,
    titulo = 'Reporte de ventas',
  ): Promise<void> {
    const kilos = sumar(ventas.map((v) => v.kilos));
    const total = sumar(ventas.map((v) => v.total));
    const conMerma = ventas.some((v) => v.origen);
    const columnas: Columna[] = [
      { titulo: 'Código', tipo: 'texto', ancho: 12 },
      { titulo: 'Fecha', tipo: 'texto', ancho: 18 },
      { titulo: 'Comprador', tipo: 'texto', ancho: 26 },
      { titulo: 'Calidad', tipo: 'texto', ancho: 14 },
      { titulo: 'Envases', tipo: 'entero' },
      { titulo: 'Kilos', tipo: 'kg' },
      { titulo: 'Precio kg', tipo: 'soles' },
      { titulo: 'Total', tipo: 'soles' },
      ...(conMerma ? [{ titulo: 'Merma', tipo: 'kg' } as Columna] : []),
    ];
    const merma = sumar(ventas.map(mermaKg));
    return this.exportar(
      {
        nombreArchivo: `${slug(titulo)}-${new Date().toISOString().slice(0, 10)}`,
        titulo,
        subtitulo: filtroTexto,
        empresa,
        orientacion: 'horizontal',
        datos: [],
        destacados: [
          { etiqueta: 'Ventas', valor: String(ventas.length), tono: 'verde' },
          { etiqueta: 'Kilos vendidos', valor: formatearKg(kilos), tono: 'amarillo' },
          ...(conMerma
            ? [{ etiqueta: 'Merma', valor: formatearKg(merma), tono: 'naranja' as const }]
            : []),
          { etiqueta: 'Total cobrado', valor: formatearSoles(total), tono: 'morado' },
        ],
        secciones: [
          {
            titulo: 'Detalle de ventas',
            tono: 'morado',
            columnas,
            filas: ventas.map((v) => [
              v.codigo,
              formatoFechaHora(v.fechaHora),
              v.compradorNombre,
              etiquetaCalidad(v.calidad),
              v.cantidadEnvases,
              v.kilos,
              v.precioKg,
              v.total,
              ...(conMerma ? [v.origen ? mermaKg(v) : null] : []),
            ]),
            totales: [
              'TOTAL',
              `${ventas.length} ventas`,
              null,
              null,
              ventas.reduce((a, v) => a + v.cantidadEnvases, 0),
              kilos,
              null,
              total,
              ...(conMerma ? [merma] : []),
            ],
          },
        ],
      },
      formato,
    );
  }

  /** Reporte de fábrica: lo comprado vs. lo vendido y la merma de cada despacho. */
  reporteMerma(
    ventas: readonly Venta[],
    empresa: Empresa,
    filtroTexto: string,
    stockPendienteKg: number,
    formato: Formato,
  ): Promise<void> {
    const despachos = ventas.filter((v) => v.origen);
    const comprado = sumar(despachos.map((v) => v.origen?.kilosComprados ?? 0));
    const vendido = sumar(despachos.map((v) => v.kilos));
    const merma = sumar(despachos.map(mermaKg));
    const pct = comprado > 0 ? sumar([(merma / comprado) * 100]) : 0;
    return this.exportar(
      {
        nombreArchivo: `reporte-merma-fabrica-${new Date().toISOString().slice(0, 10)}`,
        titulo: 'Reporte de fábrica y merma',
        subtitulo: filtroTexto,
        empresa,
        orientacion: 'horizontal',
        datos: [{ etiqueta: 'Pasa en stock (sin vender)', valor: formatearKg(stockPendienteKg) }],
        destacados: [
          { etiqueta: 'Kg comprados', valor: formatearKg(comprado), tono: 'amarillo' },
          { etiqueta: 'Kg vendidos', valor: formatearKg(vendido), tono: 'verde' },
          {
            etiqueta: 'Merma',
            valor: `${formatearKg(merma)} (${pct.toFixed(1)} %)`,
            tono: 'naranja',
          },
          {
            etiqueta: 'Total cobrado',
            valor: formatearSoles(sumar(despachos.map((v) => v.total))),
            tono: 'morado',
          },
        ],
        secciones: [
          {
            titulo: 'Despachos a fábrica',
            tono: 'naranja',
            columnas: [
              { titulo: 'Código', tipo: 'texto', ancho: 12 },
              { titulo: 'Fecha venta', tipo: 'texto', ancho: 18 },
              { titulo: 'Fábrica', tipo: 'texto', ancho: 24 },
              { titulo: 'Compras', tipo: 'entero' },
              { titulo: 'Kg comprados', tipo: 'kg' },
              { titulo: 'Kg vendidos', tipo: 'kg' },
              { titulo: 'Merma kg', tipo: 'kg' },
              { titulo: 'Merma %', tipo: 'porcentaje' },
              { titulo: 'Total', tipo: 'soles' },
            ],
            filas: despachos.map((v) => [
              v.codigo,
              formatoFechaHora(v.fechaHora),
              v.compradorNombre,
              v.origen?.loteIds.length ?? 0,
              v.origen?.kilosComprados ?? 0,
              v.kilos,
              mermaKg(v),
              mermaPorcentaje(v),
              v.total,
            ]),
            totales: [
              'TOTAL',
              null,
              null,
              null,
              comprado,
              vendido,
              merma,
              pct,
              sumar(despachos.map((v) => v.total)),
            ],
          },
        ],
      },
      formato,
    );
  }
}
