// "Hold in place": keeps a design stuck to a patch of skin by following tiny details around it
// (pores, hairs, freckles, the edge of the limb, other tattoos) from frame to frame.
// Pyramidal Lucas-Kanade optical flow, then a robust affine fit (move, turn, scale, and the squash/skew
// you get when a limb turns). The individual points also drive a mesh warp, so the design bends.

export interface Gray { w: number; h: number; d: Float32Array }
export interface Pt { x: number; y: number }
/** x' = a x + b y + tx,  y' = c x + d y + ty */
export interface Aff { a: number; b: number; c: number; d: number; tx: number; ty: number }

export const IDENTITY: Aff = { a: 1, b: 0, c: 0, d: 1, tx: 0, ty: 0 };
export const apply = (m: Aff, p: Pt): Pt => ({ x: m.a * p.x + m.b * p.y + m.tx, y: m.c * p.x + m.d * p.y + m.ty });
export function invert(m: Aff): Aff {
  const det = m.a * m.d - m.b * m.c;
  const a = m.d / det, b = -m.b / det, c = -m.c / det, d = m.a / det;
  return { a, b, c, d, tx: -(a * m.tx + b * m.ty), ty: -(c * m.tx + d * m.ty) };
}
export const scaleOf = (m: Aff) => Math.sqrt(Math.abs(m.a * m.d - m.b * m.c));
export const angleOf = (m: Aff) => (Math.atan2(m.c, m.a) * 180) / Math.PI;

// ---------- images

export function grayFrom(img: ImageData): Gray {
  const { width: w, height: h, data } = img;
  const d = new Float32Array(w * h);
  for (let i = 0, j = 0; i < d.length; i++, j += 4) d[i] = 0.299 * data[j] + 0.587 * data[j + 1] + 0.114 * data[j + 2];
  return { w, h, d };
}

function half(g: Gray): Gray {
  const w = g.w >> 1, h = g.h >> 1;
  const d = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = 2 * y * g.w + 2 * x;
      d[y * w + x] = (g.d[i] + g.d[i + 1] + g.d[i + g.w] + g.d[i + g.w + 1]) / 4;
    }
  }
  return { w, h, d };
}

function gradients(g: Gray) {
  const { w, h, d } = g;
  const gx = new Float32Array(w * h), gy = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      gx[i] = (d[i + 1] - d[i - 1]) / 2;
      gy[i] = (d[i + w] - d[i - w]) / 2;
    }
  }
  return { gx, gy };
}

function sample(a: Float32Array, w: number, h: number, x: number, y: number) {
  if (x < 0) x = 0; else if (x > w - 1.001) x = w - 1.001;
  if (y < 0) y = 0; else if (y > h - 1.001) y = h - 1.001;
  const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, i = y0 * w + x0;
  return (a[i] * (1 - fx) + a[i + 1] * fx) * (1 - fy) + (a[i + w] * (1 - fx) + a[i + w + 1] * fx) * fy;
}

interface Pyramid { levels: Gray[]; gx: Float32Array[]; gy: Float32Array[] }
const LEVELS = 3;
function pyramid(g: Gray): Pyramid {
  const levels = [g];
  for (let l = 1; l < LEVELS; l++) levels.push(half(levels[l - 1]));
  const gs = levels.map(gradients);
  return { levels, gx: gs.map((q) => q.gx), gy: gs.map((q) => q.gy) };
}

// ---------- optical flow

