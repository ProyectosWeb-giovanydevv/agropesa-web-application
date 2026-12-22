import { Injectable } from '@angular/core';
import { Company } from '../../../core/company/company.models';
import { gradeLabel, containerLabel } from '../../../shared/domain/catalogs';
import { formatDateTime } from '../../../shared/domain/dates';
import { round2, sum } from '../../../shared/domain/numbers';
import { formatKg } from '../../../shared/pipes/kg.pipe';
import { formatSoles } from '../../../shared/pipes/soles.pipe';
import { Purchase, PurchaseWeighing, summarizePurchase } from '../../purchases/domain/purchase';
import { Sale, carriedOverKg, shrinkageKg, shrinkagePercentage } from '../../sales/domain/sale';
import { Column, ReportDocument, TableSection, Value, slug } from './report-document';
import { renderExcel } from './excel.renderer';
import { renderJpg } from './jpg.renderer';
import { renderPdf } from './pdf.renderer';

/** Export format of a report. */
export type Format = 'pdf' | 'excel' | 'jpg';

const WEIGHING_COLUMNS: readonly Column[] = [
  { title: 'Pesa', type: 'integer', width: 10 },
  { title: 'Envase', type: 'text', width: 14 },
  { title: 'Cant. envases', type: 'integer', width: 15 },
  { title: 'Kilos', type: 'kg', width: 16 },
];

function weighingsSection(
  title: string,
  tone: TableSection['tone'],
  weighings: readonly PurchaseWeighing[],
): TableSection {
  return {
    title,
    tone,
    columns: WEIGHING_COLUMNS,
    rows: weighings.map((p, i) => [i + 1, containerLabel(p.container), p.containerCount, p.kilos]),
    totals: [
      'Total',
      `${weighings.length} pesas`,
      weighings.reduce((a, p) => a + p.containerCount, 0),
      sum(weighings.map((p) => p.kilos)),
    ],
  };
}

/** Average kilos per container rounded to 2 decimals; null when there are no containers. */
function kgPerContainer(kilos: number, containers: number): number | null {
  return containers > 0 ? round2(kilos / containers) : null;
}

/**
 * "Compras del periodo" table: one row per purchase with its kilos, weighings, containers,
 * average kilos per container and amount, plus the totals and the average calculation.
 */
export function purchasesSection(purchases: readonly Purchase[]): TableSection {
  const summaries = purchases.map((c) => ({ c, r: summarizePurchase(c) }));
  const total = (f: (x: (typeof summaries)[number]) => number) => sum(summaries.map(f));
  const totalKilos = total((x) => x.r.kilos);
  const totalWeighings = summaries.reduce((a, x) => a + x.c.weighings.length, 0);
  const totalContainers = summaries.reduce((a, x) => a + x.r.containers, 0);
  const average = kgPerContainer(totalKilos, totalContainers);
  return {
    title: 'Compras del periodo',
    tone: 'purple',
    columns: [
      { title: 'Código', type: 'text', width: 12 },
      { title: 'Fecha', type: 'text', width: 18 },
      { title: 'Proveedor', type: 'text', width: 26 },
      { title: 'Kg primera', type: 'kg' },
      { title: 'Kg pasa', type: 'kg' },
      { title: 'Kg total', type: 'kg' },
      { title: 'Pesas', type: 'integer', width: 8 },
      { title: 'Envases', type: 'integer', width: 10 },
      { title: 'Kg prom. por envase', type: 'kg', width: 14 },
      { title: 'Total S/', type: 'soles' },
    ],
    rows: summaries.map(({ c, r }) => [
      c.code,
      formatDateTime(c.dateTime),
      c.supplierName,
      r.first.kilos,
      r.factory.kilos,
      r.kilos,
      c.weighings.length,
      r.containers,
      kgPerContainer(r.kilos, r.containers),
      r.total,
    ]),
    totals: [
      'TOTAL',
      `${purchases.length} compras`,
      null,
      total((x) => x.r.first.kilos),
      total((x) => x.r.factory.kilos),
      totalKilos,
      totalWeighings,
      totalContainers,
      average,
      total((x) => x.r.total),
    ],
    explanation:
      average === null
        ? []
        : [
            `Promedio por envase = ${formatKg(totalKilos)} ÷ ${totalContainers} envases = ${formatKg(average)}`,
          ],
  };
}

