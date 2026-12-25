// Finds which pixels are skin in the photo: the outline the design wraps round, and where the ink stops.
// MediaPipe's selfie multiclass model (body skin + face skin), run on the device. Downloads only on first use.
import type { ImageSegmenter } from '@mediapipe/tasks-vision';
import wasmLoaderPath from '@mediapipe/tasks-vision/vision_wasm_internal.js?url';
import wasmBinaryPath from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url';

const BODY_SKIN = 2;
const FACE_SKIN = 3;

let loading: Promise<ImageSegmenter> | null = null;

export function loadSkinSegmenter(): Promise<ImageSegmenter> {
  loading ??= (async () => {
    const { ImageSegmenter } = await import('@mediapipe/tasks-vision');
    const make = (delegate: 'GPU' | 'CPU') => ImageSegmenter.createFromOptions({ wasmLoaderPath, wasmBinaryPath }, {
      baseOptions: { modelAssetPath: `${import.meta.env.BASE_URL}models/selfie_multiclass_256x256.tflite`, delegate },
      runningMode: 'VIDEO',
      outputConfidenceMasks: true,
      outputCategoryMask: false,
    });
    try { return await make('GPU'); } catch { return make('CPU'); }
  })();
  loading.catch(() => { loading = null; });
  return loading;
}

/** Skin probability (0-1) for each pixel of `frame`, at the frame's size. */
export function skinProbability(seg: ImageSegmenter, frame: HTMLCanvasElement, timestamp: number): Float32Array | null {
  let out: Float32Array | null = null;
  seg.segmentForVideo(frame, timestamp, (res) => {
    const masks = res.confidenceMasks;
    if (!masks || masks.length <= FACE_SKIN) return;
    const body = masks[BODY_SKIN], face = masks[FACE_SKIN];
    const a = body.getAsFloat32Array(), b = face.getAsFloat32Array();
    const p = new Float32Array(a.length);
    for (let i = 0; i < a.length; i++) p[i] = Math.min(1, a[i] + b[i]);
    fillHoles(p, body.width, body.height);
    if (body.width !== frame.width || body.height !== frame.height) {
      out = resize(p, body.width, body.height, frame.width, frame.height);
    } else out = p;
  });
  return out;
}

/**
 * Existing tattoos (and shadows, freckles) can read as "not skin". Anything not-skin that's completely
 * surrounded by skin is skin really, so fill those holes: whatever background can't reach from the frame edge.
 */
function fillHoles(p: Float32Array, w: number, h: number) {
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  const push = (i: number) => { if (!seen[i] && p[i] < 0.5) { seen[i] = 1; stack.push(i); } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % w;
    if (x > 0) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (i >= w) push(i - w);
    if (i < (h - 1) * w) push(i + w);
  }
  for (let i = 0; i < p.length; i++) if (!seen[i] && p[i] < 0.5) p[i] = 1;
}

function resize(src: Float32Array, sw: number, sh: number, dw: number, dh: number) {
  const out = new Float32Array(dw * dh);
  for (let y = 0; y < dh; y++) {
    const fy = Math.max(0, Math.min(sh - 1.001, ((y + 0.5) * sh) / dh - 0.5));
    const y0 = Math.floor(fy), ty = fy - y0;
    for (let x = 0; x < dw; x++) {
      const fx = Math.max(0, Math.min(sw - 1.001, ((x + 0.5) * sw) / dw - 0.5));
      const x0 = Math.floor(fx), tx = fx - x0;
      const i = y0 * sw + x0;
      const top = src[i] + (src[i + 1] - src[i]) * tx, bot = src[i + sw] + (src[i + sw + 1] - src[i + sw]) * tx;
      out[y * dw + x] = top + (bot - top) * ty;
    }
  }
  return out;
}
