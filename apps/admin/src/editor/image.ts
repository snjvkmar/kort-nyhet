import { UPLOAD_MAX_BYTES } from '@kort-nyhet/shared/admin-schema';
import { cropRect, WEBP_QUALITY } from './crop';

/** Decode a picked file into an image element. */
export function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('decode'));
    };
    img.src = url;
  });
}

/** Draw the 16:9 crop of `img` at `pos` onto `canvas` (sized to the output). */
export function drawCrop(canvas: HTMLCanvasElement, img: HTMLImageElement, pos: number) {
  const r = cropRect(img.naturalWidth, img.naturalHeight, pos);
  canvas.width = r.width;
  canvas.height = r.height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, r.sx, r.sy, r.sw, r.sh, 0, 0, r.width, r.height);
}

const toBlob = (canvas: HTMLCanvasElement, type: string, q: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, q));

/**
 * Encode the canvas as WebP at 0.82. Browsers without a WebP encoder (older Safari) hand back PNG,
 * so fall back to JPEG at the same quality. Throws "too_large" over the upload limit.
 */
export async function encodeCanvas(canvas: HTMLCanvasElement): Promise<Blob> {
  let blob = await toBlob(canvas, 'image/webp', WEBP_QUALITY);
  if (!blob || blob.type !== 'image/webp') blob = await toBlob(canvas, 'image/jpeg', WEBP_QUALITY);
  if (!blob) throw new Error('encode');
  if (blob.size > UPLOAD_MAX_BYTES) throw new Error('too_large');
  return blob;
}
