import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ARTIST } from '../content/site';
import { api } from '../lib/api';
import { STYLES, type Style } from '../lib/types';
import { useLoad } from '../lib/useLoad';
import Lightbox from './Lightbox';

export default function Work() {
  const { data } = useLoad(() => api.listPortfolio(), []);
  const [style, setStyle] = useState<Style | 'all'>('all');
  const [lb, setLb] = useState<number | null>(null);
  const items = useMemo(() => (data ?? []).filter((w) => style === 'all' || w.style === style), [data, style]);

  return (
    <main className="page-wide">
      <header className="page-head reveal">
        <h1>Work</h1>
        <p className="lede">A selection of healed and fresh pieces. Tap any photo to see it bigger. There's loads more on my <a href={`https://instagram.com/${ARTIST.instagram}`} target="_blank" rel="noreferrer">Instagram</a>.</p>
      </header>

      <div className="chips" role="tablist" aria-label="Filter by style">
        {[{ value: 'all' as const, label: 'Everything' }, ...STYLES].map((s) => {
          const n = s.value === 'all' ? data?.length : data?.filter((w) => w.style === s.value).length;
          return (
            <button key={s.value} role="tab" aria-selected={style === s.value} className={`chip ${style === s.value ? 'on' : ''}`} onClick={() => setStyle(s.value)}>
              {s.label} <span className="muted">{n ?? ''}</span>
            </button>
          );
        })}
      </div>

      <div className="masonry" key={style}>
        {items.map((w, i) => (
          <button key={w.id} className="m-item reveal" style={{ transitionDelay: `${(i % 6) * 40}ms` }} onClick={() => setLb(i)}>
            <img src={w.url} alt={w.caption} loading="lazy" />
            <span className="tile-cap">{w.caption}</span>
          </button>
        ))}
      </div>
      {data && items.length === 0 && <p className="muted">Nothing in this style yet.</p>}

      <section className="cta-strip reveal">
        <h2>Like what you see?</h2>
        <Link className="btn btn-primary btn-lg" to="/book">Tell me your idea</Link>
      </section>

      {lb != null && <Lightbox items={items} index={lb} onIndex={setLb} onClose={() => setLb(null)} />}
    </main>
  );
}
