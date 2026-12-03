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

/** Healed black ink seen through skin: a cool slate grey, never pure black. */
const INK = [54, 72, 80];

/** Ink softness at screen size, in CSS pixels: a slightly soft line plus a faint spread into the skin. */
export const inkFilter = (px = 1) =>
  `blur(${(0.65 * px).toFixed(2)}px) drop-shadow(0 0 ${(1.8 * px).toFixed(2)}px rgba(54, 72, 80, 0.4))`;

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
      // Linework takes the ink colour; colour work is muted a little, as it is under skin.
      const r = px[i], g = px[i + 1], b = px[i + 2];
      if (Math.max(r, g, b) - Math.min(r, g, b) < 48) {
        px[i] = INK[0]; px[i + 1] = INK[1]; px[i + 2] = INK[2];
      } else {
        const grey = (r + g + b) / 3;
        px[i] = (r * 0.75 + grey * 0.25) * 0.88;
        px[i + 1] = (g * 0.75 + grey * 0.25) * 0.88;
        px[i + 2] = (b * 0.75 + grey * 0.25) * 0.9;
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

/**
 * Renders the design as it would sit in skin: not fully opaque, slightly uneven,
 * and wrapped round a limb (`curve` 0 = flat, 1 = very round), fading as it turns away.
 */
export function renderInk(design: HTMLImageElement, curve: number, out: HTMLCanvasElement) {
  const w = design.naturalWidth;
  const h = design.naturalHeight;
  const pad = Math.round(Math.max(w, h) * 0.02);
  const W = w + pad * 2;
  const H = h + pad * 2;

  const flat = document.createElement('canvas');
  flat.width = W;
  flat.height = H;
  const fc = flat.getContext('2d', { willReadFrequently: true })!;
  fc.globalAlpha = 0.85; // not fully opaque, so skin tone and texture show through
  fc.drawImage(design, pad, pad, w, h);

  // Slight unevenness, in blotches big enough to survive being scaled down on screen.
  const img = fc.getImageData(0, 0, W, H);
  const d = img.data;
  const cell = Math.max(2, Math.round(Math.max(W, H) / 110));
  const cols = Math.ceil(W / cell);
  const noise = Array.from({ length: cols * Math.ceil(H / cell) }, () => 0.78 + Math.random() * 0.22);
  for (let y = 0; y < H; y++) {
    const row = Math.floor(y / cell) * cols;
    for (let x = 0; x < W; x++) d[(y * W + x) * 4 + 3] *= noise[row + Math.floor(x / cell)];
  }
  fc.putImageData(img, 0, 0);

  out.width = W;
  out.height = H;
  const oc = out.getContext('2d')!;
  oc.clearRect(0, 0, W, H);
  const theta = curve * 1.25; // how far round the limb the edges reach (radians)
  if (theta < 0.02) { oc.drawImage(flat, 0, 0); return; }

  // Cylinder wrap across the design's width: screen position u = sin(angle), so the sides compress.
  const s = Math.sin(theta);
  const srcX = (u: number) => ((Math.asin(Math.max(-1, Math.min(1, u * s))) / theta + 1) / 2) * W;
  const strip = 2;
  for (let x = 0; x < W; x += strip) {
    const u0 = (x / W) * 2 - 1;
    const u1 = (Math.min(W, x + strip) / W) * 2 - 1;
    const a = srcX(u0);
    const b = srcX(u1);
    const facing = Math.sqrt(1 - (((u0 + u1) / 2) * s) ** 2); // cos of the angle away from the camera
    oc.globalAlpha = 0.45 + 0.55 * facing;
    oc.drawImage(flat, a, 0, Math.max(0.5, b - a), H, x, 0, Math.min(strip, W - x), H);
  }
  oc.globalAlpha = 1;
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

/** Background + rendered ink, blended like ink in skin. */
export async function compose(backgroundUrl: string, design: HTMLCanvasElement, p: Placement, stageWidth: number): Promise<Blob> {
  const bg = await loadImage(backgroundUrl);
  const c = document.createElement('canvas');
  c.width = bg.naturalWidth;
  c.height = bg.naturalHeight;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(bg, 0, 0);
  const dw = p.w * c.width;
  const dh = dw * (design.height / design.width);
  ctx.save();
  ctx.translate(p.x * c.width, p.y * c.height);
  ctx.rotate((p.rot * Math.PI) / 180);
  ctx.globalCompositeOperation = 'multiply';
  ctx.filter = inkFilter(c.width / stageWidth); // same softness as on screen (ignored by older Safari)
  ctx.drawImage(design, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not save the picture'))), 'image/jpeg', 0.9));
}

/** Same as compose, for the stage-size layer the design is drawn on while it's holding to skin. */
export async function composeLayer(backgroundUrl: string, layer: HTMLCanvasElement, stageWidth: number): Promise<Blob> {
  const bg = await loadImage(backgroundUrl);
  const c = document.createElement('canvas');
  c.width = bg.naturalWidth;
  c.height = bg.naturalHeight;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(bg, 0, 0);
  ctx.globalCompositeOperation = 'multiply';
  ctx.filter = inkFilter(c.width / stageWidth);
  ctx.drawImage(layer, 0, 0, c.width, c.height);
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not save the picture'))), 'image/jpeg', 0.9));
}
