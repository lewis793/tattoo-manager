import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { ARTIST } from '../content/site';
import { api } from '../lib/api';
import { useLoad } from '../lib/useLoad';
import { useReveal } from './useReveal';

export function bookLabel(mode?: string) {
  return mode === 'waitlist' ? 'Join the waiting list' : mode === 'closed' ? 'Books closed' : 'Book a tattoo';
}

export default function SiteLayout() {
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { data: settings } = useLoad(() => api.getSettings(), []);
  useReveal(loc.pathname);

  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [loc.pathname]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  const links = [
    { to: '/work', label: 'Work' },
    { to: '/about', label: 'About' },
    { to: '/try-on', label: 'Try it on' },
    { to: '/info', label: 'Prices & info' },
  ];

  return (
    <div className="site">
      <header className={`top ${scrolled ? 'scrolled' : ''} ${open ? 'open' : ''}`}>
        <Link to="/" className="wordmark" aria-label={`${ARTIST.name}, home`}>
          <span className="wm-name">{ARTIST.name}</span>
          <span className="wm-sub">Tattoos · {ARTIST.area}</span>
        </Link>
        <nav className="top-links" aria-label="Main">
          {links.map((l) => <NavLink key={l.to} to={l.to}>{l.label}</NavLink>)}
          <NavLink to="/book" className="btn btn-primary btn-sm">{bookLabel(settings?.books_mode)}</NavLink>
        </nav>
        <button className="menu-btn" aria-expanded={open} aria-label="Menu" onClick={() => setOpen(!open)}>
          <span /><span />
        </button>
      </header>
      <div className={`sheet ${open ? 'open' : ''}`} aria-hidden={!open} {...(!open ? { inert: '' } : {})}>
        <nav aria-label="Mobile">
          <NavLink to="/" end>Home</NavLink>
          {links.map((l) => <NavLink key={l.to} to={l.to}>{l.label}</NavLink>)}
          <NavLink to="/book">{bookLabel(settings?.books_mode)}</NavLink>
        </nav>
        <a className="sheet-ig" href={`https://instagram.com/${ARTIST.instagram}`} target="_blank" rel="noreferrer">@{ARTIST.instagram}</a>
      </div>

      <Outlet />

      <footer className="foot">
        <div className="foot-inner">
          <div className="foot-brand">
            <p className="foot-name">{ARTIST.name}</p>
            <p className="muted">{ARTIST.tagline}</p>
          </div>
          <div>
            <p className="foot-h">Studio</p>
            <p>{ARTIST.studio}<br />{ARTIST.area} {ARTIST.postcode}</p>
            <a href={ARTIST.mapsUrl} target="_blank" rel="noreferrer">Directions ↗</a>
          </div>
          <div>
            <p className="foot-h">Elsewhere</p>
            <a href={`https://instagram.com/${ARTIST.instagram}`} target="_blank" rel="noreferrer">Instagram</a>
            <a href={ARTIST.linktree} target="_blank" rel="noreferrer">Linktree</a>
          </div>
          <div>
            <p className="foot-h">Booking</p>
            <Link to="/book">{bookLabel(settings?.books_mode)}</Link>
            <Link to="/info">Policies & aftercare</Link>
            <Link to="/admin" className="muted">Artist login</Link>
          </div>
        </div>
        <p className="foot-small muted">© {new Date().getFullYear()} {ARTIST.name}</p>
      </footer>
    </div>
  );
}
