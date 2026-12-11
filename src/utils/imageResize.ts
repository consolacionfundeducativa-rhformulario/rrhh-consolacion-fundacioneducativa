/**
 * Reduce una imagen subida (data URL) a un tamaño máximo en píxeles, conservando proporciones y
 * transparencia. Las imágenes vectoriales (SVG) y las que ya son pequeñas se devuelven tal cual.
 *
 * Sirve para que el logo de la fundación no pese cientos de KB: se descarga en cada arranque y
 * se incrusta en los documentos impresos, donde 512 px son más que suficientes.
 */
export async function downscaleImageDataUrl(dataUrl: string, maxSize = 512): Promise<string> {
  if (!dataUrl.startsWith('data:image/') || dataUrl.startsWith('data:image/svg')) return dataUrl;
  try {
    const image = await loadImage(dataUrl);
    const largestSide = Math.max(image.naturalWidth, image.naturalHeight);
    if (!largestSide || largestSide <= maxSize) return dataUrl;

    const scale = maxSize / largestSide;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) return dataUrl;
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    const resized = canvas.toDataURL('image/png');
    return resized.length < dataUrl.length ? resized : dataUrl;
  } catch {
    return dataUrl;
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    image.src = src;
  });
}
