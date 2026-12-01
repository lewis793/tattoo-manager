import { useEffect, useRef } from 'react';
import type { PortfolioItem } from '../lib/types';
import { ARTIST } from '../content/site';

export default function Lightbox({ items, index, onIndex, onClose }: {
  items: PortfolioItem[]; index: number; onIndex: (i: number) => void; onClose: () => void;
}) {
  const item = items[index];
  const touch = useRef<number | null>(null);
  const go = (d: number) => onIndex((index + d + items.length) % items.length);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', key); document.body.style.overflow = ''; };
  });

  if (!item) return null;
  return (
    <div className="lb" role="dialog" aria-modal="true" aria-label={item.caption}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (touch.current == null) return;
        const dx = e.changedTouches[0].clientX - touch.current;
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        touch.current = null;
      }}>
      <button className="lb-close" onClick={onClose} aria-label="Close">×</button>
      <button className="lb-nav prev" onClick={() => go(-1)} aria-label="Previous">‹</button>
      <figure key={item.id}>
        <img src={item.url} alt={item.caption} />
        <figcaption>
          <span>{item.caption}</span>
          <span className="lb-count">{index + 1} / {items.length}</span>
          <a href={`https://instagram.com/${ARTIST.instagram}`} target="_blank" rel="noreferrer">More on Instagram ↗</a>
        </figcaption>
      </figure>
      <button className="lb-nav next" onClick={() => go(1)} aria-label="Next">›</button>
    </div>
  );
}
