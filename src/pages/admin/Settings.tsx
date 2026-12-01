import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { monzoUrl } from '../../lib/format';
import type { BooksMode, Settings } from '../../lib/types';
import { useLoad } from '../../lib/useLoad';

const MODES: { value: BooksMode; label: string; help: string }[] = [
  { value: 'open', label: 'Open', help: 'Taking enquiries for new bookings.' },
  { value: 'waitlist', label: 'Waiting list', help: 'Enquiries go into a waiting list, oldest first.' },
  { value: 'closed', label: 'Closed', help: 'The form is hidden and shows your message instead.' },
];

export default function SettingsPage() {
  const { data } = useLoad(() => api.getSettings(), []);
  const [s, setS] = useState<Settings | null>(null);
  const [saved, setSaved] = useState(false);
  useEffect(() => { if (data) setS(data); }, [data]);
  if (!s) return <p className="muted">Loading…</p>;

  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => { setS({ ...s, [k]: v }); setSaved(false); };
  const text = (k: 'studio_name' | 'artist_name' | 'monzo_link') => (
    <input value={s[k]} onChange={(e) => set(k, e.target.value)} />
  );
  const area = (k: 'waitlist_message' | 'booking_policy' | 'aftercare' | 'books_closed_message', rows = 3) => (
    <textarea rows={rows} value={s[k]} onChange={(e) => set(k, e.target.value)} />
  );

  return (
    <form className="settings" onSubmit={async (e) => { e.preventDefault(); await api.saveSettings(s); setSaved(true); }}>
      <h1>Settings</h1>

      <section className="panel">
        <h2>Books</h2>
        <div className="mode-pick" role="radiogroup" aria-label="Books">
          {MODES.map((m) => (
            <label key={m.value} className={`mode ${s.books_mode === m.value ? 'on' : ''}`}>
              <input type="radio" name="mode" checked={s.books_mode === m.value} onChange={() => set('books_mode', m.value)} />
              <b>{m.label}</b><span>{m.help}</span>
            </label>
          ))}
        </div>
        {s.books_mode === 'waitlist' && <label>Waiting list message (top of the form and home page){area('waitlist_message', 4)}</label>}
        {s.books_mode === 'closed' && <label>Closed message{area('books_closed_message', 2)}</label>}
      </section>

      <section className="panel">
        <h2>You</h2>
        <div className="grid2">
          <label>Studio name{text('studio_name')}</label>
          <label>Your first name{text('artist_name')}</label>
        </div>
      </section>

      <section className="panel">
        <h2>Deposits</h2>
        <div className="grid2">
          <label>Monzo link{text('monzo_link')}</label>
          <label>Default deposit £<input type="number" min={0} value={s.default_deposit} onChange={(e) => set('default_deposit', Number(e.target.value))} /></label>
        </div>
        <p className="muted small">
          Your monzo.me link (Monzo app → Payments → Share your link). The amount and enquiry number are added for each client, e.g. <code>{monzoUrl(s.monzo_link || 'https://monzo.me/yourname', s.default_deposit, 12)}</code>
        </p>
      </section>

      <section className="panel">
        <h2>Wording</h2>
        <label>Booking policy (on client pages){area('booking_policy')}</label>
        <label>Aftercare (website and client pages){area('aftercare', 4)}</label>
      </section>

      <div className="btn-row sticky-save">
        <button className="btn btn-primary">Save settings</button>
        {saved && <span className="tag ok">Saved</span>}
      </div>
    </form>
  );
}