/** Builds the business reports and exports them to PDF, Excel or JPG image. */
@Injectable({ providedIn: 'root' })
export class ReportExporter {
  /** Draws the report with the renderer of the chosen format (Strategy pattern). */
  async exportAs(doc: ReportDocument, format: Format): Promise<void> {
    switch (format) {
      case 'pdf':
        return renderPdf(doc);
      case 'excel':
        return renderExcel(doc);
      case 'jpg':
        return renderJpg(doc);
    }
  }

  /** Settlement of a purchase handed to the farmer: every weighing and the total in soles. */
  purchaseReceipt(purchase: Purchase, company: Company, format: Format): Promise<void> {
    const r = summarizePurchase(purchase);
    const blocks = [
      {
        name: 'Primera',
        short: 'primera',
        tone: 'yellow' as const,
        weighings: purchase.weighings.filter((p) => p.grade === 'FIRST'),
        detail: r.first,
        price: purchase.prices.first,
      },
      {
        name: 'Pasa (fábrica)',
        short: 'pasa',
        tone: 'orange' as const,
        weighings: purchase.weighings.filter((p) => p.grade === 'FACTORY'),
        detail: r.factory,
        price: purchase.prices.factory,
      },
    ].filter((b) => b.weighings.length > 0);

    const calculation = (b: (typeof blocks)[number]) =>
      `${formatKg(b.detail.kilos)} × ${formatSoles(b.price)} por kg = ${formatSoles(b.detail.amount)}`;

    // 1) Each grade with all its weighings and its calculation: summed kilos × price = amount.
    const sections: TableSection[] = blocks.map((b, i) => ({
      ...weighingsSection(`${i + 1}. Pesas de ${b.name.toLowerCase()}`, b.tone, b.weighings),
      explanation: [
        `${b.detail.weighingCount} pesas (${b.detail.containers} envases): ${calculation(b)}`,
      ],
    }));

    // 2) Settlement: each grade with its price and the sum of both.
    sections.push({
      title: `${blocks.length + 1}. Liquidación (cada calidad tiene su precio)`,
      tone: 'purple',
      columns: [
        { title: 'Calidad', type: 'text', width: 16 },
        { title: 'Pesas', type: 'integer' },
        { title: 'Envases', type: 'integer' },
        { title: 'Kilos', type: 'kg' },
        { title: 'Precio por kg', type: 'soles' },
        { title: 'Importe', type: 'soles' },
      ],
      rows: blocks.map((b): Value[] => [
        b.name,
        b.detail.weighingCount,
        b.detail.containers,
        b.detail.kilos,
        b.price,
        b.detail.amount,
      ]),
      totals: ['TOTAL A PAGAR', purchase.weighings.length, r.containers, r.kilos, null, r.total],
      explanation: [
        `Total a pagar = ${blocks.map((b) => `${formatSoles(b.detail.amount)} de ${b.short}`).join(' + ')} = ${formatSoles(r.total)}.`,
      ],
    });

    return this.exportAs(
      {
        fileName: `liquidacion-${purchase.code}-${slug(purchase.supplierName)}`,
        title: `Liquidación de compra ${purchase.code}`,
        subtitle: formatDateTime(purchase.dateTime),
        company,
        orientation: 'vertical',
        data: [
          { label: 'Proveedor', value: purchase.supplierName },
          { label: 'Fecha y hora', value: formatDateTime(purchase.dateTime) },
          ...(purchase.notes ? [{ label: 'Observación', value: purchase.notes }] : []),
          ...(purchase.cancelled ? [{ label: 'Estado', value: 'Anulada' }] : []),
        ],
        highlights: [
          { label: 'Primera', value: formatSoles(r.first.amount), tone: 'yellow' },
          { label: 'Pasa', value: formatSoles(r.factory.amount), tone: 'orange' },
          { label: 'Kilaje total', value: formatKg(r.kilos), tone: 'green' },
          { label: 'Total a pagar', value: formatSoles(r.total), tone: 'purple' },
        ],
        sections,
      },
      format,
    );
  }

