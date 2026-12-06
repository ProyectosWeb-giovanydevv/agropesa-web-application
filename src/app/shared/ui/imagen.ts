import { AppError } from '../../core/http/api-error';

const TIPOS = ['image/png', 'image/jpeg', 'image/webp'];

/**
 * Lee un logo elegido por el usuario y lo reduce a máx. 400 px (PNG),
 * para que pese poco y se pueda incrustar en PDF y Excel.
 */
export async function leerLogo(archivo: File, maximo = 400): Promise<string> {
  if (!TIPOS.includes(archivo.type))
    throw new AppError('El logo debe ser una imagen PNG, JPG o WEBP.');
  if (archivo.size > 5 * 1024 * 1024) throw new AppError('El logo no debe pesar más de 5 MB.');
  const url = URL.createObjectURL(archivo);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new AppError('No se pudo leer la imagen.'));
      i.src = url;
    });
    const escala = Math.min(1, maximo / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * escala));
    canvas.height = Math.max(1, Math.round(img.height * escala));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new AppError('Tu navegador no permite procesar imágenes.');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}
