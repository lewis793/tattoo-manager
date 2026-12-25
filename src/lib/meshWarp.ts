// Fallback for drawing the wrapped design without WebGL: textured triangles on a 2D canvas.
import type { Pt } from './limbWrap';

export function drawMesh(
  ctx: CanvasRenderingContext2D, img: CanvasImageSource, src: Pt[], dst: Pt[], alpha: number[], cols: number, rows: number,
) {
  const at = (i: number, j: number) => j * (cols + 1) + i;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const tl = at(i, j), tr = at(i + 1, j), bl = at(i, j + 1), br = at(i + 1, j + 1);
      for (const [p, q, r] of [[tl, tr, br], [tl, br, bl]]) {
        const a = (alpha[p] + alpha[q] + alpha[r]) / 3;
        if (a < 0.02) continue;
        triangle(ctx, img, src[p], src[q], src[r], dst[p], dst[q], dst[r], a);
      }
    }
  }
}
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