  /** Purchases report for a period/supplier; optionally with every weighing in detail. */
  purchaseReport(
    purchases: readonly Purchase[],
    company: Company,
    filterText: string,
    withWeighings: boolean,
    format: Format,
  ): Promise<void> {
    const summaries = purchases.map((c) => ({ c, r: summarizePurchase(c) }));
    const total = (f: (x: (typeof summaries)[number]) => number) => sum(summaries.map(f));
    const sections: TableSection[] = [purchasesSection(purchases)];
    if (withWeighings) {
      sections.push({
        title: 'Detalle de pesajes',
        tone: 'green',
        columns: [
          { title: 'Compra', type: 'text', width: 12 },
          { title: 'Proveedor', type: 'text', width: 26 },
          { title: 'Calidad', type: 'text', width: 14 },
          { title: 'Pesa', type: 'integer' },
          { title: 'Envase', type: 'text', width: 12 },
          { title: 'Envases', type: 'integer' },
          { title: 'Kilos', type: 'kg' },
        ],
        rows: purchases.flatMap((c) =>
          c.weighings.map((p) => [
            c.code,
            c.supplierName,
            gradeLabel(p.grade),
            p.number,
            containerLabel(p.container),
            p.containerCount,
            p.kilos,
          ]),
        ),
        totals: [
          'TOTAL',
          null,
          null,
          purchases.reduce((a, c) => a + c.weighings.length, 0),
          null,
          purchases.reduce((a, c) => a + c.weighings.reduce((b, p) => b + p.containerCount, 0), 0),
          total((x) => x.r.kilos),
        ],
      });
    }
    return this.exportAs(
      {
        fileName: `reporte-compras-${new Date().toISOString().slice(0, 10)}`,
        title: 'Reporte de compras',
        subtitle: filterText,
        company,
        orientation: 'horizontal',
        data: [],
        highlights: [
          { label: 'Compras', value: String(purchases.length), tone: 'green' },
          {
            label: 'Kg primera',
            value: formatKg(total((x) => x.r.first.kilos)),
            tone: 'yellow',
          },
          {
            label: 'Kg pasa',
            value: formatKg(total((x) => x.r.factory.kilos)),
            tone: 'orange',
          },
          {
            label: 'Total pagado',
            value: formatSoles(total((x) => x.r.total)),
            tone: 'purple',
          },
        ],
        sections,
      },
      format,
    );
  }

  saleReport(
    sales: readonly Sale[],
    company: Company,
    filterText: string,
    format: Format,
    title = 'Reporte de ventas',
  ): Promise<void> {
    const kilos = sum(sales.map((v) => v.kilos));
    const total = sum(sales.map((v) => v.total));
    const withShrinkage = sales.some((v) => v.origin);
    const columns: Column[] = [
      { title: 'Código', type: 'text', width: 12 },
      { title: 'Fecha', type: 'text', width: 18 },
      { title: 'Comprador', type: 'text', width: 26 },
      { title: 'Calidad', type: 'text', width: 14 },
      { title: 'Envases', type: 'integer' },
      { title: 'Kilos', type: 'kg' },
      { title: 'Precio kg', type: 'soles' },
      { title: 'Total', type: 'soles' },
      ...(withShrinkage
        ? [{ title: 'Sobrante', type: 'kg' } as Column, { title: 'Merma', type: 'kg' } as Column]
        : []),
    ];
    const carriedOver = sum(sales.map(carriedOverKg));
    const shrinkage = sum(sales.map(shrinkageKg));
    return this.exportAs(
      {
        fileName: `${slug(title)}-${new Date().toISOString().slice(0, 10)}`,
        title,
        subtitle: filterText,
        company,
        orientation: 'horizontal',
        data: [],
        highlights: [
          { label: 'Ventas', value: String(sales.length), tone: 'green' },
          { label: 'Kilos vendidos', value: formatKg(kilos), tone: 'yellow' },
          ...(withShrinkage
            ? [{ label: 'Merma', value: formatKg(shrinkage), tone: 'orange' as const }]
            : []),
          { label: 'Total cobrado', value: formatSoles(total), tone: 'purple' },
        ],
        sections: [
          {
            title: 'Detalle de ventas',
            tone: 'purple',
            columns,
            rows: sales.map((v) => [
              v.code,
              formatDateTime(v.dateTime),
              v.buyerName,
              gradeLabel(v.grade),
              v.containerCount,
              v.kilos,
              v.pricePerKg,
              v.total,
              ...(withShrinkage
                ? [v.origin ? carriedOverKg(v) : null, v.origin ? shrinkageKg(v) : null]
                : []),
            ]),
            totals: [
              'TOTAL',
              `${sales.length} ventas`,
              null,
              null,
              sales.reduce((a, v) => a + v.containerCount, 0),
              kilos,
              null,
              total,
              ...(withShrinkage ? [carriedOver, shrinkage] : []),
            ],
            ...(withShrinkage
              ? {
                  explanation: [
                    'Merma = kg almacenados − kg vendidos − sobrante; el sobrante vuelve a Pasa por vender y no cuenta como merma.',
                  ],
                }
              : {}),
          },
        ],
      },
      format,
    );
  }

