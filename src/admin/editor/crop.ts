/** 16:9 crop maths for the image picker. Pure, so the Worker tests can cover it. */
export const MAX_WIDTH = 1200;
export const WEBP_QUALITY = 0.82;

export type Rect = { sx: number; sy: number; sw: number; sh: number; width: number; height: number };

/**
 * Source rectangle (sx, sy, sw, sh) of the largest 16:9 area in a w×h image, and the output size
 * (at most MAX_WIDTH wide, never upscaled). `pos` 0..1 slides the crop along the axis that is cut.
 */
export function cropRect(w: number, h: number, pos = 0.5): Rect {
  const p = Math.min(1, Math.max(0, pos));
  let sw = w;
  let sh = Math.round((w * 9) / 16);
  if (sh > h) {
    sh = h;
    sw = Math.round((h * 16) / 9);
  }
  const sx = Math.round((w - sw) * p);
  const sy = Math.round((h - sh) * p);
  const width = Math.min(MAX_WIDTH, sw);
  return { sx, sy, sw, sh, width, height: Math.round((width * 9) / 16) };
}

/** True when the image is wider than 16:9, so the position slider moves left-right. */
export const cutsSides = (w: number, h: number) => w * 9 > h * 16;
