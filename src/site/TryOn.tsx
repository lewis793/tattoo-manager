import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SAMPLE_FLASH } from '../content/site';
import { api } from '../lib/api';
import { setTryOnHandoff } from '../lib/tryOnHandoff';
import { compose, drawCover, grabBackground, inkFilter, inkify, loadImage, renderInk, type Placement } from '../lib/tryOn';
import { useLoad } from '../lib/useLoad';
import { angleOf, apply, grayFrom, scaleOf, SkinTracker } from '../lib/skinTracker';

interface Chosen { url: string; name: string; isFlash: boolean }
type CamState = 'off' | 'starting' | 'live' | 'blocked' | 'none';
type Hold = 'off' | 'holding' | 'weak' | 'lost' | 'nogrip';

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
  const [curve, setCurve] = useState(0.35);
  const [inkImg, setInkImg] = useState<HTMLImageElement | null>(null);
  const inkCanvas = useRef<HTMLCanvasElement>(null);
  const [cam, setCam] = useState<CamState>('off');
  const [mirror, setMirror] = useState(false);
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [canFlip, setCanFlip] = useState(false);
  const [frozen, setFrozen] = useState<string | null>(null);
  const [hint, setHint] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [hold, setHold] = useState<Hold>('off');
  const relock = useRef(false);
  const placeRef = useRef(place);
  placeRef.current = place;
  const edited = useRef(false); // the client moved/resized it by hand: grip the skin again where it is now

  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pickRef = useRef<HTMLElement>(null);
  const uploadUrl = useRef<string | null>(null);

  // ---------- camera
  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const startCamera = useCallback(async (face: 'environment' | 'user') => {
    stopCamera();
    if (!navigator.mediaDevices?.getUserMedia) { setCam('none'); return; }
    setCam('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: face }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });
      streamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      // Selfie and laptop cameras read more naturally mirrored; the back camera doesn't.
      setMirror(track?.getSettings().facingMode !== 'environment');
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setCam('live');
      const devices = await navigator.mediaDevices.enumerateDevices();
      setCanFlip(devices.filter((d) => d.kind === 'videoinput').length > 1);
    } catch (e) {
      setCam(e instanceof DOMException && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'blocked' : 'none');
    }
  }, [stopCamera]);

  useEffect(() => stopCamera, [stopCamera]);
  // The video element is swapped out while a frame is held, so reattach the stream when it comes back.
  useEffect(() => {
    const v = videoRef.current;
    if (v && streamRef.current && v.srcObject !== streamRef.current) {
      v.srcObject = streamRef.current;
      v.play().catch(() => undefined);
    }
  }, [frozen, cam]);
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
    if (cam !== 'live' && !frozen) startCamera(facing);
    requestAnimationFrame(() => stageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  }

  useEffect(() => {
    if (!ink) { setInkImg(null); return; }
    let alive = true;
    loadImage(ink).then((img) => { if (alive) setInkImg(img); }).catch(() => undefined);
    return () => { alive = false; };
  }, [ink]);
  useEffect(() => {
    if (inkImg && inkCanvas.current) renderInk(inkImg, curve, inkCanvas.current);
  }, [inkImg, curve]);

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
    edited.current = true;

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
  function onWheel(e: React.WheelEvent) {
    setHint(false);
    edited.current = true;
    setPlace((p) => ({ ...p, w: clamp(p.w * (e.deltaY < 0 ? 1.06 : 0.94), 0.05, 1.4) }));
  }

  // ---------- freeze, save, send
  function stageSize() {
    const r = stageRef.current!.getBoundingClientRect();
    return { w: r.width, h: r.height };
  }
  function freeze(): string | null {
    if (frozen) return frozen;
    const v = videoRef.current;
    if (!v || cam !== 'live' || !v.videoWidth) return null;
    const { w, h } = stageSize();
    const shot = grabBackground(v, w, h, mirror);
    setFrozen(shot);
    return shot;
  }
  async function usePhoto(file: File) {
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      const { w, h } = stageSize();
      setFrozen(grabBackground(img, w, h, false));
      stopCamera();
      setCam('off');
    } catch {
      setMsg("Sorry, I couldn't open that photo.");
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  async function picture(): Promise<File | null> {
    const bg = freeze();
    if (!bg || !inkImg || !inkCanvas.current) { setMsg('Point your camera at the spot first, or use a photo.'); return null; }
    const blob = await compose(bg, inkCanvas.current, place, stageSize().w);
    return new File([blob], 'tattoo-try-on.jpg', { type: 'image/jpeg' });
  }
  async function save() {
    setBusy(true);
    setMsg('');
    try {
      const file = await picture();
      if (!file) return;
      const touch = window.matchMedia('(pointer: coarse)').matches;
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
      stopCamera();
      navigate('/book');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  const live = cam === 'live' && !frozen;

  // ---------- hold in place: stick the design to the patch of skin under it
  const holding = hold !== 'off';
  useEffect(() => {
    if (!holding || !live) return;
    let stop = false;
    let raf = 0;
    let lastTime = -1;
    let base: Placement | null = null;
    let state: Hold = 'holding';
    const show = (h: Hold) => { if (h !== state) { state = h; setHold(h); } };
    const tracker = new SkinTracker();
    const proc = document.createElement('canvas');
    const ctx = proc.getContext('2d', { willReadFrequently: true })!;

    const tick = () => {
      if (stop) return;
      raf = requestAnimationFrame(tick);
      const v = videoRef.current;
      const stage = stageRef.current;
      if (!v || !stage || !v.videoWidth || v.currentTime === lastTime) return;
      if (pointers.current.size > 0) return; // they're moving it: their fingers win, then we grip again
      lastTime = v.currentTime;
      // Work on a small copy of exactly what the stage shows (same crop and mirroring).
      const sw = stage.clientWidth, sh = stage.clientHeight;
      const k = Math.min(1, 300 / sw);
      const pw = Math.round(sw * k), ph = Math.round(sh * k);
      if (proc.width !== pw || proc.height !== ph) { proc.width = pw; proc.height = ph; }
      drawCover(ctx, v, v.videoWidth, v.videoHeight, pw, ph, mirror);
      const frame = grayFrom(ctx.getImageData(0, 0, pw, ph));

      if (!base || relock.current || edited.current) {
        relock.current = false;
        edited.current = false;
        base = placeRef.current;
        const c = inkCanvas.current;
        const wpx = base.w * pw;
        const hpx = c && c.width ? (wpx * c.height) / c.width : wpx;
        const found = tracker.lock(frame, base.x * pw, base.y * ph, Math.max(30, 0.65 * Math.hypot(wpx, hpx)));
        show(found < 10 ? 'nogrip' : 'holding');
        return;
      }
      const { sim, grip } = tracker.update(frame);
      if (grip === 'lost') { show('lost'); return; }
      show(grip === 'weak' ? 'weak' : 'holding');
      const c = apply(sim, { x: base.x * pw, y: base.y * ph });
      setPlace({ x: c.x / pw, y: c.y / ph, w: base.w * scaleOf(sim), rot: ((base.rot + angleOf(sim) + 540) % 360) - 180 });
    };
    tick();
    return () => { stop = true; cancelAnimationFrame(raf); };
  }, [holding, live, mirror]); // eslint-disable-line react-hooks/exhaustive-deps
  const booksOpen = settings && settings.books_mode !== 'closed';

  return (
    <main className="page-narrow tryon">
      <header className="page-head">
        <p className="kicker">Try it on</p>
        <h1>See it on you</h1>
        <p className="lede">
          Pick one of my flash designs or upload your own idea, then point your camera at the spot.
          Move it around, make it bigger or smaller, and see how it sits.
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

          <div ref={stageRef} className={`to-stage ${frozen ? 'frozen' : ''}`}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onWheel={onWheel}>
            {frozen
              ? <img className="to-bg" src={frozen} alt="Your photo" draggable={false} />
              : <video ref={videoRef} className="to-bg" playsInline muted autoPlay style={mirror ? { transform: 'scaleX(-1)' } : undefined} />}

            {!frozen && cam !== 'live' && (
              <div className="to-cam-msg">
                {cam === 'starting' && <p>Opening your camera…</p>}
                {cam === 'blocked' && <p>Camera access is blocked. Allow it in your browser settings, or use a photo instead.</p>}
                {cam === 'none' && <p>I couldn't find a camera. You can use a photo instead.</p>}
                {cam === 'off' && <button type="button" className="btn btn-primary" onClick={() => startCamera(facing)}>Open camera</button>}
              </div>
            )}

            {ink && (
              <canvas ref={inkCanvas} className="to-ink" aria-hidden
                style={{
                  left: `${place.x * 100}%`, top: `${place.y * 100}%`, width: `${place.w * 100}%`,
                  transform: `translate(-50%, -50%) rotate(${place.rot}deg)`, visibility: inkImg ? 'visible' : 'hidden', filter: inkFilter(),
                }} />
            )}

            {hint && ink && <p className="to-hint">Drag to move · pinch to resize and turn · then Hold in place</p>}
            {hold === 'nogrip' && <p className="to-hint wrap">Not much detail to hold on to here. Get the edge of your arm or leg in shot, or more light.</p>}
            {hold === 'lost' && <p className="to-hint wrap">Lost track. Line it up again and tap Hold.</p>}
            {live && canFlip && (
              <button type="button" className="to-flip" aria-label="Switch camera"
                onClick={(e) => { e.stopPropagation(); const f = facing === 'user' ? 'environment' : 'user'; setFacing(f); startCamera(f); }}
                onPointerDown={(e) => e.stopPropagation()}>⟲</button>
            )}
            {frozen && <span className="to-badge">Still photo</span>}
            {live && ink && (
              <button type="button" className={`to-follow ${holding ? 'on' : ''} ${hold === 'lost' || hold === 'nogrip' ? 'lost' : ''}`}
                aria-pressed={holding}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  setHint(false);
                  if (hold === 'lost' || hold === 'nogrip') { relock.current = true; setHold('holding'); }
                  else setHold(holding ? 'off' : 'holding');
                }}>
                <span className="dot" aria-hidden />
                {hold === 'off' && 'Hold in place'}
                {hold === 'holding' && 'Holding · tap to let go'}
                {hold === 'weak' && 'Holding · keep it steady'}
                {(hold === 'lost' || hold === 'nogrip') && 'Lost it · tap to hold again'}
              </button>
            )}
          </div>

          <div className="to-sliders">
            <label>Size
              <input type="range" min={0.05} max={1.2} step={0.01} value={place.w}
                onChange={(e) => { edited.current = true; setPlace((p) => ({ ...p, w: Number(e.target.value) })); }} />
            </label>
            <label>Turn
              <input type="range" min={-180} max={180} step={1} value={Math.round(place.rot)}
                onChange={(e) => { edited.current = true; setPlace((p) => ({ ...p, rot: Number(e.target.value) })); }} />
            </label>
            <label>Curve
              <input type="range" min={0} max={1} step={0.01} value={curve} onChange={(e) => setCurve(Number(e.target.value))} />
            </label>
          </div>
          {!chosen.isFlash && (
            <label className="check"><input type="checkbox" checked={removeWhite} onChange={(e) => setRemoveWhite(e.target.checked)} /> Remove white background</label>
          )}

          <div className="to-actions">
            {frozen
              ? <button type="button" className="btn" onClick={() => { setFrozen(null); if (cam !== 'live') startCamera(facing); }}>Back to camera</button>
              : <button type="button" className="btn" disabled={!live} onClick={freeze}>Freeze frame</button>}
            <label className="btn ghost to-photo">
              <input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) usePhoto(f); }} />
              Use a photo
            </label>
            <button type="button" className="btn" disabled={busy || !ink} onClick={save}>Save picture</button>
            {booksOpen && (
              <button type="button" className="btn btn-primary" disabled={busy || !ink} onClick={send}>
                {settings.books_mode === 'waitlist' ? 'Add to my waiting list form' : 'Add to my enquiry'} →
              </button>
            )}
          </div>
          {msg && <p className="error">{msg}</p>}
          <p className="muted small to-note">
            Place it, then tap Hold in place and move around: it sticks to your skin. It holds best with the edge of your arm or leg in shot and slow, steady moves.
            Just a rough preview to see how it might look. I'll draw and size your actual tattoo with you.
            Your camera stays on your phone. Nothing is sent to me unless you add it to your form.
          </p>
          <button type="button" className="link small" onClick={() => pickRef.current?.scrollIntoView({ behavior: 'smooth' })}>↑ Choose a different design</button>
        </section>
      )}
    </main>
  );
}
