/** Convierte un data URL (logo leído en el navegador) en Blob para enviarlo como multipart. */
export async function dataUrlABlob(dataUrl: string): Promise<Blob> {
  return (await fetch(dataUrl)).blob();
}

/** Convierte la imagen binaria que devuelve el backend en data URL (para PDF, Excel y la UI). */
export function blobADataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => resolve(String(lector.result));
    lector.onerror = () => reject(lector.error ?? new Error('No se pudo leer la imagen.'));
    lector.readAsDataURL(blob);
  });
}

/** FormData con el logo en el campo `archivo` (PNG o JPG, máx. 1 MB). */
export async function formularioLogo(dataUrl: string): Promise<FormData> {
  const blob = await dataUrlABlob(dataUrl);
  const extension = blob.type === 'image/jpeg' ? 'jpg' : 'png';
  const datos = new FormData();
  datos.append('archivo', blob, `logo.${extension}`);
  return datos;
}
