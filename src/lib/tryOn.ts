// Image helpers for the live try-on. Everything runs on the client's device; nothing is uploaded.

export interface Placement {
  /** centre, as a fraction of the stage width / height */
  x: number;
  y: number;
  /** design width as a fraction of the stage width */
  w: number;
  /** degrees */
  rot: number;
}

export const INK_ALPHA = 0.9;

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load that image'));
    img.src = src;
  });
}

/**
 * Turns a design into "ink": if it has no transparency, white paper becomes see-through
 * (darker = more opaque), then it is cropped to the drawing. Returns a PNG data URL.
 */
export async function inkify(src: string, removeWhite: boolean | 'auto' = 'auto'): Promise<string> {
  const img = await loadImage(src);
  const max = 1000;
  const scale = Math.min(1, max / Math.max(img.naturalWidth || max, img.naturalHeight || max));
  const w = Math.max(1, Math.round((img.naturalWidth || max) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || max) * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);
  let data: ImageData;
  try {
    data = ctx.getImageData(0, 0, w, h);
  } catch {
    return src; // cross-origin image we can't read: use it as it is
  }
  const px = data.data;

  let knockOut = removeWhite === true;
  if (removeWhite === 'auto') {
    let seeThrough = 0;
    for (let i = 3; i < px.length; i += 16) if (px[i] < 250) seeThrough++;
    knockOut = seeThrough < (px.length / 16) * 0.02; // basically opaque, e.g. a photo of a drawing
  }

  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (knockOut) {
        const lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
        const k = Math.min(1, Math.max(0, (245 - lum) / 110));
        px[i + 3] = Math.round(px[i + 3] * k);
      }
      if (px[i + 3] > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  ctx.putImageData(data, 0, 0);
  if (maxX < 0) return c.toDataURL('image/png'); // nothing left; show as is

  const pad = Math.round(Math.max(w, h) * 0.02);
  minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
  maxX = Math.min(w - 1, maxX + pad); maxY = Math.min(h - 1, maxY + pad);
  const out = document.createElement('canvas');
  out.width = maxX - minX + 1;
  out.height = maxY - minY + 1;
  out.getContext('2d')!.drawImage(c, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
  return out.toDataURL('image/png');
}

/** Size of the output picture for a stage, keeping its shape. */
export function outputSize(stageW: number, stageH: number, longSide = 1600) {
  const s = longSide / Math.max(stageW, stageH);
  return { w: Math.round(stageW * s), h: Math.round(stageH * s) };
}

/** Draws a source into a canvas like CSS object-fit: cover (optionally mirrored, for the selfie camera). */
export function drawCover(
  ctx: CanvasRenderingContext2D, src: CanvasImageSource, sw: number, sh: number, cw: number, ch: number, mirror = false,
) {
  const s = Math.max(cw / sw, ch / sh);
  const dw = sw * s;
  const dh = sh * s;
  ctx.save();
  if (mirror) { ctx.translate(cw, 0); ctx.scale(-1, 1); }
  ctx.drawImage(src, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
  ctx.restore();
}

/** Grabs what the stage is showing (camera frame or photo) as a JPEG data URL. */
export function grabBackground(
  src: HTMLVideoElement | HTMLImageElement, stageW: number, stageH: number, mirror: boolean,
): string {
  const sw = src instanceof HTMLVideoElement ? src.videoWidth : src.naturalWidth;
  const sh = src instanceof HTMLVideoElement ? src.videoHeight : src.naturalHeight;
  const { w, h } = outputSize(stageW, stageH);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  drawCover(c.getContext('2d')!, src, sw, sh, w, h, mirror);
  return c.toDataURL('image/jpeg', 0.92);
}

/** Background + design, blended like ink on skin. */
export async function compose(backgroundUrl: string, designUrl: string, p: Placement): Promise<Blob> {
  const [bg, design] = await Promise.all([loadImage(backgroundUrl), loadImage(designUrl)]);
  const c = document.createElement('canvas');
  c.width = bg.naturalWidth;
  c.height = bg.naturalHeight;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(bg, 0, 0);
  const dw = p.w * c.width;
  const dh = dw * (design.naturalHeight / design.naturalWidth);
  ctx.save();
  ctx.translate(p.x * c.width, p.y * c.height);
  ctx.rotate((p.rot * Math.PI) / 180);
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = INK_ALPHA;
  ctx.drawImage(design, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not save the picture'))), 'image/jpeg', 0.9));
}
