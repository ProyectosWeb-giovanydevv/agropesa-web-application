import { AppError } from '../../core/http/api-error';

const TYPES = ['image/png', 'image/jpeg', 'image/webp'];

/**
 * Reads a logo picked by the user and scales it down to max. 400 px (PNG),
 * so it stays small and can be embedded in PDF and Excel files.
 */
export async function readLogo(file: File, max = 400): Promise<string> {
  if (!TYPES.includes(file.type))
    throw new AppError('El logo debe ser una imagen PNG, JPG o WEBP.');
  if (file.size > 5 * 1024 * 1024) throw new AppError('El logo no debe pesar más de 5 MB.');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new AppError('No se pudo leer la imagen.'));
      i.src = url;
    });
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new AppError('Tu navegador no permite procesar imágenes.');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}
