import { useState } from 'react';
import { api } from '../../lib/api';
import { STYLES, type PortfolioItem, type Style } from '../../lib/types';
import { useLoad } from '../../lib/useLoad';

export default function PortfolioAdmin() {
  const { data, error, reload } = useLoad(() => api.listPortfolio(), []);
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState('');
  const [style, setStyle] = useState<Style>('floral');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p className="muted">Loading…</p>;

  async function act(fn: () => Promise<void>, done?: string) {
    setBusy(true);
    try { await fn(); await reload(); if (done) setMsg(done); } catch (e) { setMsg(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  const move = (p: PortfolioItem, dir: -1 | 1) => {
    const i = data.findIndex((x) => x.id === p.id);
    const other = data[i + dir];
    if (!other) return;
    act(async () => {
      await api.updatePortfolio(p.id, { position: other.position });
      await api.updatePortfolio(other.id, { position: p.position === other.position ? p.position - dir : p.position });
    });
  };
  const featured = data.filter((p) => p.featured).length;

  return (
    <div className="pf-admin">
      <header className="board-head">
        <div>
          <h1>Portfolio</h1>
          <p className="needs"><span><b>{data.length}</b> photos</span><span><b>{featured}</b> on the home page</span></p>
        </div>
      </header>

      <form className="panel pf-upload" onSubmit={(e) => { e.preventDefault(); if (file) act(async () => { await api.addPortfolio(file, caption, style); setFile(null); setCaption(''); }, 'Added to the top of your portfolio'); }}>
        <label className="photo-drop small">
          <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          <span>{file ? file.name : '＋ Choose a photo'}</span>
        </label>
        <label>Caption<input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="e.g. Peonies, upper arm" /></label>
        <label>Style
          <select value={style} onChange={(e) => setStyle(e.target.value as Style)}>
            {STYLES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </label>
        <button className="btn btn-primary" disabled={!file || busy}>{busy ? 'Saving…' : 'Add photo'}</button>
      </form>
      {msg && <p className="muted small">{msg}</p>}
      <p className="muted small">Starred photos show on the home page (the first 8). Use the arrows to change the order.</p>

      <div className="pf-grid">
        {data.map((p, i) => (
          <figure key={p.id} className={`pf-item ${p.featured ? 'featured' : ''}`}>
            <img src={p.url} alt={p.caption} loading="lazy" />
            <figcaption>
              <input aria-label="Caption" defaultValue={p.caption} onBlur={(e) => e.target.value !== p.caption && act(() => api.updatePortfolio(p.id, { caption: e.target.value }), 'Caption saved')} />
              <select aria-label="Style" value={p.style} onChange={(e) => act(() => api.updatePortfolio(p.id, { style: e.target.value as Style }))}>
                {STYLES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
              <div className="pf-actions">
                <button type="button" className={`star ${p.featured ? 'on' : ''}`} aria-pressed={p.featured} title="Show on home page"
                  onClick={() => act(() => api.updatePortfolio(p.id, { featured: !p.featured }))}>★</button>
                <button type="button" className="link" disabled={i === 0} onClick={() => move(p, -1)} aria-label="Move earlier">↑</button>
                <button type="button" className="link" disabled={i === data.length - 1} onClick={() => move(p, 1)} aria-label="Move later">↓</button>
                <button type="button" className="link danger" onClick={() => act(() => api.deletePortfolio(p.id), 'Removed')}>Remove</button>
              </div>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
