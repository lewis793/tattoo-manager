// Backup skin finder for photos the model doesn't understand (a close-up of a calf on a plain wall, say):
// start from the skin around where the design is and spread over everything of a similar colour.
// Existing tattoos inside get filled in. Gives up if it spills over most of the photo.

function lab(r: number, g: number, b: number): [number, number, number] {
  const f = (c: number) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const R = f(r), G = f(g), B = f(b);
  const x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.9505;
  const y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  const z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.089;
  const h = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * h(y) - 16, 500 * (h(x) - h(y)), 200 * (h(y) - h(z))];
}

/** Skin map (0/1 per pixel) grown from around (cx, cy), or null if it can't tell skin from background. */
export function growSkin(img: ImageData, cx: number, cy: number): Float32Array | null {
  const { width: w, height: h, data } = img;
  const L = new Float32Array(w * h), A = new Float32Array(w * h), B = new Float32Array(w * h);
  for (let i = 0, j = 0; i < w * h; i++, j += 4) [L[i], A[i], B[i]] = lab(data[j], data[j + 1], data[j + 2]);
  // Blur a little so hairs, freckles and pores don't break the skin up into islands.
  for (const ch of [L, A, B]) blur(ch, w, h, 3);

  // Grow from skin-coloured pixels round the spot. If that only finds a small patch (the seed landed on
  // something skin-coloured inside a big tattoo, like a pink nose), look further out and try again.
  const skinish = (i: number) => L[i] > 30 && A[i] > 3 && B[i] > 7;
  let out: Float32Array | null = null;
  for (const f of [0.12, 0.22, 0.34, 0.5]) {
    const r = Math.max(8, Math.round(Math.min(w, h) * f));
    const near: number[] = [];
    for (let y = Math.max(0, Math.round(cy - r)); y < Math.min(h, cy + r); y++)
      for (let x = Math.max(0, Math.round(cx - r)); x < Math.min(w, cx + r); x++) {
        const i = y * w + x;
        if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r && skinish(i)) near.push(i);
      }
    if (near.length < 40) continue;
    near.sort((p, q) => L[p] - L[q]);
    const top = near.slice(Math.floor(near.length * 0.3), Math.floor(near.length * 0.8) + 1);
    let sl = 0, sa = 0, sb = 0;
    for (const i of top) { sl += L[i]; sa += A[i]; sb += B[i]; }
    sl /= top.length; sa /= top.length; sb /= top.length;
    // Light and shadow change skin's brightness a lot but its colour very little; a wall or shirt differs in colour.
    const close = (i: number) => { const da = A[i] - sa, db = B[i] - sb; return Math.abs(L[i] - sl) < 35 && da * da + db * db < 11 * 11; };
    const grown = new Float32Array(w * h);
    const stack: number[] = [];
    for (const i of top) if (close(i) && !grown[i]) { grown[i] = 1; stack.push(i); }
    let count = stack.length;
    while (stack.length) {
      const i = stack.pop()!;
      const x = i % w;
      const go = (k: number) => { if (!grown[k] && close(k)) { grown[k] = 1; count++; stack.push(k); } };
      if (x > 0) go(i - 1);
      if (x < w - 1) go(i + 1);
      if (i >= w) go(i - w);
      if (i < (h - 1) * w) go(i + w);
    }
    if (count > w * h * 0.75) return null; // spilled into the background: can't tell them apart
    if (count >= w * h * 0.06) { out = grown; break; }
  }
  if (!out) return null;

  // Close narrow gaps (a tattoo touching the limb's edge) so the fill below can't leak out through them.
  const k = Math.max(2, Math.round(Math.min(w, h) * 0.012));
  minMax(out, w, h, k, Math.max);
  // Fill holes (ink, freckles, shadows) that the background can't reach from the photo's edge.
  const seen = new Uint8Array(w * h);
  const st: number[] = [];
  const push = (i: number) => { if (!seen[i] && !out[i]) { seen[i] = 1; st.push(i); } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (st.length) {
    const i = st.pop()!;
    const x = i % w;
    if (x > 0) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (i >= w) push(i - w);
    if (i < (h - 1) * w) push(i + w);
  }
  for (let i = 0; i < out.length; i++) if (!seen[i]) out[i] = 1;
  minMax(out, w, h, k, Math.min);
  return out;
}

/** Box blur (radius r) in place, rows then columns. */
function blur(v: Float32Array, w: number, h: number, r: number) {
  const tmp = new Float32Array(v.length);
  for (let y = 0; y < h; y++) {
    let sum = 0;
    for (let x = -r; x <= r; x++) sum += v[y * w + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      tmp[y * w + x] = sum / (2 * r + 1);
      sum += v[y * w + Math.min(w - 1, x + r + 1)] - v[y * w + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let y = -r; y <= r; y++) sum += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      v[y * w + x] = sum / (2 * r + 1);
      sum += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
    }
  }
}

/** Max (grow) or min (shrink) over a (2k+1) square, in place, rows then columns. */
function minMax(v: Float32Array, w: number, h: number, k: number, op: (a: number, b: number) => number) {
  const tmp = new Float32Array(v.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let m = v[y * w + x];
    for (let d = Math.max(0, x - k); d <= Math.min(w - 1, x + k); d++) m = op(m, v[y * w + d]);
    tmp[y * w + x] = m;
  }
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
    let m = tmp[y * w + x];
    for (let d = Math.max(0, y - k); d <= Math.min(h - 1, y + k); d++) m = op(m, tmp[d * w + x]);
    v[y * w + x] = m;
  }
}
