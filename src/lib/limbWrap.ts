// Wraps a design round the limb it sits on, in a still photo. The skin map gives the limb's outline;
// from the point under the design we find which way the limb runs and how wide it is along its length,
// treat each slice across it as a circle, and lay the design onto that surface. So it curves round,
// squashes towards the sides and disappears round the back, following the real shape of the arm or leg.

export interface Pt { x: number; y: number }

export interface Limb {
  p0: Pt; // the point the limb was measured from (the design's centre)
  A: Pt; // unit vector along the limb
  C: Pt; // unit vector across it
  from: number; // first slice's position along the limb, relative to p0
  mid: Float32Array; // per slice: where the limb's centre line is, across, relative to p0
  rad: Float32Array; // per slice: half the limb's width
}

const at = (m: Float32Array, w: number, h: number, x: number, y: number) => {
  const xi = Math.round(x), yi = Math.round(y);
  return xi < 0 || yi < 0 || xi >= w || yi >= h ? 0 : m[yi * w + xi];
};

/** Distance from p in direction d until the skin ends. */
function ray(m: Float32Array, w: number, h: number, p: Pt, d: Pt, max: number) {
  let t = 0;
  while (t < max && at(m, w, h, p.x + d.x * t, p.y + d.y * t) >= 0.5) t += 1;
  return t;
}

/** Measures the limb under point p in a skin map (w x h, values 0-1). Null if p isn't on skin. */
export function findLimb(mask: Float32Array, w: number, h: number, p: Pt): Limb | null {
  if (at(mask, w, h, p.x, p.y) < 0.5) return null;
  const max = Math.max(w, h);
  // The narrowest way across is across the limb.
  const N = 45;
  const len = Array.from({ length: N }, (_, i) => {
    const a = (i / N) * Math.PI, d = { x: Math.cos(a), y: Math.sin(a) };
    return ray(mask, w, h, p, d, max) + ray(mask, w, h, p, { x: -d.x, y: -d.y }, max);
  });
  let best = 0, bestLen = Infinity;
  for (let i = 0; i < N; i++) {
    const l = (len[(i + N - 1) % N] + 2 * len[i] + len[(i + 1) % N]) / 4;
    if (l < bestLen) { bestLen = l; best = i; }
  }
  let ang = (best / N) * Math.PI;
  let limb = measure(mask, w, h, p, ang);
  // Line the axis up with the limb's actual centre line (a straight fit over about a limb's width each way),
  // so a straight limb doesn't shear the design.
  for (let pass = 0; pass < 2; pass++) {
    const r0 = limb.rad[-limb.from];
    const span = Math.max(4, Math.round(r0 * 1.5));
    let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (let k = -span; k <= span; k++) {
      const m = limb.mid[k - limb.from];
      n++; sx += k; sy += m; sxx += k * k; sxy += k * m;
    }
    const slope = (n * sxy - sx * sy) / Math.max(1e-9, n * sxx - sx * sx);
    if (Math.abs(slope) < 0.01) break;
    ang -= Math.atan(slope); // rotating the angle by +d turns the axis away from C, so go the other way
    limb = measure(mask, w, h, p, ang);
  }
  return limb;
}