const WIN = 7; // half window: 15x15 pixels
function flow(from: Pyramid, to: Pyramid, p: Pt): Pt | null {
  let gx = 0, gy = 0;
  const n = (2 * WIN + 1) ** 2;
  const iv = new Float32Array(n), ix = new Float32Array(n), iy = new Float32Array(n), jv = new Float32Array(n);
  for (let l = LEVELS - 1; l >= 0; l--) {
    const I = from.levels[l], J = to.levels[l];
    const s = 1 << l;
    const px = p.x / s, py = p.y / s;
    if (px < WIN || py < WIN || px > I.w - WIN - 1 || py > I.h - WIN - 1) return null;
    let gxx = 0, gxy = 0, gyy = 0, k = 0;
    for (let dy = -WIN; dy <= WIN; dy++) {
      for (let dx = -WIN; dx <= WIN; dx++, k++) {
        const X = px + dx, Y = py + dy;
        iv[k] = sample(I.d, I.w, I.h, X, Y);
        const a = sample(from.gx[l], I.w, I.h, X, Y), b = sample(from.gy[l], I.w, I.h, X, Y);
        ix[k] = a; iy[k] = b;
        gxx += a * a; gxy += a * b; gyy += b * b;
      }
    }
    const det = gxx * gyy - gxy * gxy;
    if (det < 1e-3 * n) return null; // nothing to grip here
    let meanI = 0;
    for (k = 0; k < n; k++) meanI += iv[k];
    meanI /= n;
    let vx = 0, vy = 0;
    for (let it = 0; it < 12; it++) {
      // Compare brightness relative to each window's average, so camera exposure changes don't fool it.
      let meanJ = 0;
      k = 0;
      for (let dy = -WIN; dy <= WIN; dy++) {
        for (let dx = -WIN; dx <= WIN; dx++, k++) {
          jv[k] = sample(J.d, J.w, J.h, px + dx + gx + vx, py + dy + gy + vy);
          meanJ += jv[k];
        }
      }
      meanJ /= n;
      let bx = 0, by = 0;
      for (k = 0; k < n; k++) {
        const e = iv[k] - meanI - (jv[k] - meanJ);
        bx += e * ix[k]; by += e * iy[k];
      }
      const ex = (gyy * bx - gxy * by) / det, ey = (gxx * by - gxy * bx) / det;
      vx += ex; vy += ey;
      if (ex * ex + ey * ey < 0.0009) break;
    }
    if (l > 0) { gx = 2 * (gx + vx); gy = 2 * (gy + vy); } else { gx += vx; gy += vy; }
  }
  const q = { x: p.x + gx, y: p.y + gy };
  const L0 = to.levels[0];
  if (q.x < 0 || q.y < 0 || q.x > L0.w - 1 || q.y > L0.h - 1) return null;
  return q;
}

// ---------- features

function corners(g: Gray, cx: number, cy: number, r: number, max: number, avoid: Pt[], minDist = 6, skin?: Float32Array | null): Pt[] {
  const { w, h } = g;
  const { gx, gy } = gradients(g);
  const x0 = Math.max(WIN + 2, Math.floor(cx - r)), x1 = Math.min(w - WIN - 3, Math.ceil(cx + r));
  const y0 = Math.max(WIN + 2, Math.floor(cy - r)), y1 = Math.min(h - WIN - 3, Math.ceil(cy + r));
  if (x1 <= x0 || y1 <= y0) return [];
  const cw = x1 - x0 + 1;
  const score = new Float32Array(cw * (y1 - y0 + 1));
  let best = 0;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue;
      if (skin && skin[y * w + x] < 0.5) continue; // only grip skin, not the table behind it
      let a = 0, b = 0, c = 0;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const i = (y + dy) * w + x + dx;
          a += gx[i] * gx[i]; b += gx[i] * gy[i]; c += gy[i] * gy[i];
        }
      }
      const e = (a + c) / 2 - Math.sqrt(((a - c) / 2) ** 2 + b * b); // smaller eigenvalue (Shi-Tomasi)
      score[(y - y0) * cw + (x - x0)] = e;
      if (e > best) best = e;
    }
  }
  const cand: { x: number; y: number; s: number }[] = [];
  const floor = Math.max(best * 0.01, 2);
  for (let y = y0 + 1; y < y1; y++) {
    for (let x = x0 + 1; x < x1; x++) {
      const i = (y - y0) * cw + (x - x0), s = score[i];
      if (s < floor) continue;
      if (s < score[i - 1] || s < score[i + 1] || s < score[i - cw] || s < score[i + cw]) continue;
      cand.push({ x, y, s });
    }
  }
  cand.sort((p, q) => q.s - p.s);
  const out: Pt[] = [];
  const d2 = minDist * minDist;
  for (const c of cand) {
    if (out.length >= max) break;
    if (out.some((o) => (o.x - c.x) ** 2 + (o.y - c.y) ** 2 < d2)) continue;
    if (avoid.some((o) => (o.x - c.x) ** 2 + (o.y - c.y) ** 2 < d2)) continue;
    out.push({ x: c.x, y: c.y });
  }
  return out;
}

