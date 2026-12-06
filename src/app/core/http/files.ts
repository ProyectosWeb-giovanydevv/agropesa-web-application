/** Converts a data URL (logo read in the browser) into a Blob to send it as multipart. */
export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  return (await fetch(dataUrl)).blob();
}

/** Converts the binary image returned by the backend into a data URL (for PDF, Excel and the UI). */
export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('No se pudo leer la imagen.'));
    reader.readAsDataURL(blob);
  });
}

/** FormData with the logo in the multipart file field (PNG or JPG, max. 1 MB). */
export async function logoFormData(dataUrl: string): Promise<FormData> {
  const blob = await dataUrlToBlob(dataUrl);
  const extension = blob.type === 'image/jpeg' ? 'jpg' : 'png';
  const data = new FormData();
  data.append('file', blob, `logo.${extension}`);
  return data;
}
