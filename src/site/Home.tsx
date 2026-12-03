import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ABOUT, ARTIST, BOTTOMLESS, FLASH, PRINTS } from '../content/site';
import { api } from '../lib/api';
import { useLoad } from '../lib/useLoad';
import Lightbox from './Lightbox';
import Reviews from './Reviews';
import { bookLabel } from './SiteLayout';
import Sprig from './Sprig';

export default function Home() {
  const { data: settings } = useLoad(() => api.getSettings(), []);
  const { data: work } = useLoad(() => api.listPortfolio(), []);
  const [lb, setLb] = useState<number | null>(null);
  const starred = (work ?? []).filter((w) => w.featured);
  // The grid is 4 wide with a 2x2 lead photo, so 9 or 5 photos fill it with no gaps.
  const featured = starred.slice(0, starred.length >= 9 ? 9 : starred.length >= 5 ? 5 : starred.length);
  const hero = featured.slice(0, 3);
  const mode = settings?.books_mode;

  return (
    <main>
      {/* ---------- hero */}
      <section className="hero-home">
        <div className="hero-copy">
          {mode && (
            <p className={`status-pill ${mode}`}>
              <span className="dot" />
              {mode === 'waitlist' ? 'On maternity leave · waiting list open' : mode === 'open' ? 'Taking bookings now' : 'Books closed for now'}
            </p>
          )}
          <h1 className="hero-title">
            <span className="line">Fine line</span>
            <span className="line">tattoos with</span>
            <span className="line"><em className="script">a lot</em> of heart</span>
          </h1>
          <p className="hero-lede">
            I'm {ARTIST.firstName}, a tattoo artist at {ARTIST.studio} in {ARTIST.area}. Florals, ornamental pieces,
            little patchwork bits and anything you can dream up.
          </p>
          <div className="btn-row">
            {mode !== 'closed' && <Link className="btn btn-primary btn-lg" to="/book">{bookLabel(mode)}</Link>}
            <Link className="btn btn-lg" to="/work">See my work</Link>
          </div>
        </div>
        <div className="hero-art" aria-hidden={hero.length === 0}>
          <Sprig className="hero-sprig" />
          {hero.map((w, i) => (
            <button key={w.id} className={`hero-card c${i}`} onClick={() => setLb(featured.indexOf(w))} aria-label={`Open ${w.caption}`}>
              <img src={w.url} alt={w.caption} loading={i === 0 ? 'eager' : 'lazy'} />
            </button>
          ))}
        </div>
      </section>

      {mode === 'waitlist' && settings && (
        <section className="band reveal">
          <div className="band-inner">
            <h2>Waiting list</h2>
            <p>{settings.waitlist_message}</p>
            <Link className="link-arrow" to="/book">Join the waiting list →</Link>
          </div>
        </section>
      )}

      {/* ---------- featured work */}
      <section className="section">
        <div className="section-head reveal">
          <h2>Recent work</h2>
          <Link className="link-arrow" to="/work">All work →</Link>
        </div>
        <div className="feature-grid">
          {featured.map((w, i) => (
            <button key={w.id} className={`tile reveal t${i}`} style={{ transitionDelay: `${(i % 4) * 60}ms` }} onClick={() => setLb(i)}>
              <img src={w.url} alt={w.caption} loading="lazy" />
              <span className="tile-cap">{w.caption}</span>
            </button>
          ))}
        </div>
      </section>

      {/* ---------- bottomless */}
      <section className="section">
        <div className="bottomless reveal">
          <div className="bl-copy">
            <p className="kicker">My favourite kind of session</p>
            <h2>Bottomless tattoos</h2>
            <p>Book a block of time and get as many tattoos as we can fit in. Bring a list of ideas, pick from my flash, or mix both. Perfect for a patchwork.</p>
            <Link className="btn btn-primary" to="/book?type=bottomless">Ask for a bottomless session</Link>
          </div>
          <ol className="bl-tiers">
            {BOTTOMLESS.map((t) => (
              <li key={t.hours}>
                <span className="bl-hours">{t.hours} hour{t.hours > 1 ? 's' : ''}</span>
                <span className="bl-dots" aria-hidden>
                  {Array.from({ length: Number(t.tattoos.split('-')[1]) }, (_, i) => <i key={i} className={i < Number(t.tattoos.split('-')[0]) ? 'on' : ''} />)}
                </span>
                <span className="bl-count">{t.tattoos} tattoos</span>
                <b className="bl-price">£{t.price}</b>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------- reviews */}
      <section className="section">
        <div className="section-head reveal">
          <h2>Kind words</h2>
          <a className="link-arrow" href={`https://instagram.com/${ARTIST.instagram}`} target="_blank" rel="noreferrer">From my Instagram ↗</a>
        </div>
        <Reviews />
      </section>

      {/* ---------- about teaser */}
      <section className="section about-teaser">
        <Sprig className="about-sprig" flip />
        <div className="reveal">
          <p className="kicker">Hi, I'm {ARTIST.firstName} <span className="muted">({ARTIST.pronounce})</span></p>
          <p className="big-quote">{ABOUT[2]}</p>
          <Link className="link-arrow" to="/about">More about me →</Link>
        </div>
      </section>

      {/* ---------- how booking works */}
      <section className="section">
        <div className="section-head reveal"><h2>How booking works</h2></div>
        <ol className="how">
          {[
            ['Tell me your idea', 'Fill in the form with as much detail as you can, plus any reference photos.'],
            ['I plan it properly', "I work out how long it'll take, so you get a slot long enough to do it right."],
            ['Secure your date', 'Pay a small deposit. It comes off the price on the day.'],
            ['Tattoo day', 'Arrive 5 minutes early, bring snacks, and we have a chat while we work.'],
          ].map(([t, b], i) => (
            <li key={t} className="reveal" style={{ transitionDelay: `${i * 80}ms` }}>
              <span className="how-n">{i + 1}</span>
              <h3>{t}</h3>
              <p>{b}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------- flash + prints */}
      <section className="section duo">
        <div className="card-soft reveal">
          <p className="kicker">Ready to go</p>
          <h3>Flash designs</h3>
          <p>Pick from my flash sheet, or bring a friend for matching tattoos. Set designs and sizes.</p>
          <p className="price-row">{FLASH.map((f) => <span key={f.n}>{f.n}× <b>£{f.price}</b></span>)}</p>
          <div className="btn-row gap-lg">
            <Link className="link-arrow" to="/try-on">Try one on with your camera →</Link>
            <Link className="link-arrow" to="/book?type=flash">Ask about flash →</Link>
          </div>
        </div>
        <div className="card-soft reveal">
          <p className="kicker">Not a tattoo</p>
          <h3>{PRINTS.title}</h3>
          <p>{PRINTS.body}</p>
          <p className="price-row"><b>{PRINTS.price}</b></p>
          <a className="link-arrow" href={`https://instagram.com/${ARTIST.instagram}`} target="_blank" rel="noreferrer">Message me on Instagram →</a>
        </div>
      </section>

      {/* ---------- visit */}
      <section className="section visit reveal">
        <div>
          <p className="kicker">Find me</p>
          <h2>{ARTIST.studio}</h2>
          <p className="muted">{ARTIST.area}, {ARTIST.postcode}</p>
        </div>
        <div className="btn-row">
          <a className="btn" href={ARTIST.mapsUrl} target="_blank" rel="noreferrer">Directions</a>
          {mode !== 'closed' && <Link className="btn btn-primary" to="/book">{bookLabel(mode)}</Link>}
        </div>
      </section>

      {lb != null && <Lightbox items={featured} index={lb} onIndex={setLb} onClose={() => setLb(null)} />}
    </main>
  );
}
