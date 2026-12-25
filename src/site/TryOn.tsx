import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SAMPLE_FLASH } from '../content/site';
import { api } from '../lib/api';
import { setTryOnHandoff } from '../lib/tryOnHandoff';
import { compose, composeLayer, inkFilter, inkify, loadImage, preparePhoto, renderInk, type Placement } from '../lib/tryOn';
import { useLoad } from '../lib/useLoad';
import { loadSkinSegmenter, skinProbability } from '../lib/skinSegmenter';
import { findLimb, wrapGrid, type Limb, type Pt } from '../lib/limbWrap';
import { growSkin } from '../lib/skinGrow';
import { drawMesh } from '../lib/meshWarp';
import { MeshGL } from '../lib/meshGL';

interface Chosen { url: string; name: string; isFlash: boolean }
type SkinMap = { mask: Float32Array; w: number; h: number; picture: HTMLCanvasElement; pixels: ImageData; unsure: boolean };

/** A skin map as a soft-edged picture, for cutting the ink off where the skin ends. */
function maskPicture(mask: Float32Array, w: number, h: number) {
  const mc = document.createElement('canvas');
  mc.width = w; mc.height = h;
  const mctx = mc.getContext('2d')!;
  const id = mctx.createImageData(w, h);
  for (let i = 0, j = 3; i < mask.length; i++, j += 4) id.data[j] = Math.max(0, Math.min(255, (mask[i] - 0.3) * 640));
  mctx.putImageData(id, 0, 0);
  return mc;
}

