import { formatearKg } from '../../../shared/pipes/kg.pipe';
import { formatearSoles } from '../../../shared/pipes/soles.pipe';
import { TipoColumna, Valor } from './documento';

export function formatearValor(valor: Valor, tipo: TipoColumna): string {
  if (valor === null) return '';
  if (typeof valor === 'string') return valor;
  switch (tipo) {
    case 'kg':
      return formatearKg(valor);
    case 'soles':
      return formatearSoles(valor);
    case 'porcentaje':
      return `${valor.toFixed(2)} %`;
    case 'entero':
      return Math.trunc(valor).toString();
    case 'texto':
      return String(valor);
  }
}
