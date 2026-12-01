import { Link } from 'react-router-dom';
import { ABOUT, ARTIST } from '../content/site';
import { api } from '../lib/api';
import { useLoad } from '../lib/useLoad';
import Sprig from './Sprig';

const FACTS = [
  ['Tattooing since', 'June 2024'],
  ['Licensed', 'February 2025'],
  ['Studied', 'Illustration at university'],
  ['Studio', 'Skinjase, Stoke-on-Trent'],
];

export default function About() {
  const { data: work } = useLoad(() => api.listPortfolio(), []);
  const pics = (work ?? []).filter((w) => w.featured).slice(3, 6);

  return (
    <main className="page-wide about">
      <header className="page-head reveal">
        <p className="kicker">About</p>
        <h1>Hi, I'm {ARTIST.firstName}</h1>
        <p className="lede">It's pronounced <b>{ARTIST.pronounce}</b>.</p>
      </header>

      <div className="about-grid">
        <div className="about-text">
          {ABOUT.map((p, i) => <p key={i} className={`reveal ${i === 0 ? 'first' : ''}`}>{p}</p>)}
          <p className="signature reveal">Mica</p>
        </div>
        <aside className="about-side">
          <dl className="fact-list reveal">
            {FACTS.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
          <div className="about-pics">
            <Sprig className="about-side-sprig" />
            {pics.map((p, i) => <img key={p.id} className={`reveal ap${i}`} src={p.url} alt={p.caption} loading="lazy" />)}
          </div>
        </aside>
      </div>

      <section className="cta-strip reveal">
        <h2>Let's make something together</h2>
        <div className="btn-row">
          <Link className="btn btn-primary btn-lg" to="/book">Tell me your idea</Link>
          <Link className="btn btn-lg" to="/work">See my work</Link>
        </div>
      </section>
    </main>
  );
}
