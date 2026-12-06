import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { formatSoles } from '../pipes/soles.pipe';

/** Named series of dated prices for the chart. */
export interface PriceSeries {
  readonly name: string;
  readonly color: string;
  /** Points sorted by date (yyyy-MM-dd). */
  readonly dots: readonly { readonly date: string; readonly value: number }[];
}

interface Step {
  readonly series: PriceSeries;
  readonly route: string;
  readonly marks: readonly {
    readonly x: number;
    readonly y: number;
    readonly date: string;
    readonly value: number;
  }[];
  readonly yLabel: number;
}

const W = 520;
const H = 260;
const M = { up: 14, right: 70, down: 26, left: 56 };

function day(date: string): number {
  return Date.parse(`${date}T00:00:00`);
}

function shortDate(ms: number): string {
  return new Date(ms).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
}

/**
 * Step chart (a price holds until it changes) with a tooltip on hover.
 * Plain SVG, no libraries. Direct labels at the end of each series plus a legend.
 */
@Component({
  selector: 'app-price-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './price-chart.html',
  styleUrl: './price-chart.scss',
})
export class PriceChart {
  readonly series = input.required<readonly PriceSeries[]>();
  protected readonly W = W;
  protected readonly H = H;
  protected readonly M = M;
  protected readonly hover = signal<number | null>(null);

  private readonly domain = computed(() => {
    const findAll = this.series().flatMap((s) => s.dots);
    if (findAll.length === 0) return null;
    const xs = findAll.map((p) => day(p.date));
    const today = Date.now();
    const x0 = Math.min(...xs);
    const x1 = Math.max(today, ...xs, x0 + 86_400_000);
    const vmax = Math.max(...findAll.map((p) => p.value));
    const step = vmax <= 2 ? 0.25 : vmax <= 5 ? 0.5 : 1;
    const y1 = Math.ceil((vmax * 1.1) / step) * step || 1;
    return { x0, x1, y0: 0, y1, step };
  });

  protected readonly empty = computed(() => this.domain() === null);

  private x(ms: number): number {
    const d = this.domain();
    if (!d) return 0;
    return M.left + ((ms - d.x0) / (d.x1 - d.x0)) * (W - M.left - M.right);
  }

  private y(v: number): number {
    const d = this.domain();
    if (!d) return 0;
    return H - M.down - ((v - d.y0) / (d.y1 - d.y0)) * (H - M.up - M.down);
  }

  protected readonly ticksY = computed(() => {
    const d = this.domain();
    if (!d) return [];
    const n = Math.round(d.y1 / d.step);
    const jump = Math.max(1, Math.ceil(n / 5));
    const ticks: { y: number; text: string }[] = [];
    for (let i = 0; i <= n; i += jump)
      ticks.push({ y: this.y(i * d.step), text: formatSoles(i * d.step) });
    return ticks;
  });

  protected readonly ticksX = computed(() => {
    const d = this.domain();
    if (!d) return [];
    return Array.from({ length: 5 }, (_, i) => {
      const ms = d.x0 + ((d.x1 - d.x0) * i) / 4;
      return { x: this.x(ms), text: shortDate(ms) };
    });
  });

  protected readonly steps = computed<Step[]>(() => {
    const d = this.domain();
    if (!d) return [];
    const list = this.series()
      .filter((s) => s.dots.length > 0)
      .map((series) => {
        let route = '';
        const marks = series.dots.map((p) => ({
          x: this.x(day(p.date)),
          y: this.y(p.value),
          date: p.date,
          value: p.value,
        }));
        marks.forEach((m, i) => {
          if (i === 0) route += `M${m.x},${m.y}`;
          else route += `H${m.x}V${m.y}`;
        });
        route += `H${this.x(d.x1)}`;
        const last = marks[marks.length - 1];
        return { series, route, marks, yLabel: last ? last.y : 0 };
      });
    // Keeps the direct labels from overlapping.
    const order = [...list].sort((a, b) => a.yLabel - b.yLabel);
    for (let i = 1; i < order.length; i++) {
      const prev = order[i - 1];
      const current = order[i];
      if (prev && current && current.yLabel - prev.yLabel < 16) {
        (current as { yLabel: number }).yLabel = prev.yLabel + 16;
      }
    }
    return list;
  });

  /** Value in effect for each series at the cursor date. */
  protected readonly tooltip = computed(() => {
    const px = this.hover();
    const d = this.domain();
    if (px === null || !d) return null;
    const ms = d.x0 + ((px - M.left) / (W - M.left - M.right)) * (d.x1 - d.x0);
    const values = this.series().map((s) => {
      const current = [...s.dots].reverse().find((p) => day(p.date) <= ms);
      return {
        name: s.name,
        color: s.color,
        value: current ? formatSoles(current.value) : '—',
      };
    });
    return {
      x: px,
      date: new Date(ms).toLocaleDateString('es-PE', { dateStyle: 'medium' }),
      values,
      left: px > W / 2,
    };
  });

  protected move(event: PointerEvent, svg: Element): void {
    const r = svg.getBoundingClientRect();
    const px = ((event.clientX - r.left) / r.width) * W;
    this.hover.set(px >= M.left && px <= W - M.right ? px : null);
  }
}
