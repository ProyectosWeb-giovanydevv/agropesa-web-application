import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { formatearSoles } from '../pipes/soles.pipe';

export interface SeriePrecio {
  readonly nombre: string;
  readonly color: string;
  /** Puntos ordenados por fecha (yyyy-MM-dd). */
  readonly puntos: readonly { readonly fecha: string; readonly valor: number }[];
}

interface Escalon {
  readonly serie: SeriePrecio;
  readonly ruta: string;
  readonly marcas: readonly {
    readonly x: number;
    readonly y: number;
    readonly fecha: string;
    readonly valor: number;
  }[];
  readonly etiquetaY: number;
}

const W = 520;
const H = 260;
const M = { arriba: 14, derecha: 70, abajo: 26, izquierda: 56 };

function dia(fecha: string): number {
  return Date.parse(`${fecha}T00:00:00`);
}

function fechaCorta(ms: number): string {
  return new Date(ms).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
}

/**
 * Gráfico de escalones (el precio rige hasta que cambia) con tooltip al pasar el mouse.
 * SVG puro, sin librerías. Etiquetas directas al final de cada serie + leyenda.
 */
@Component({
  selector: 'app-grafico-precios',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './grafico-precios.html',
  styleUrl: './grafico-precios.scss',
})
export class GraficoPrecios {
  readonly series = input.required<readonly SeriePrecio[]>();
  protected readonly W = W;
  protected readonly H = H;
  protected readonly M = M;
  protected readonly hover = signal<number | null>(null);

  private readonly dominio = computed(() => {
    const todos = this.series().flatMap((s) => s.puntos);
    if (todos.length === 0) return null;
    const xs = todos.map((p) => dia(p.fecha));
    const hoy = Date.now();
    const x0 = Math.min(...xs);
    const x1 = Math.max(hoy, ...xs, x0 + 86_400_000);
    const vmax = Math.max(...todos.map((p) => p.valor));
    const paso = vmax <= 2 ? 0.25 : vmax <= 5 ? 0.5 : 1;
    const y1 = Math.ceil((vmax * 1.1) / paso) * paso || 1;
    return { x0, x1, y0: 0, y1, paso };
  });

  protected readonly vacio = computed(() => this.dominio() === null);

  private x(ms: number): number {
    const d = this.dominio();
    if (!d) return 0;
    return M.izquierda + ((ms - d.x0) / (d.x1 - d.x0)) * (W - M.izquierda - M.derecha);
  }

  private y(v: number): number {
    const d = this.dominio();
    if (!d) return 0;
    return H - M.abajo - ((v - d.y0) / (d.y1 - d.y0)) * (H - M.arriba - M.abajo);
  }

  protected readonly ticksY = computed(() => {
    const d = this.dominio();
    if (!d) return [];
    const n = Math.round(d.y1 / d.paso);
    const salto = Math.max(1, Math.ceil(n / 5));
    const ticks: { y: number; texto: string }[] = [];
    for (let i = 0; i <= n; i += salto)
      ticks.push({ y: this.y(i * d.paso), texto: formatearSoles(i * d.paso) });
    return ticks;
  });

  protected readonly ticksX = computed(() => {
    const d = this.dominio();
    if (!d) return [];
    return Array.from({ length: 5 }, (_, i) => {
      const ms = d.x0 + ((d.x1 - d.x0) * i) / 4;
      return { x: this.x(ms), texto: fechaCorta(ms) };
    });
  });

  protected readonly escalones = computed<Escalon[]>(() => {
    const d = this.dominio();
    if (!d) return [];
    const lista = this.series()
      .filter((s) => s.puntos.length > 0)
      .map((serie) => {
        let ruta = '';
        const marcas = serie.puntos.map((p) => ({
          x: this.x(dia(p.fecha)),
          y: this.y(p.valor),
          fecha: p.fecha,
          valor: p.valor,
        }));
        marcas.forEach((m, i) => {
          if (i === 0) ruta += `M${m.x},${m.y}`;
          else ruta += `H${m.x}V${m.y}`;
        });
        ruta += `H${this.x(d.x1)}`;
        const ultimo = marcas[marcas.length - 1];
        return { serie, ruta, marcas, etiquetaY: ultimo ? ultimo.y : 0 };
      });
    // Evita que las etiquetas directas se encimen.
    const orden = [...lista].sort((a, b) => a.etiquetaY - b.etiquetaY);
    for (let i = 1; i < orden.length; i++) {
      const prev = orden[i - 1];
      const actual = orden[i];
      if (prev && actual && actual.etiquetaY - prev.etiquetaY < 16) {
        (actual as { etiquetaY: number }).etiquetaY = prev.etiquetaY + 16;
      }
    }
    return lista;
  });

  /** Valor vigente de cada serie en la fecha del cursor. */
  protected readonly tooltip = computed(() => {
    const px = this.hover();
    const d = this.dominio();
    if (px === null || !d) return null;
    const ms = d.x0 + ((px - M.izquierda) / (W - M.izquierda - M.derecha)) * (d.x1 - d.x0);
    const valores = this.series().map((s) => {
      const vigente = [...s.puntos].reverse().find((p) => dia(p.fecha) <= ms);
      return {
        nombre: s.nombre,
        color: s.color,
        valor: vigente ? formatearSoles(vigente.valor) : '—',
      };
    });
    return {
      x: px,
      fecha: new Date(ms).toLocaleDateString('es-PE', { dateStyle: 'medium' }),
      valores,
      izquierda: px > W / 2,
    };
  });

  protected mover(evento: PointerEvent, svg: Element): void {
    const r = svg.getBoundingClientRect();
    const px = ((evento.clientX - r.left) / r.width) * W;
    this.hover.set(px >= M.izquierda && px <= W - M.derecha ? px : null);
  }
}