// ---------- fitting

/** Least-squares affine from src to dst (exact for 3 points). */
function fitAffine(src: Pt[], dst: Pt[]): Aff | null {
  const n = src.length;
  let sx = 0, sy = 0, dx = 0, dy = 0;
  for (let i = 0; i < n; i++) { sx += src[i].x; sy += src[i].y; dx += dst[i].x; dy += dst[i].y; }
  sx /= n; sy /= n; dx /= n; dy /= n;
  let xx = 0, xy = 0, yy = 0, xu = 0, yu = 0, xv = 0, yv = 0;
  for (let i = 0; i < n; i++) {
    const px = src[i].x - sx, py = src[i].y - sy, qx = dst[i].x - dx, qy = dst[i].y - dy;
    xx += px * px; xy += px * py; yy += py * py;
    xu += px * qx; yu += py * qx; xv += px * qy; yv += py * qy;
  }
  const det = xx * yy - xy * xy;
  if (det < 1e-3 * (xx + yy) ** 2 + 1e-9) return null; // points in a line: can't tell
  const a = (yy * xu - xy * yu) / det, b = (xx * yu - xy * xu) / det;
  const c = (yy * xv - xy * yv) / det, d = (xx * yv - xy * xv) / det;
  return { a, b, c, d, tx: dx - (a * sx + b * sy), ty: dy - (c * sx + d * sy) };
}

/** Rules out fits no real body movement produces (mirror images, collapse, wild stretch). */
function plausible(m: Aff) {
  const det = m.a * m.d - m.b * m.c;
  if (det <= 0) return false;
  const s = Math.sqrt(det);
  if (s < 0.3 || s > 3) return false;
  // stretch ratio from the singular values
  const p = (m.a * m.a + m.b * m.b + m.c * m.c + m.d * m.d) / 2;
  const q = Math.sqrt(Math.max(0, p * p - det * det));
  return Math.sqrt((p + q) / Math.max(1e-9, p - q)) < 5;
}

function ransac(src: Pt[], dst: Pt[], thresh: number): { fit: Aff; inliers: boolean[] } | null {
  const n = src.length;
  if (n < 5) return null;
  const t2 = thresh * thresh;
  const count = (m: Aff) => src.map((p, k) => { const q = apply(m, p); return (q.x - dst[k].x) ** 2 + (q.y - dst[k].y) ** 2 < t2; });
  let best: boolean[] = [], bestN = 0;
  for (let it = 0; it < 90; it++) {
    const i = (Math.random() * n) | 0, j = (Math.random() * n) | 0, k = (Math.random() * n) | 0;
    if (i === j || j === k || i === k) continue;
    const m = fitAffine([src[i], src[j], src[k]], [dst[i], dst[j], dst[k]]);
    if (!m || !plausible(m)) continue;
    const inl = count(m);
    const c = inl.filter(Boolean).length;
    if (c > bestN) { bestN = c; best = inl; }
  }
  if (bestN < 5) return null;
  const m = fitAffine(src.filter((_, k) => best[k]), dst.filter((_, k) => best[k]));
  if (!m || !plausible(m)) return null;
  return { fit: m, inliers: count(m) };
}

// ---------- tracker

export type Grip = 'good' | 'weak' | 'lost';