  /** Factory report: what was bought vs. what was sold and the shrinkage of each dispatch. */
  shrinkageReport(
    sales: readonly Sale[],
    company: Company,
    filterText: string,
    pendingStockKg: number,
    format: Format,
  ): Promise<void> {
    const dispatches = sales.filter((v) => v.origin);
    const purchased = sum(dispatches.map((v) => v.origin?.purchasedKilos ?? 0));
    const sold = sum(dispatches.map((v) => v.kilos));
    const carriedOver = sum(dispatches.map(carriedOverKg));
    const shrinkage = sum(dispatches.map(shrinkageKg));
    const pct = purchased > 0 ? sum([(shrinkage / purchased) * 100]) : 0;
    return this.exportAs(
      {
        fileName: `reporte-merma-fabrica-${new Date().toISOString().slice(0, 10)}`,
        title: 'Reporte de fábrica y merma',
        subtitle: filterText,
        company,
        orientation: 'horizontal',
        data: [{ label: 'Pasa en stock (sin vender)', value: formatKg(pendingStockKg) }],
        highlights: [
          { label: 'Kg almacenados', value: formatKg(purchased), tone: 'yellow' },
          { label: 'Kg vendidos', value: formatKg(sold), tone: 'green' },
          { label: 'Sobrante', value: formatKg(carriedOver), tone: 'purple' },
          {
            label: 'Merma',
            value: `${formatKg(shrinkage)} (${pct.toFixed(2)} %)`,
            tone: 'orange',
          },
          {
            label: 'Total cobrado',
            value: formatSoles(sum(dispatches.map((v) => v.total))),
            tone: 'purple',
          },
        ],
        sections: [
          {
            title: 'Despachos a fábrica',
            tone: 'orange',
            columns: [
              { title: 'Código', type: 'text', width: 12 },
              { title: 'Fecha venta', type: 'text', width: 18 },
              { title: 'Fábrica', type: 'text', width: 24 },
              { title: 'Compras', type: 'integer' },
              { title: 'Kg almacenados', type: 'kg' },
              { title: 'Kg vendidos', type: 'kg' },
              { title: 'Sobrante kg', type: 'kg' },
              { title: 'Merma kg', type: 'kg' },
              { title: 'Merma %', type: 'percentage' },
              { title: 'Total', type: 'soles' },
            ],
            rows: dispatches.map((v) => [
              v.code,
              formatDateTime(v.dateTime),
              v.buyerName,
              v.origin?.lotIds.length ?? 0,
              v.origin?.purchasedKilos ?? 0,
              v.kilos,
              carriedOverKg(v),
              shrinkageKg(v),
              shrinkagePercentage(v),
              v.total,
            ]),
            totals: [
              'TOTAL',
              null,
              null,
              null,
              purchased,
              sold,
              carriedOver,
              shrinkage,
              pct,
              sum(dispatches.map((v) => v.total)),
            ],
            explanation: [
              'Merma = kg almacenados − kg vendidos − sobrante. Merma % = merma ÷ kg almacenados × 100.',
              'El sobrante es la pasa que no entró en el camión: vuelve a Pasa por vender para la próxima entrega y no cuenta como merma.',
              `Totales del periodo: almacenado ${formatKg(purchased)}, vendido ${formatKg(sold)}, sobrante ${formatKg(carriedOver)}; merma ${formatKg(shrinkage)} (${pct.toFixed(2)} %), suma de la merma de cada despacho.`,
            ],
          },
        ],
      },
      format,
    );
  }
}
