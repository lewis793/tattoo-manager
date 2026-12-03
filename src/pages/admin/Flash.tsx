import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import type { FlashDesign } from '../../lib/types';
import { useLoad } from '../../lib/useLoad';

export default function FlashAdmin() {
  const { data, error, reload } = useLoad(() => api.listFlash(), []);
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p className="muted">Loading…</p>;

  async function act(fn: () => Promise<void>, done?: string) {
    setBusy(true);
    try { await fn(); await reload(); if (done) setMsg(done); } catch (e) { setMsg(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  const move = (d: FlashDesign, dir: -1 | 1) => {
    const i = data.findIndex((x) => x.id === d.id);
    const other = data[i + dir];
    if (!other) return;
    act(async () => {
      await api.updateFlash(d.id, { position: other.position });
      await api.updateFlash(other.id, { position: d.position === other.position ? d.position - dir : d.position });
    });
  };

  return (
    <div className="pf-admin">
      <header className="board-head">
        <div>
          <h1>Flash</h1>
          <p className="needs"><span><b>{data.length}</b> designs clients can <Link to="/try-on" target="_blank">try on</Link></span></p>
        </div>
      </header>

      <form className="panel pf-upload flash-upload" onSubmit={(e) => { e.preventDefault(); if (file) act(async () => { await api.addFlash(file, name.trim() || 'Flash design'); setFile(null); setName(''); }, 'Added. It’s on the try-on page now.'); }}>
        <label className="photo-drop small">
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          <span>{file ? file.name : '＋ Choose a design'}</span>
        </label>
        <label>Name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Snake and peony" /></label>
        <button className="btn btn-primary" disabled={!file || busy}>{busy ? 'Saving…' : 'Add design'}</button>
      </form>
      {msg && <p className="muted small">{msg}</p>}
      <p className="muted small">
        Best: one design per image, black linework on a transparent or plain white background (a scan or a clean photo of the drawing works).
        White paper is made see-through automatically.
        {data.length === 0 && ' Until you add some, the try-on shows a few simple sample shapes.'}
      </p>

      <div className="pf-grid">
        {data.map((d, i) => (
          <figure key={d.id} className="pf-item flash-item">
            <img src={d.url} alt={d.name} loading="lazy" />
            <figcaption>
              <input aria-label="Name" defaultValue={d.name} onBlur={(e) => e.target.value !== d.name && act(() => api.updateFlash(d.id, { name: e.target.value }), 'Name saved')} />
              <div className="pf-actions">
                <button type="button" className="link" disabled={i === 0} onClick={() => move(d, -1)} aria-label="Move earlier">↑</button>
                <button type="button" className="link" disabled={i === data.length - 1} onClick={() => move(d, 1)} aria-label="Move later">↓</button>
                <button type="button" className="link danger" onClick={() => act(() => api.deleteFlash(d.id), 'Removed')}>Remove</button>
              </div>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