const START: Placement = { x: 0.5, y: 0.5, w: 0.36, rot: 0 };
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export default function TryOn() {
  const navigate = useNavigate();
  const { data: flash } = useLoad(() => api.listFlash(), []);
  const { data: settings } = useLoad(() => api.getSettings(), []);
  const designs = flash?.length ? flash : SAMPLE_FLASH;
  const samples = !!flash && flash.length === 0;

  const [chosen, setChosen] = useState<Chosen | null>(null);
  const [removeWhite, setRemoveWhite] = useState(true);
  const [ink, setInk] = useState<string | null>(null);
  const [place, setPlace] = useState<Placement>(START);
  const [curve, setCurve] = useState(1); // how round the wrap is: 1 follows the limb's real shape
  const [inkImg, setInkImg] = useState<HTMLImageElement | null>(null);
  const inkCanvas = useRef<HTMLCanvasElement>(null);
  const [frozen, setPhoto] = useState<string | null>(null);
  const [aspect, setAspect] = useState(3 / 4);
  const [touch] = useState(() => window.matchMedia('(pointer: coarse)').matches);
  const [hint, setHint] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  // Once the skin is found, the design is wrapped round the limb and drawn on a stage-size layer instead.
  const layerRef = useRef<HTMLCanvasElement>(null);
  const glRef = useRef<MeshGL | null | undefined>(undefined);
  const limbRef = useRef<Limb | null>(null);
  const picRef = useRef<HTMLCanvasElement | null>(null);
  const grownRef = useRef<{ mask: Float32Array; picture: HTMLCanvasElement } | null>(null);
  const [skin, setSkin] = useState<SkinMap | 'loading' | 'failed' | null>(null);
  const [onSkin, setOnSkin] = useState(true);
  const [warped, setWarped] = useState(false);
  const warpedRef = useRef(false);
  const showWarp = (on: boolean) => { if (warpedRef.current !== on) { warpedRef.current = on; setWarped(on); } };

  const stageRef = useRef<HTMLDivElement>(null);
  const pickRef = useRef<HTMLElement>(null);
  const uploadUrl = useRef<string | null>(null);

  useEffect(() => () => { if (uploadUrl.current) URL.revokeObjectURL(uploadUrl.current); }, []);

  // ---------- design
  useEffect(() => {
    if (!chosen) return;
    let alive = true;
    setInk(null);
    inkify(chosen.url, chosen.isFlash ? 'auto' : removeWhite)
      .then((u) => { if (alive) setInk(u); })
      .catch(() => { if (alive) setInk(chosen.url); });
    return () => { alive = false; };
  }, [chosen, removeWhite]);

  function choose(c: Chosen) {
    setChosen(c);
    setPlace(START);
    setMsg('');
    requestAnimationFrame(() => stageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  }

  useEffect(() => {
    if (!ink) { setInkImg(null); return; }
    let alive = true;
    loadImage(ink).then((img) => { if (alive) setInkImg(img); }).catch(() => undefined);
    return () => { alive = false; };
  }, [ink]);
  useEffect(() => {
    if (inkImg && inkCanvas.current) renderInk(inkImg, 0, inkCanvas.current); // flat: the wrap is done on the photo
  }, [inkImg, frozen]); // the canvas only exists once there's a photo

  // ---------- gestures: one finger moves, two fingers resize and turn
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  function onDown(e: React.PointerEvent) {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setHint(false);
  }
  function onMove(e: React.PointerEvent) {
    const pts = pointers.current;
    const prev = pts.get(e.pointerId);
    const stage = stageRef.current;
    if (!prev || !stage) return;
    const { width, height } = stage.getBoundingClientRect();
    const before = [...pts.values()];
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const after = [...pts.values()];

    if (after.length === 1) {
      const dx = (e.clientX - prev.x) / width;
      const dy = (e.clientY - prev.y) / height;
      setPlace((p) => ({ ...p, x: clamp(p.x + dx, 0, 1), y: clamp(p.y + dy, 0, 1) }));
      return;
    }
    const [a0, b0] = before;
    const [a1, b1] = after;
    const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(b.x - a.x, b.y - a.y);
    const ang = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.atan2(b.y - a.y, b.x - a.x);
    const ratio = dist(a1, b1) / Math.max(1, dist(a0, b0));
    let turn = ((ang(a1, b1) - ang(a0, b0)) * 180) / Math.PI;
    if (turn > 180) turn -= 360;
    if (turn < -180) turn += 360;
    const cx = ((a1.x + b1.x) - (a0.x + b0.x)) / 2 / width;
    const cy = ((a1.y + b1.y) - (a0.y + b0.y)) / 2 / height;
    setPlace((p) => ({
      x: clamp(p.x + cx, 0, 1),
      y: clamp(p.y + cy, 0, 1),
      w: clamp(p.w * ratio, 0.05, 1.4),
      rot: ((p.rot + turn + 540) % 360) - 180,
    }));
  }
  function onUp(e: React.PointerEvent) { pointers.current.delete(e.pointerId); }

  // ---------- photo, save, send
  function stageSize() {
    const r = stageRef.current!.getBoundingClientRect();
    return { w: r.width, h: r.height };
  }
  async function usePhoto(file: File) {
    const url = URL.createObjectURL(file);
    setMsg('');
    try {
      const shot = await preparePhoto(url);
      setPhoto(shot.url);
      setAspect(shot.w / shot.h);
      setPlace(START);
      setHint(true);
    } catch {
      setMsg("Sorry, I couldn't open that photo. Try a different one.");
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  async function picture(): Promise<File | null> {
    if (!frozen || !inkImg || !inkCanvas.current) { setMsg('Add a photo of the spot first.'); return null; }
    const bg = frozen;
    const blob = warpedRef.current && layerRef.current
      ? await composeLayer(bg, layerRef.current, stageSize().w)
      : await compose(bg, inkCanvas.current, place, stageSize().w);
    return new File([blob], 'tattoo-try-on.jpg', { type: 'image/jpeg' });
  }
  async function save() {
    setBusy(true);
    setMsg('');
    try {
      const file = await picture();
      if (!file) return;
      if (touch && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Tattoo try-on' }).catch(() => undefined);
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(file);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      }
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Could not save the picture');
    } finally {
      setBusy(false);
    }
  }
  async function send() {
    setBusy(true);
    try {
      const file = await picture();
      if (!file || !chosen) return;
      setTryOnHandoff({ file, designName: chosen.name, isFlash: chosen.isFlash });
      navigate('/book');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  // ---------- wrap round the limb, on the still photo
  // Find the skin in the photo once, then wrap the design onto the limb under it whenever it moves.
  useEffect(() => {
    limbRef.current = null; picRef.current = null; grownRef.current = null;
    if (!frozen) { setSkin(null); return; }
    let alive = true;
    setSkin('loading');
    (async () => {
      try {
        const [seg, img] = await Promise.all([loadSkinSegmenter(), loadImage(frozen)]);
        const s = Math.min(1, 480 / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * s);
        c.height = Math.round(img.naturalHeight * s);
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
        const mask = skinProbability(seg, c, performance.now());
        if (!alive) return;
        if (!mask) { setSkin('failed'); return; }
        let found = 0;
        for (let i = 0; i < mask.length; i++) if (mask[i] > 0.5) found++;
        const pixels = c.getContext('2d')!.getImageData(0, 0, c.width, c.height);
        // The model sometimes barely sees a close-up limb (a calf on a plain wall): then use the backup finder too.
        setSkin({ mask, w: c.width, h: c.height, picture: maskPicture(mask, c.width, c.height), pixels, unsure: found < mask.length * 0.08 });
      } catch {
        if (alive) setSkin('failed');
      }
    })();
    return () => { alive = false; };
  }, [frozen]);

  useEffect(() => {
    const layer = layerRef.current, stage = stageRef.current, design = inkCanvas.current;
    if (!frozen || !skin || typeof skin === 'string' || !layer || !stage || !design || !design.width || !inkImg) { showWarp(false); return; }
    const { mask, w, h, picture: maskPic } = skin;
    const centre = { x: place.x * w, y: place.y * h };
    // On skin: measure the limb right here. Dragged off the edge: keep the last limb and roll round the back.
    let here = findLimb(mask, w, h, centre);
    let pic = maskPic;
    if (!here && skin.unsure) {
      let g = grownRef.current;
      const inside = g && g.mask[Math.round(centre.y) * w + Math.round(centre.x)] > 0.5;
      if (!inside) {
        const m = growSkin(skin.pixels, centre.x, centre.y);
        g = m ? { mask: m, picture: maskPicture(m, w, h) } : null;
        if (g) grownRef.current = g;
      }
      if (g) { here = findLimb(g.mask, w, h, centre); if (here) pic = g.picture; }
    }
    if (here) { limbRef.current = here; picRef.current = pic; }
    const limb = here ?? limbRef.current;
    if (!here && picRef.current) pic = picRef.current;
    const near = limb && Math.abs((centre.x - limb.p0.x) * limb.C.x + (centre.y - limb.p0.y) * limb.C.y) < 3 * limb.rad[-limb.from];
    setOnSkin(!!(limb && near));
    if (!limb || !near) { showWarp(false); return; }
    const COLS = 32, ROWS = 32;
    const dw = place.w * w, dh = (dw * design.height) / design.width;
    const { dst, alpha } = wrapGrid(limb, centre, dw, dh, place.rot, curve, COLS, ROWS);
    const sw = stage.clientWidth, sh = stage.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const lw = Math.round(sw * dpr), lh = Math.round(sh * dpr);
    if (layer.width !== lw || layer.height !== lh) { layer.width = lw; layer.height = lh; }
    const fx = lw / w, fy = lh / h;
    const out = dst.map((p) => ({ x: p.x * fx, y: p.y * fy }));
    const src: Pt[] = [];
    for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= COLS; i++) src.push({ x: (i / COLS) * design.width, y: (j / ROWS) * design.height });
    const lc = layer.getContext('2d')!;
    lc.setTransform(1, 0, 0, 1, 0, 0);
    lc.globalCompositeOperation = 'source-over';
    lc.clearRect(0, 0, lw, lh);
    if (glRef.current === undefined) glRef.current = MeshGL.create();
    if (glRef.current) {
      glRef.current.draw(design, src, out, alpha, COLS, ROWS, lw, lh);
      lc.drawImage(glRef.current.canvas, 0, 0);
    } else drawMesh(lc, design, src, out, alpha, COLS, ROWS);
    lc.globalCompositeOperation = 'destination-in';
    lc.imageSmoothingEnabled = true;
    lc.drawImage(pic, 0, 0, lw, lh);
    lc.globalCompositeOperation = 'source-over';
    showWarp(true);
  }, [skin, place, curve, inkImg, frozen]); // eslint-disable-line react-hooks/exhaustive-deps
  const booksOpen = settings && settings.books_mode !== 'closed';

  // Start fetching the skin finder while they're picking or taking the photo.
  const warmUp = () => { loadSkinSegmenter().catch(() => undefined); };
  const onPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (f) usePhoto(f);
  };
  // "Take a photo" opens the phone's own camera app, so it's only offered on touch devices.
  const photoButtons = (first: boolean) => (
    <>
      {touch && (
        <label className={`btn to-photo ${first ? 'btn-primary' : ''}`}>
          <input type="file" accept="image/*" capture="environment" onClick={warmUp} onChange={onPhoto} />
          {first ? 'Take a photo' : 'Retake photo'}
        </label>
      )}
      <label className={`btn to-photo ${first && !touch ? 'btn-primary' : ''}`}>
        <input type="file" accept="image/*" onClick={warmUp} onChange={onPhoto} />
        {first ? 'Choose a photo' : 'Use a different photo'}
      </label>
    </>
  );

  return (
    <main className="page-narrow tryon">
      <header className="page-head">
        <p className="kicker">Try it on</p>
        <h1>See it on you</h1>
        <p className="lede">
          Pick one of my flash designs or upload your own idea, then add a photo of the spot and put it on.
          Move it, resize it and turn it to see how it sits.
        </p>
      </header>

      <section ref={pickRef} aria-labelledby="pick-h">
        <h2 id="pick-h" className="to-h"><span className="to-n">1</span>Choose a design</h2>
        <div className="to-designs">
          {designs.map((d) => (
            <button key={d.id} type="button" className={`to-design ${chosen?.url === d.url ? 'on' : ''}`}
              aria-pressed={chosen?.url === d.url} onClick={() => choose({ url: d.url, name: d.name, isFlash: true })}>
              <img src={d.url} alt="" loading="lazy" />
              <span>{d.name}</span>
            </button>
          ))}
          <label className={`to-design upload ${chosen && !chosen.isFlash ? 'on' : ''}`}>
            <input type="file" accept="image/*" onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              if (uploadUrl.current) URL.revokeObjectURL(uploadUrl.current);
              uploadUrl.current = URL.createObjectURL(f);
              setRemoveWhite(true);
              choose({ url: uploadUrl.current, name: 'my own design', isFlash: false });
            }} />
            <span className="to-plus" aria-hidden>＋</span>
            <span>Your own design</span>
          </label>
        </div>
        {samples && <p className="muted small">My flash sheet is coming soon. For now these are simple sample shapes so you can try it out.</p>}
      </section>

      {chosen && (
        <section className="to-try" aria-labelledby="try-h">
          <h2 id="try-h" className="to-h"><span className="to-n">2</span>Put it on</h2>

          <div ref={stageRef} className={`to-stage ${frozen ? '' : 'empty'}`}
            style={frozen ? { height: 'auto', margin: '0 auto', aspectRatio: String(aspect), maxWidth: `calc(76vh * ${aspect})` } : undefined}
            {...(frozen ? { onPointerDown: onDown, onPointerMove: onMove, onPointerUp: onUp, onPointerCancel: onUp } : {})}>
            {frozen
              ? <img className="to-bg" src={frozen} alt="Your photo" draggable={false} />
              : (
                <div className="to-empty">
                  <p>Add a photo of where you'd like it. Get the whole width of your arm or leg in, with a bit of background either side.</p>
                  <div className="to-actions">{photoButtons(true)}</div>
                </div>
              )}

            {frozen && ink && (
              <canvas ref={inkCanvas} className="to-ink" aria-hidden
                style={{
                  left: `${place.x * 100}%`, top: `${place.y * 100}%`, width: `${place.w * 100}%`,
                  transform: `translate(-50%, -50%) rotate(${place.rot}deg)`, visibility: inkImg && !warped ? 'visible' : 'hidden', filter: inkFilter(),
                }} />
            )}
            {frozen && ink && <canvas ref={layerRef} className="to-layer" aria-hidden style={{ visibility: warped ? 'visible' : 'hidden', filter: inkFilter() }} />}

            {frozen && ink && skin && typeof skin !== 'string' && !onSkin && <p className="to-hint wrap">Drag it onto skin and it'll wrap round you</p>}
            {frozen && ink && skin === 'failed' && <p className="to-hint wrap">I couldn't find the skin in this photo, so it's shown flat</p>}
            {frozen && ink && skin === 'loading' && <span className="to-follow"><span className="dot" aria-hidden />Fitting it to your skin…</span>}
            {frozen && ink && warped && hint && <span className="to-follow on"><span className="dot" aria-hidden />{touch ? 'Drag to move, pinch to resize' : 'Drag to move'}</span>}
          </div>

          {frozen && <div className="to-sliders">
            <label>Size
              <input type="range" min={0.05} max={1.2} step={0.01} value={place.w}
                onChange={(e) => { setPlace((p) => ({ ...p, w: Number(e.target.value) })); }} />
            </label>
            <label>Turn
              <input type="range" min={-180} max={180} step={1} value={Math.round(place.rot)}
                onChange={(e) => { setPlace((p) => ({ ...p, rot: Number(e.target.value) })); }} />
            </label>
            <label>Wrap
              <input type="range" min={0} max={1} step={0.01} value={curve} onChange={(e) => setCurve(Number(e.target.value))} />
            </label>
          </div>}
          {!chosen.isFlash && (
            <label className="check"><input type="checkbox" checked={removeWhite} onChange={(e) => setRemoveWhite(e.target.checked)} /> Remove white background</label>
          )}

          {frozen && <div className="to-actions">
            {photoButtons(false)}
            <button type="button" className="btn" disabled={busy || !ink} onClick={save}>Save picture</button>
            {booksOpen && (
              <button type="button" className="btn btn-primary" disabled={busy || !ink} onClick={send}>
                {settings.books_mode === 'waitlist' ? 'Add to my waiting list form' : 'Add to my enquiry'} →
              </button>
            )}
          </div>}
          {msg && <p className="error">{msg}</p>}
          <p className="muted small to-note">
            Just a rough preview to see how it might look. I'll draw and size your actual tattoo with you.
            Your photo stays on your device. Nothing is sent to me unless you add it to your form.
          </p>
          <button type="button" className="link small" onClick={() => pickRef.current?.scrollIntoView({ behavior: 'smooth' })}>↑ Choose a different design</button>
        </section>
      )}
    </main>
  );
}