function measure(mask: Float32Array, w: number, h: number, p: Pt, ang: number): Limb {
  const max = Math.max(w, h);
  const C = { x: Math.cos(ang), y: Math.sin(ang) };
  const A = { x: -C.y, y: C.x };
  const reach = Math.ceil(max * 1.2);
  const n = reach * 2 + 1;
  const mid = new Float32Array(n), rad = new Float32Array(n);
  const slice = (s: number, prevMid: number, prevRad: number): [number, number] => {
    const q = { x: p.x + A.x * s + C.x * prevMid, y: p.y + A.y * s + C.y * prevMid };
    if (at(mask, w, h, q.x, q.y) < 0.5) return [prevMid, prevRad]; // off the end of the limb: carry on as it was
    const l = ray(mask, w, h, q, { x: -C.x, y: -C.y }, max), r = ray(mask, w, h, q, C, max);
    return [prevMid + (r - l) / 2, Math.max(2, (l + r) / 2)];
  };
  const l0 = ray(mask, w, h, p, { x: -C.x, y: -C.y }, max), r0 = ray(mask, w, h, p, C, max);
  mid[reach] = (r0 - l0) / 2; rad[reach] = Math.max(2, (l0 + r0) / 2);
  for (const dir of [1, -1]) {
    let pm = mid[reach], pr = rad[reach];
    for (let s = dir; Math.abs(s) <= reach; s += dir) {
      [pm, pr] = slice(s, pm, pr);
      mid[reach + s] = pm; rad[reach + s] = pr;
    }
  }
  // Smooth out the pixel steps of the outline.
  const win = Math.max(2, Math.round(rad[reach] * 0.8));
  return { p0: p, A, C, from: -reach, mid: smooth(mid, win), rad: smooth(rad, win) };
}

function smooth(v: Float32Array, win: number) {
  const out = new Float32Array(v.length);
  let sum = 0;
  const pre = new Float64Array(v.length + 1);
  for (let i = 0; i < v.length; i++) { sum += v[i]; pre[i + 1] = sum; }
  for (let i = 0; i < v.length; i++) {
    const a = Math.max(0, i - win), b = Math.min(v.length, i + win + 1);
    out[i] = (pre[b] - pre[a]) / (b - a);
  }
  return out;
}

/**
 * Where each corner of a cols x rows grid over the design lands once wrapped, and how visible it is.
 * The design is `dw` x `dh` (flat, in the same pixels as the skin map), centred on `centre`, turned `rot` degrees.
 * A centre past the limb's edge carries on round the back, as if you'd rolled it round the arm.
 * `wrap` 0-1: 1 follows the limb's real roundness, lower is flatter.
 */
export function wrapGrid(limb: Limb, centre: Pt, dw: number, dh: number, rot: number, wrap: number, cols: number, rows: number) {
  const { p0, A, C, from, mid, rad } = limb;
  const slice = (s: number) => {
    const f = Math.max(0, Math.min(mid.length - 1.001, s - from));
    const i = Math.floor(f), t = f - i;
    return { m: mid[i] + (mid[i + 1] - mid[i]) * t, r: rad[i] + (rad[i + 1] - rad[i]) * t };
  };
  const k = Math.max(0.05, wrap);
  // Where the design's centre sits: how far along the limb, and how far round it (as distance round the surface).
  const sc = (centre.x - p0.x) * A.x + (centre.y - p0.y) * A.y;
  const oc = (centre.x - p0.x) * C.x + (centre.y - p0.y) * C.y;
  const c0 = slice(sc);
  const R0 = c0.r / k;
  const u = (oc - c0.m) / R0;
  const phi0 = Math.abs(u) <= 1 ? Math.asin(u) : Math.sign(u) * (Math.PI / 2 + (Math.abs(u) - 1));
  const arc0 = phi0 * R0;
  const t = (rot * Math.PI) / 180, cs = Math.cos(t), sn = Math.sin(t);
  const dst: Pt[] = [], alpha: number[] = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const lx = (i / cols - 0.5) * dw, ly = (j / rows - 0.5) * dh;
    const vx = lx * cs - ly * sn, vy = lx * sn + ly * cs; // flat offset on screen
    const a = vx * A.x + vy * A.y; // along the limb
    const b = vx * C.x + vy * C.y; // round it
    const sl = slice(sc + a);
    const R = sl.r / k;
    const phi = (arc0 + b) / R;
    const across = sl.m + R * Math.sin(Math.max(-Math.PI / 2, Math.min(Math.PI / 2, phi)));
    dst.push({ x: p0.x + A.x * (sc + a) + C.x * across, y: p0.y + A.y * (sc + a) + C.y * across });
    alpha.push(Math.max(0, Math.min(1, Math.cos(phi) * 5))); // gone round the back
  }
  return { dst, alpha };
}
