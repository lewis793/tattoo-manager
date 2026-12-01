import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import { googleCalendarUrl } from '../../lib/calendar';
import { colourLabel, fmtAgo, fmtDate, fmtDateTime, money, portalUrl } from '../../lib/format';
import { CONTACT_METHODS, STATUSES, type Enquiry, type Session, type Settings, type Status } from '../../lib/types';
import { useLoad } from '../../lib/useLoad';
import Thread from '../../components/Thread';

export default function EnquiryDetailPage() {
  const { id = '' } = useParams();
  const { data, error, reload } = useLoad(() => api.getEnquiry(id), [id]);
  const { data: settings } = useLoad(() => api.getSettings(), []);
  const [photo, setPhoto] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  if (error) return <p className="error">{error}</p>;
  if (data === undefined || !settings) return <p className="muted">Loading…</p>;
  if (data === null) return <p>Not found. <Link to="/admin">Back</Link></p>;

  const { enquiry: e, photos, messages, sessions } = data;
  const update = async (patch: Partial<Enquiry>, msg?: string) => {
    await api.updateEnquiry(e.id, patch);
    await reload();
    if (msg) setToast(msg);
  };
  const link = portalUrl(e.token);
  const copy = (text: string, msg: string) => navigator.clipboard.writeText(text).then(() => setToast(msg));
  const igHandle = e.contact_method === 'instagram' ? e.contact_handle.replace(/^@/, '').trim() : '';
  const phoneDigits = (e.contact_method === 'whatsapp' ? e.contact_handle : e.phone).replace(/\D/g, '').replace(/^0/, '44');
  const age = e.dob ? Math.floor((Date.now() - new Date(e.dob).getTime()) / 31557600000) : null;
  const dmText = `Hi ${e.name.split(' ')[0]}! Here's your page for enquiry #${e.ref}, with your quote, deposit link and dates: ${link}`;

  return (
    <div className="detail">
      <Link to="/admin" className="back">← All enquiries</Link>

      <header className="detail-head">
        <div>
          <p className="ref big">#{e.ref}</p>
          <h1>{e.name}</h1>
          <p className="contact">
            <a href={`mailto:${e.email}`}>{e.email}</a>
            {e.phone && <a href={`tel:${e.phone}`}>{e.phone}</a>}
            {igHandle && <a href={`https://instagram.com/${igHandle}`} target="_blank" rel="noreferrer">@{igHandle}</a>}
            {e.contact_method === 'whatsapp' && <a href={`https://wa.me/${phoneDigits}`} target="_blank" rel="noreferrer">WhatsApp</a>}
            {e.contact_method === 'messenger' && <span>Messenger: {e.contact_handle}</span>}
            {e.contact_method === 'text' && <a href={`sms:${e.contact_handle}`}>Text {e.contact_handle}</a>}
            <span className="muted">Sent {fmtDate(e.created_at)}</span>
          </p>
        </div>
        <div className="detail-actions">
          <select className={`status-select s-${e.status}`} value={e.status}
            onChange={(ev) => update({ status: ev.target.value as Status }, 'Status updated')} aria-label="Status">
            {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <button className="btn" onClick={() => copy(dmText, 'DM copied. Paste it into Instagram')}>Copy DM with link</button>
          <a className="btn ghost" href={`#/c/${e.token}`} target="_blank" rel="noreferrer">Client page ↗</a>
        </div>
      </header>

      <div className="detail-grid">
        <div className="stack">
          <section className="panel">
            <h2>Their idea</h2>
            <p className="idea">{e.description}</p>
            <dl className="facts">
              <dt>Type</dt><dd>{e.session_type === 'bottomless' ? `Bottomless session, ${e.bottomless_hours ?? '?'}h` : e.session_type === 'flash' ? 'Flash' : 'Custom'}</dd>
              <dt>Placement</dt><dd>{e.placement || '?'}</dd>
              <dt>Size</dt><dd>{e.size || '?'}</dd>
              <dt>Colour</dt><dd>{colourLabel[e.colour]}{e.is_coverup ? ', cover-up' : ''}</dd>
              <dt>When</dt><dd>{e.timing || '?'}</dd>
              <dt>Flexibility</dt><dd>{e.flexibility || '?'}{e.availability ? `: ${e.availability}` : ''}</dd>
              <dt>Contact by</dt><dd>{CONTACT_METHODS.find((m) => m.value === e.contact_method)?.label} {e.contact_handle}</dd>
              <dt>Age</dt><dd>{age ?? '?'}{e.returning ? ', returning client' : ', new client'}</dd>
            </dl>
            {photos.length > 0 ? (
              <div className="gallery">
                {photos.map((p) => (
                  <button key={p.id} onClick={() => setPhoto(p.url)} aria-label="Open photo"><img src={p.url} alt="" loading="lazy" /></button>
                ))}
              </div>
            ) : <p className="muted small">No photos sent.</p>}
          </section>

          <section className="panel">
            <h2>Messages</h2>
            <Thread messages={messages} me="artist" otherName={e.name.split(' ')[0]}
              onSend={async (b) => { await api.artistPostMessage(e.id, b); await reload(); }} />
            <p className="muted small">They see these on their client page. Chatting on Instagram instead? Use "Copy DM with link".</p>
          </section>
        </div>

        <div className="stack">
          <QuotePanel e={e} settings={settings} onSave={update} />
          <DepositPanel e={e} onSave={update} />
          <SessionsPanel e={e} sessions={sessions} settings={settings} onChange={async (msg) => { await reload(); if (msg) setToast(msg); }} onStatus={update} />
          <section className="panel">
            <h2>Private notes</h2>
            <NotesBox key={e.id} initial={e.notes} onSave={(notes) => update({ notes }, 'Notes saved')} />
          </section>
        </div>
      </div>

      {photo && (
        <div className="lightbox" onClick={() => setPhoto(null)} role="dialog" aria-label="Photo">
          <img src={photo} alt="" />
        </div>
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

function QuotePanel({ e, settings, onSave }: { e: Enquiry; settings: Settings; onSave: (p: Partial<Enquiry>, msg?: string) => Promise<void> }) {
  const [sessions, setSessions] = useState(String(e.sessions_estimate ?? ''));
  const [hours, setHours] = useState(String(e.hours_per_session ?? ''));
  const [price, setPrice] = useState(e.price_estimate);
  const [deposit, setDeposit] = useState(String(e.deposit_amount ?? settings.default_deposit));

  const patch = (): Partial<Enquiry> => ({
    sessions_estimate: sessions ? Number(sessions) : null,
    hours_per_session: hours ? Number(hours) : null,
    price_estimate: price,
    deposit_amount: deposit ? Number(deposit) : null,
  });
  const total = Number(sessions) * Number(hours);
  const canRequest = ['waitlist', 'new', 'messaged'].includes(e.status);

  return (
    <section className="panel">
      <h2>Quote</h2>
      <div className="quote-grid">
        <label>Sessions<input type="number" min={1} inputMode="numeric" value={sessions} onChange={(x) => setSessions(x.target.value)} /></label>
        <label>Hours each<input type="number" min={0.5} step={0.5} inputMode="decimal" value={hours} onChange={(x) => setHours(x.target.value)} /></label>
        <label>Price<input value={price} onChange={(x) => setPrice(x.target.value)} placeholder="£300 or £120/hr" /></label>
        <label>Deposit £<input type="number" min={0} inputMode="decimal" value={deposit} onChange={(x) => setDeposit(x.target.value)} /></label>
      </div>
      {total > 0 && (
        <div className="hours big" aria-hidden>
          {Array.from({ length: Math.min(Number(sessions), 12) }, (_, i) => <span key={i} style={{ flexGrow: Number(hours) }} />)}
          <small>{total}h in the chair</small>
        </div>
      )}
      <div className="btn-row">
        <button className="btn" onClick={() => onSave(patch(), 'Quote saved')}>Save</button>
        {canRequest && (
          <button className="btn btn-primary" disabled={!deposit}
            onClick={() => onSave({ ...patch(), status: 'quoted' }, 'Quote sent. They can now pay the deposit on their page')}>
            Save and ask for deposit
          </button>
        )}
      </div>
    </section>
  );
}

function DepositPanel({ e, onSave }: { e: Enquiry; onSave: (p: Partial<Enquiry>, msg?: string) => Promise<void> }) {
  if (e.deposit_paid_at) {
    return (
      <section className="panel">
        <h2>Deposit</h2>
        <p><span className="tag ok">Received</span> {money(e.deposit_amount)} on {fmtDate(e.deposit_paid_at)}</p>
        <button className="link" onClick={() => onSave({ deposit_paid_at: null }, 'Marked as unpaid')}>Undo</button>
      </section>
    );
  }
  if (!e.deposit_amount) return null;
  return (
    <section className={`panel ${e.client_says_paid_at ? 'alert' : ''}`}>
      <h2>Deposit</h2>
      {e.client_says_paid_at ? (
        <p><b>{e.name.split(' ')[0]} says they paid</b> {fmtAgo(e.client_says_paid_at)}. Check Monzo for {money(e.deposit_amount)} with reference <b>#{e.ref}</b>.</p>
      ) : (
        <p className="muted">{money(e.deposit_amount)} not received yet.</p>
      )}
      <button className="btn btn-primary"
        onClick={() => onSave({
          deposit_paid_at: new Date().toISOString(),
          status: ['waitlist', 'new', 'messaged', 'quoted'].includes(e.status) ? 'booked' : e.status,
        }, 'Deposit received. Marked as booked')}>
        Deposit received
      </button>
    </section>
  );
}

function SessionsPanel({ e, sessions, settings, onChange, onStatus }: {
  e: Enquiry; sessions: Session[]; settings: Settings;
  onChange: (msg?: string) => Promise<void>; onStatus: (p: Partial<Enquiry>, msg?: string) => Promise<void>;
}) {
  const [when, setWhen] = useState('');
  const [hours, setHours] = useState(String(e.hours_per_session ?? 3));
  const live = sessions.filter((s) => s.status !== 'cancelled');
  const planned = e.sessions_estimate ?? 0;

  async function add(ev: React.FormEvent) {
    ev.preventDefault();
    if (!when) return;
    await api.addSession(e.id, new Date(when).toISOString(), Number(hours));
    setWhen('');
    await onChange('Session added');
  }

  async function markDone(s: Session) {
    await api.updateSession(s.id, { status: 'done' });
    const remaining = live.filter((x) => x.id !== s.id && x.status === 'scheduled').length;
    if (remaining === 0 && live.length >= planned) await onStatus({ status: 'completed' }, 'Last session done. Marked completed 🖤');
    else if (e.status === 'booked') await onStatus({ status: 'in_progress' }, 'Session done. Marked in progress');
    else await onChange('Session done');
  }

  return (
    <section className="panel">
      <h2>Sessions {planned > 0 && <span className="muted small">{live.length} of {planned} booked</span>}</h2>
      {!e.deposit_paid_at && live.length === 0 && <p className="muted small">You can pencil in dates before the deposit lands. They show on the client page straight away.</p>}
      <ul className="sessions">
        {sessions.map((s, i) => (
          <li key={s.id} className={s.status}>
            <div>
              <b>{fmtDateTime(s.starts_at)}</b>
              <span className="muted"> · {s.duration_hours}h · {i + 1}/{Math.max(planned, sessions.length)}</span>
            </div>
            <div className="row-actions">
              {s.status === 'scheduled' && (
                <>
                  <a className="link" target="_blank" rel="noreferrer"
                    href={googleCalendarUrl({
                      title: `#${e.ref} ${e.name}: ${e.placement}`, startIso: s.starts_at, hours: s.duration_hours,
                      details: `${e.description}\n\n${e.contact_handle} ${e.phone}\n${settings.studio_name}`,
                    })}>Google Calendar</a>
                  <button className="link" onClick={() => markDone(s)}>Done</button>
                  <button className="link danger" onClick={async () => { await api.updateSession(s.id, { status: 'cancelled' }); await onChange('Session cancelled'); }}>Cancel</button>
                </>
              )}
              {s.status !== 'scheduled' && (
                <>
                  <span className={`tag ${s.status === 'done' ? 'ok' : ''}`}>{s.status === 'done' ? 'Done' : 'Cancelled'}</span>
                  <button className="link danger" onClick={async () => { await api.deleteSession(s.id); await onChange('Removed'); }}>Remove</button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
      <form className="add-session" onSubmit={add}>
        <label>Date and time<input type="datetime-local" required value={when} step={900} onChange={(x) => setWhen(x.target.value)} /></label>
        <label>Hours<input type="number" min={0.5} step={0.5} value={hours} onChange={(x) => setHours(x.target.value)} /></label>
        <button className="btn">Add session</button>
      </form>
    </section>
  );
}

function NotesBox({ initial, onSave }: { initial: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(initial);
  return (
    <textarea rows={4} value={v} onChange={(x) => setV(x.target.value)} onBlur={() => v !== initial && onSave(v)}
      placeholder="Only you see this. Allergies, stencil notes, pricing thoughts…" />
  );
}
