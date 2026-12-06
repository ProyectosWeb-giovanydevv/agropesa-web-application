/** Rango de fechas inclusivo en formato yyyy-MM-dd (zona local). */
export interface RangoFechas {
  readonly desde: string | null;
  readonly hasta: string | null;
}

function dos(n: number): string {
  return n.toString().padStart(2, '0');
}

/** yyyy-MM-dd en hora local. */
export function aFechaISO(fecha: Date): string {
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

export function hoyISO(): string {
  return aFechaISO(new Date());
}

export function inicioDeMesISO(): string {
  const hoy = new Date();
  return aFechaISO(new Date(hoy.getFullYear(), hoy.getMonth(), 1));
}

export function haceDiasISO(dias: number): string {
  const d = new Date();
  d.setDate(d.getDate() - dias);
  return aFechaISO(d);
}

/** ¿La fecha-hora ISO cae dentro del rango (comparando solo el día local)? */
export function enRango(fechaHoraIso: string, rango: RangoFechas): boolean {
  const dia = aFechaISO(new Date(fechaHoraIso));
  if (rango.desde && dia < rango.desde) return false;
  if (rango.hasta && dia > rango.hasta) return false;
  return true;
}

export function formatoFechaHora(fechaHoraIso: string): string {
  return new Date(fechaHoraIso).toLocaleString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
