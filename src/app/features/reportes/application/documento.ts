import { Empresa } from '../../../core/empresa/empresa.models';

/**
 * Modelo neutro de un reporte. Las pantallas arman un `DocumentoReporte` y
 * los renderizadores (PDF, Excel) lo dibujan: patrón Strategy, sin duplicar lógica.
 */
export type TipoColumna = 'texto' | 'entero' | 'kg' | 'soles' | 'porcentaje';
export type Valor = string | number | null;
export type Tono = 'morado' | 'amarillo' | 'naranja' | 'verde';

export interface Columna {
  readonly titulo: string;
  readonly tipo: TipoColumna;
  /** Ancho relativo (Excel: caracteres). */
  readonly ancho?: number;
}

export interface SeccionTabla {
  readonly titulo: string;
  readonly tono: Tono;
  readonly columnas: readonly Columna[];
  readonly filas: readonly (readonly Valor[])[];
  readonly totales?: readonly Valor[];
  /** Líneas que explican el cálculo debajo de la tabla (p. ej. «582 kg × S/ 2.80 = S/ 1,629.60»). */
  readonly explicacion?: readonly string[];
}

export interface Dato {
  readonly etiqueta: string;
  readonly valor: string;
}

export interface Destacado {
  readonly etiqueta: string;
  readonly valor: string;
  readonly tono: Tono;
}

export interface DocumentoReporte {
  readonly nombreArchivo: string;
  readonly titulo: string;
  readonly subtitulo: string;
  readonly empresa: Empresa;
  readonly datos: readonly Dato[];
  readonly destacados: readonly Destacado[];
  readonly secciones: readonly SeccionTabla[];
  readonly orientacion: 'vertical' | 'horizontal';
  readonly notaPie?: string;
}

export const COLORES: Record<
  Tono | 'oscuro' | 'claro' | 'gris',
  { readonly hex: string; readonly rgb: [number, number, number] }
> = {
  morado: { hex: '4F1F70', rgb: [79, 31, 112] },
  amarillo: { hex: 'F6C026', rgb: [246, 192, 38] },
  naranja: { hex: 'F08A24', rgb: [240, 138, 36] },
  verde: { hex: '3C9343', rgb: [60, 147, 67] },
  oscuro: { hex: '2A0F3D', rgb: [42, 15, 61] },
  claro: { hex: 'F8F3FB', rgb: [248, 243, 251] },
  gris: { hex: '7B7584', rgb: [123, 117, 132] },
};

/** Color de texto legible sobre el fondo del tono. */
export function textoSobre(tono: Tono): [number, number, number] {
  return tono === 'amarillo' ? COLORES.oscuro.rgb : [255, 255, 255];
}

export function slug(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
}

export function descargarBlob(blob: Blob, nombre: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
