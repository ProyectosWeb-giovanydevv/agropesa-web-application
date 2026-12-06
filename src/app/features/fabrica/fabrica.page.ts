import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../core/ui/toast.service';
import { sumar } from '../../shared/domain/numeros';
import { FechaHoraPipe } from '../../shared/pipes/fecha-hora.pipe';
import { KgPipe } from '../../shared/pipes/kg.pipe';
import { SolesPipe } from '../../shared/pipes/soles.pipe';
import { Icono } from '../../shared/ui/icono';
import { Venta, diasAlmacenado, mermaKg, mermaPorcentaje } from '../ventas/domain/venta';
import { StockPasa, StockPasaService } from './stock-pasa.service';

/** Panel de Fábrica: pasa almacenada, despachos y merma acumulada. */
@Component({
  selector: 'app-fabrica-page',
  imports: [RouterLink, KgPipe, SolesPipe, FechaHoraPipe, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './fabrica.page.html',
  styleUrl: './fabrica.page.scss',
})
export class FabricaPage implements OnInit {
  private readonly servicio = inject(StockPasaService);
  private readonly toast = inject(ToastService);

  protected readonly stock = signal<StockPasa | null>(null);
  protected readonly ventas = signal<Venta[]>([]);
  protected readonly mermaKg = mermaKg;
  protected readonly mermaPct = mermaPorcentaje;
  protected readonly dias = diasAlmacenado;

  protected readonly acumulado = computed(() => {
    const d = this.ventas().filter((v) => !v.anulada && v.origen);
    const comprado = sumar(d.map((v) => v.origen?.kilosComprados ?? 0));
    const merma = sumar(d.map(mermaKg));
    const diasLista = d.map(diasAlmacenado).filter((x): x is number => x !== null);
    return {
      despachos: d.length,
      comprado,
      vendido: sumar(d.map((v) => v.kilos)),
      merma,
      pct: comprado > 0 ? sumar([(merma / comprado) * 100]) : 0,
      diasPromedio: diasLista.length
        ? Math.round(diasLista.reduce((a, b) => a + b, 0) / diasLista.length)
        : null,
    };
  });

  /** Barras de merma % de los últimos despachos (más reciente a la derecha). */
  protected readonly barras = computed(() => {
    const d = this.ventas()
      .filter((v) => !v.anulada && v.origen)
      .slice(0, 10)
      .reverse();
    const max = Math.max(5, ...d.map(mermaPorcentaje));
    return d.map((v) => ({ v, pct: mermaPorcentaje(v), alto: (mermaPorcentaje(v) / max) * 100 }));
  });

  async ngOnInit(): Promise<void> {
    try {
      const [stock, ventas] = await Promise.all([
        this.servicio.obtener(),
        this.servicio.ventasAFabrica(),
      ]);
      this.stock.set(stock);
      this.ventas.set(ventas);
    } catch (e) {
      this.toast.error(e);
    }
  }
}
