// Bends the design like a rubber sheet so it follows skin that doesn't move as one flat piece
// (a hand or limb turning). Moving-least-squares affine deformation driven by the tracked points,
// held towards the overall fit so areas with few points stay calm. Drawn as textured triangles.
import type { Aff, Pt } from './skinTracker';

/** New positions for `verts` (lock-time coordinates), given tracked points ref -> cur. */
export function warp(ref: Pt[], cur: Pt[], overall: Aff, verts: Pt[], reach: number): Pt[] {
  const n = ref.length;
  // Overall linear part, in row-vector form: [x y] * G
  const G = [overall.a, overall.c, overall.b, overall.d];
  const soft = (reach * 0.2) ** 2;
  return verts.map((v) => {
    if (n < 3) return { x: overall.a * v.x + overall.b * v.y + overall.tx, y: overall.c * v.x + overall.d * v.y + overall.ty };
    let sw = 0, px = 0, py = 0, qx = 0, qy = 0;
    const w = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const d2 = (ref[i].x - v.x) ** 2 + (ref[i].y - v.y) ** 2;
      w[i] = 1 / (d2 + soft);
      sw += w[i]; px += w[i] * ref[i].x; py += w[i] * ref[i].y; qx += w[i] * cur[i].x; qy += w[i] * cur[i].y;
    }
    px /= sw; py /= sw; qx /= sw; qy /= sw;
    // A = sum w p^T p, B = sum w p^T q (centred)
    let a00 = 0, a01 = 0, a11 = 0, b00 = 0, b01 = 0, b10 = 0, b11 = 0;
    for (let i = 0; i < n; i++) {
      const x = ref[i].x - px, y = ref[i].y - py, u = cur[i].x - qx, t = cur[i].y - qy;
      a00 += w[i] * x * x; a01 += w[i] * x * y; a11 += w[i] * y * y;
      b00 += w[i] * x * u; b01 += w[i] * x * t; b10 += w[i] * y * u; b11 += w[i] * y * t;
    }
    // Pull towards the overall fit: (A + lI)^-1 (B + l G)
    const l = 0.25 * (a00 + a11);
    a00 += l; a11 += l;
    b00 += l * G[0]; b01 += l * G[1]; b10 += l * G[2]; b11 += l * G[3];
    const det = a00 * a11 - a01 * a01;
    const i00 = a11 / det, i01 = -a01 / det, i11 = a00 / det;
    const m00 = i00 * b00 + i01 * b10, m01 = i00 * b01 + i01 * b11;
    const m10 = i01 * b00 + i11 * b10, m11 = i01 * b01 + i11 * b11;
    const dx = v.x - px, dy = v.y - py;
    return { x: dx * m00 + dy * m10 + qx, y: dx * m01 + dy * m11 + qy };
  });
}

const area = (a: Pt, b: Pt, c: Pt) => ((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2;

/**
 * Draws `img` split into a cols x rows grid of triangles, from src (image pixels) to dst (canvas pixels).
 * Triangles squashed more than the overall scale (skin turning away from the camera) fade out.
 */
export function drawMesh(
  ctx: CanvasRenderingContext2D, img: CanvasImageSource, src: Pt[], dst: Pt[], cols: number, rows: number, overallScale2: number,
) {
  const at = (i: number, j: number) => j * (cols + 1) + i;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const tl = at(i, j), tr = at(i + 1, j), bl = at(i, j + 1), br = at(i + 1, j + 1);
      for (const [p, q, r] of [[tl, tr, br], [tl, br, bl]]) {
        const sa = area(src[p], src[q], src[r]);
        const da = area(dst[p], dst[q], dst[r]);
        if (sa === 0) continue;
        const alpha = fade(da / (sa * overallScale2));
        if (alpha < 0.02) continue;
        triangle(ctx, img, src[p], src[q], src[r], dst[p], dst[q], dst[r], alpha);
      }
    }
  }
}

/** Per-corner fade (average of the triangles around it), for a smooth fade instead of steps. */
export function cornerAlpha(src: Pt[], dst: Pt[], cols: number, rows: number, overallScale2: number): number[] {
  const sum = new Array(src.length).fill(0), cnt = new Array(src.length).fill(0);
  const at = (i: number, j: number) => j * (cols + 1) + i;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const tl = at(i, j), tr = at(i + 1, j), bl = at(i, j + 1), br = at(i + 1, j + 1);
    for (const [p, q, r] of [[tl, tr, br], [tl, br, bl]]) {
      const sa = area(src[p], src[q], src[r]);
      const a = sa === 0 ? 1 : fade(area(dst[p], dst[q], dst[r]) / (sa * overallScale2));
      for (const k of [p, q, r]) { sum[k] += a; cnt[k]++; }
    }
  }
  return sum.map((v, k) => v / cnt[k]);
}

const fade = (ratio: number) => Math.max(0, Math.min(1, (ratio - 0.12) / 0.55));

function triangle(ctx: CanvasRenderingContext2D, img: CanvasImageSource, s0: Pt, s1: Pt, s2: Pt, d0: Pt, d1: Pt, d2: Pt, alpha: number) {
  const x1 = s1.x - s0.x, y1 = s1.y - s0.y, x2 = s2.x - s0.x, y2 = s2.y - s0.y;
  const det = x1 * y2 - x2 * y1;
  if (Math.abs(det) < 1e-6) return;
  const u1 = d1.x - d0.x, v1 = d1.y - d0.y, u2 = d2.x - d0.x, v2 = d2.y - d0.y;
  const a = (u1 * y2 - u2 * y1) / det, c = (u2 * x1 - u1 * x2) / det;
  const b = (v1 * y2 - v2 * y1) / det, d = (v2 * x1 - v1 * x2) / det;
  const e = d0.x - a * s0.x - c * s0.y, f = d0.y - b * s0.x - d * s0.y;
  // Grow the clip a hair so neighbouring triangles meet without a visible seam.
  const cx = (d0.x + d1.x + d2.x) / 3, cy = (d0.y + d1.y + d2.y) / 3;
  const grow = (p: Pt) => { const dx = p.x - cx, dy = p.y - cy, l = Math.hypot(dx, dy) || 1; return { x: p.x + (dx / l) * 1.2, y: p.y + (dy / l) * 1.2 }; };
  const g0 = grow(d0), g1 = grow(d1), g2 = grow(d2);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(g0.x, g0.y); ctx.lineTo(g1.x, g1.y); ctx.lineTo(g2.x, g2.y);
  ctx.closePath();
  ctx.clip();
  ctx.transform(a, b, c, d, e, f);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}
