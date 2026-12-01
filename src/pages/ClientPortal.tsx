import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { googleCalendarUrl } from '../lib/calendar';
import { fmtDateTime, money, monzoUrl } from '../lib/format';
import { STATUSES } from '../lib/types';
import { useLoad } from '../lib/useLoad';
import Steps from '../components/Steps';
import Thread from '../components/Thread';
import PhotoPicker from '../components/PhotoPicker';

export default function ClientPortal() {
  const { token = '' } = useParams();
  const { data, error, reload } = useLoad(() => api.getPortal(token), [token]);
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);

  if (error) return <main className="page-narrow"><p className="error">{error}</p></main>;
  if (data === undefined) return <main className="page-narrow"><p className="muted">Loading…</p></main>;
  if (data === null)
    return (
      <main className="page-narrow">
        <section className="card"><h2>Link not found</h2><p>Check you copied the whole link, or <Link to="/">send a new enquiry</Link>.</p></section>
      </main>
    );

  const { enquiry: e, settings: s, sessions, messages } = data;
  const statusText = STATUSES.find((x) => x.value === e.status)?.client;
  const depositDue = e.status === 'quoted' && !e.deposit_paid_at;
  const payLink = monzoUrl(s.monzo_link, e.deposit_amount, e.ref);
  const firstName = e.name.split(' ')[0];

  async function upload() {
    setUploading(true);
    try {
      await api.clientUploadPhotos(token, files);
      setFiles([]);
      await reload();
    } finally {
      setUploading(false);
    }
  }

  return (
    <main className="page-narrow">
      <header className="page-head">
        <p className="eyebrow">{s.studio_name} · Enquiry #{e.ref}</p>
        <h1>Hi {firstName}</h1>
        <p className="lede">{statusText}</p>
      </header>

      <Steps status={e.status} />

      {e.status === 'waitlist' && (
        <section className="card band-card">
          <h2>You're on my waiting list 🖤</h2>
          <p className="prewrap">{s.waitlist_message}</p>
          <p className="muted small">You can still message me or add reference photos below while you wait.</p>
        </section>
      )}

      {(e.sessions_estimate || e.price_estimate || e.deposit_amount) && (
        <section className="card">
          <h2>Your quote</h2>
          <dl className="facts">
            {e.sessions_estimate != null && (
              <><dt>Sessions</dt><dd>{e.sessions_estimate} × about {e.hours_per_session ?? '?'} hours</dd></>
            )}
            {e.price_estimate && <><dt>Price</dt><dd>{e.price_estimate}</dd></>}
            {e.deposit_amount != null && (
              <><dt>Deposit</dt><dd>{money(e.deposit_amount)} {e.deposit_paid_at ? <span className="tag ok">Received</span> : null}</dd></>
            )}
          </dl>

          {depositDue && (
            <div className="deposit">
              <p>To lock in your booking, pay the deposit and use <b>#{e.ref}</b> as the reference.</p>
              <div className="btn-row">
                {payLink ? (
                  <a className="btn btn-primary btn-lg" href={payLink} target="_blank" rel="noreferrer">Pay {money(e.deposit_amount)} with Monzo</a>
                ) : (
                  <p className="muted">Payment details will be sent to you.</p>
                )}
                {e.client_says_paid_at ? (
                  <span className="tag stencil">Thanks, I'll confirm once it lands</span>
                ) : (
                  <button className="btn" onClick={async () => { await api.clientMarkPaid(token); reload(); }}>I've paid</button>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {sessions.length > 0 && (
        <section className="card">
          <h2>Your appointments</h2>
          <ul className="sessions">
            {sessions.map((x, i) => (
              <li key={x.id} className={x.status}>
                <div>
                  <b>{fmtDateTime(x.starts_at)}</b>
                  <span className="muted"> · {x.duration_hours}h{sessions.length > 1 ? ` · session ${i + 1} of ${sessions.length}` : ''}</span>
                </div>
                {x.status === 'scheduled' && (
                  <a className="link" target="_blank" rel="noreferrer"
                    href={googleCalendarUrl({ title: `Tattoo with ${s.artist_name || s.studio_name}`, startIso: x.starts_at, hours: x.duration_hours, details: `Enquiry #${e.ref}` })}>
                    Add to calendar
                  </a>
                )}
                {x.status === 'done' && <span className="tag ok">Done</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <h2>Messages</h2>
        <Thread
          messages={messages}
          me="client"
          otherName={s.artist_name || s.studio_name}
          onSend={async (b) => { await api.clientPostMessage(token, b); await reload(); }}
        />
      </section>

      <section className="card">
        <h2>Photos</h2>
        <p className="muted small">{data.photo_count} sent so far. Add more references or a photo of the area here.</p>
        <PhotoPicker files={files} onChange={setFiles} />
        {files.length > 0 && <button className="btn btn-primary" disabled={uploading} onClick={upload}>{uploading ? 'Uploading…' : `Send ${files.length} photo${files.length > 1 ? 's' : ''}`}</button>}
      </section>

      <section className="card quiet">
        <h2>{e.status === 'completed' || e.status === 'in_progress' ? 'Aftercare' : 'Good to know'}</h2>
        <p className="prewrap">{e.status === 'completed' || e.status === 'in_progress' ? s.aftercare : s.booking_policy}</p>
      </section>
    </main>
  );
}