export class SkinTracker {
  private prev: Pyramid | null = null;
  private ref: Pt[] = []; // where each point was at lock time
  private cur: Pt[] = []; // where it is now
  private m: Aff = IDENTITY; // lock time -> now (overall)
  private cx = 0;
  private cy = 0;
  private r = 0;
  private misses = 0;

  /** Starts holding the region around (cx, cy). Returns how many details it found to grip. */
  lock(frame: Gray, cx: number, cy: number, r: number, skin?: Float32Array | null): number {
    this.prev = pyramid(frame);
    this.cx = cx; this.cy = cy; this.r = r;
    this.cur = corners(frame, cx, cy, r, 140, [], 5, skin);
    this.ref = this.cur.map((p) => ({ ...p }));
    this.m = IDENTITY;
    this.misses = 0;
    return this.cur.length;
  }

  /** Matched points (lock-time position -> current position) for the mesh warp. */
  points() { return { ref: this.ref, cur: this.cur }; }
  get overall() { return this.m; }

  /** Follows the skin into the next frame. */
  update(frame: Gray, skin?: Float32Array | null): { m: Aff; grip: Grip } {
    if (!this.prev) return { m: this.m, grip: 'lost' };
    const next = pyramid(frame);
    const keepRef: Pt[] = [], keepCur: Pt[] = [];
    for (let i = 0; i < this.cur.length; i++) {
      const fwd = flow(this.prev, next, this.cur[i]);
      if (!fwd) continue;
      const back = flow(next, this.prev, fwd); // forward-backward check throws out points that slipped
      if (!back || (back.x - this.cur[i].x) ** 2 + (back.y - this.cur[i].y) ** 2 > 1) continue;
      keepRef.push(this.ref[i]); keepCur.push(fwd);
    }
    this.prev = next;

    const weak = () => {
      this.ref = keepRef; this.cur = keepCur;
      return { m: this.m, grip: (++this.misses > 4 ? 'lost' : 'weak') as Grip };
    };
    // Bending skin isn't one flat affine, so allow a few pixels of give before calling a point an outlier.
    const res = ransac(keepRef, keepCur, Math.max(3, this.r * 0.08 * scaleOf(this.m)));
    const inliers = res ? res.inliers.filter(Boolean).length : 0;
    if (!res || inliers < 6) return weak();

    // A single frame that leaps much further than a hand-held camera could move is a glitch: skip it.
    const was = apply(this.m, { x: this.cx, y: this.cy });
    const now = apply(res.fit, { x: this.cx, y: this.cy });
    const grow = scaleOf(res.fit) / scaleOf(this.m);
    if (Math.hypot(now.x - was.x, now.y - was.y) > this.r * 0.9 * scaleOf(this.m) || grow > 1.25 || grow < 0.8) return weak();
    this.misses = 0;

    // Light smoothing so the design doesn't shimmer; big moves pass straight through.
    const k = Math.min(1, 0.55 + Math.hypot(now.x - was.x, now.y - was.y) / 6);
    const f = res.fit, o = this.m;
    this.m = {
      a: o.a + (f.a - o.a) * k, b: o.b + (f.b - o.b) * k, c: o.c + (f.c - o.c) * k, d: o.d + (f.d - o.d) * k,
      tx: o.tx + (f.tx - o.tx) * k, ty: o.ty + (f.ty - o.ty) * k,
    };
    this.ref = keepRef.filter((_, i) => res.inliers[i]);
    this.cur = keepCur.filter((_, i) => res.inliers[i]);

    // Top up with fresh details when the grip thins out (they share the lock-time frame of reference).
    if (this.cur.length < 50) {
      const c = apply(this.m, { x: this.cx, y: this.cy });
      const fresh = corners(frame, c.x, c.y, this.r * scaleOf(this.m), 140 - this.cur.length, this.cur, 5, skin);
      const back = invert(this.m);
      for (const p of fresh) { this.cur.push(p); this.ref.push(apply(back, p)); }
    }
    return { m: this.m, grip: inliers < 15 ? 'weak' : 'good' };
  }
}
