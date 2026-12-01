import { useRef } from 'react';
import { REVIEWS } from '../content/site';

export default function Reviews() {
  const track = useRef<HTMLDivElement>(null);
  const scroll = (d: number) => {
    const el = track.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>('.review');
    el.scrollBy({ left: d * ((card?.offsetWidth ?? 320) + 16), behavior: 'smooth' });
  };

  return (
    <div className="reviews reveal">
      <div className="reviews-track" ref={track} tabIndex={0} aria-label="Reviews">
        {REVIEWS.map((r, i) => (
          <figure key={i} className={`review r${i % 3}`}>
            <span className="review-mark" aria-hidden>“</span>
            <blockquote>{r.text}</blockquote>
            <figcaption>
              <b>{r.who}</b>
              {r.kind && <span className="tag sage">{r.kind}</span>}
            </figcaption>
          </figure>
        ))}
      </div>
      <div className="reviews-nav">
        <button className="round" onClick={() => scroll(-1)} aria-label="Previous reviews">‹</button>
        <button className="round" onClick={() => scroll(1)} aria-label="More reviews">›</button>
      </div>
    </div>
  );
}
