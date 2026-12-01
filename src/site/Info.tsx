import { Link } from 'react-router-dom';
import { BOTTOMLESS, FAQ, FLASH, POLICIES, PRINTS } from '../content/site';
import { api } from '../lib/api';
import { useLoad } from '../lib/useLoad';

export default function Info() {
  const { data: settings } = useLoad(() => api.getSettings(), []);

  return (
    <main className="page-narrow info">
      <header className="page-head reveal">
        <h1>Prices & info</h1>
        <p className="lede">Everything you need to know before your appointment.</p>
      </header>

      <nav className="toc reveal" aria-label="On this page">
        <a href="#prices" onClick={jump}>Prices</a>
        <a href="#policies" onClick={jump}>Policies</a>
        <a href="#aftercare" onClick={jump}>Aftercare</a>
        <a href="#faq" onClick={jump}>Questions</a>
      </nav>

      <section id="prices" className="info-sec">
        <h2 className="reveal">Prices</h2>
        <div className="price-cards">
          <div className="price-card reveal">
            <h3>Custom pieces</h3>
            <p>Every custom tattoo is priced on size, detail and time. Send me your idea and I'll give you a quote and tell you how long it'll take.</p>
          </div>
          <div className="price-card mint reveal">
            <h3>Bottomless sessions</h3>
            <table>
              <tbody>
                {BOTTOMLESS.map((b) => (
                  <tr key={b.hours}><td>{b.hours} hour{b.hours > 1 ? 's' : ''}</td><td className="muted">{b.tattoos} tattoos avg</td><td><b>£{b.price}</b></td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="price-card reveal">
            <h3>Flash</h3>
            <table>
              <tbody>
                {FLASH.map((f) => <tr key={f.n}><td>{f.n} design{f.n > 1 ? 's' : ''}</td><td><b>£{f.price}</b></td></tr>)}
              </tbody>
            </table>
            <p className="muted small">Set designs and sizes.</p>
          </div>
          <div className="price-card reveal">
            <h3>{PRINTS.title}</h3>
            <p>{PRINTS.body}</p>
            <p><b>{PRINTS.price}</b></p>
          </div>
        </div>
      </section>

      <section id="policies" className="info-sec">
        <h2 className="reveal">Policies</h2>
        <dl className="policy-list">
          {POLICIES.map((p) => <div key={p.title} className="reveal"><dt>{p.title}</dt><dd>{p.body}</dd></div>)}
        </dl>
      </section>

      <section id="aftercare" className="info-sec">
        <h2 className="reveal">Aftercare</h2>
        <p className="prewrap reveal">{settings?.aftercare}</p>
      </section>

      <section id="faq" className="info-sec">
        <h2 className="reveal">Questions</h2>
        <div className="faq">
          {FAQ.map((f) => (
            <details key={f.q} className="reveal">
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="cta-strip reveal">
        <h2>Ready?</h2>
        <Link className="btn btn-primary btn-lg" to="/book">Tell me your idea</Link>
      </section>
    </main>
  );
}

/** HashRouter owns the URL hash, so in-page links scroll by hand. */
function jump(e: React.MouseEvent<HTMLAnchorElement>) {
  e.preventDefault();
  const id = e.currentTarget.getAttribute('href')!.slice(1);
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
