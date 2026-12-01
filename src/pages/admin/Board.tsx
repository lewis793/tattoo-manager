import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import { colourLabel, fmtAgo } from '../../lib/format';
import { useLoad } from '../../lib/useLoad';
import { STATUSES, Status, type EnquirySummary } from '../../lib/types';
import WeekStrip from './WeekStrip';

const ACTIVE: Status[] = ['waitlist', 'new', 'messaged', 'quoted', 'booked', 'in_progress'];
const FINISHED: Status[] = ['completed', 'declined'];

export default function Board() {
  const { data, error, reload } = useLoad(() => api.listEnquiries(), []);
  const [showFinished, setShowFinished] = useState(false);
  const [query, setQuery] = useState('');
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<Status | null>(null);
  const nav = useNavigate();

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data ?? [])
      .filter((e) => !q || `#${e.ref} ${e.name} ${e.contact_handle} ${e.description} ${e.placement}`.toLowerCase().includes(q))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, [data, query]);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p className="muted">Loading…</p>;

  const columns = showFinished ? [...ACTIVE, ...FINISHED] : ACTIVE;
  const saysPaid = data.filter((e) => e.client_says_paid_at && !e.deposit_paid_at);
  const awaiting = data.filter((e) => e.awaiting_reply && !FINISHED.includes(e.status));
  const fresh = data.filter((e) => e.status === 'new');
  const waiting = data.filter((e) => e.status === 'waitlist');

  async function move(id: string, status: Status) {
    await api.updateEnquiry(id, { status });
    reload();
  }

  return (
    <div className="board-page">
      <header className="board-head">
        <div>
          <h1>Enquiries</h1>
          <p className="needs">
            {waiting.length > 0 && <span><b>{waiting.length}</b> on the waiting list</span>}
            {fresh.length > 0 && <span><b>{fresh.length}</b> new</span>}
            {saysPaid.length > 0 && <span className="hot"><b>{saysPaid.length}</b> say they've paid</span>}
            {awaiting.length > 0 && <span><b>{awaiting.length}</b> waiting on a reply</span>}
            {!fresh.length && !saysPaid.length && !awaiting.length && <span>All caught up</span>}
          </p>
        </div>
        <div className="board-tools">
          <input type="search" placeholder="Search name, #, idea…" value={query} onChange={(e) => setQuery(e.target.value)} />
          <label className="check"><input type="checkbox" checked={showFinished} onChange={(e) => setShowFinished(e.target.checked)} /> Show finished</label>
        </div>
      </header>

      <WeekStrip />

      <div className="board" style={{ ['--cols' as string]: columns.length }}>
        {columns.map((status) => {
          // The waiting list is a queue: oldest first, so she works through it in order.
          const items = list.filter((e) => e.status === status);
          if (status === 'waitlist') items.reverse();
          const label = STATUSES.find((s) => s.value === status)!.label;
          return (
            <section
              key={status}
              className={`col col-${status} ${over === status ? 'over' : ''}`}
              onDragOver={(ev) => { ev.preventDefault(); setOver(status); }}
              onDragLeave={() => setOver((o) => (o === status ? null : o))}
              onDrop={(ev) => {
                ev.preventDefault();
                setOver(null);
                const id = ev.dataTransfer.getData('text/plain');
                if (id && data.find((x) => x.id === id)?.status !== status) move(id, status);
              }}
            >
              <h2>{label} <span className="count">{items.length}</span></h2>
              <div className="col-body">
                {items.map((e, i) => (
                  <Card key={e.id} e={e} queue={status === 'waitlist' ? i + 1 : undefined} dragging={dragging === e.id}
                    onDragStart={(ev) => { ev.dataTransfer.setData('text/plain', e.id); setDragging(e.id); }}
                    onDragEnd={() => setDragging(null)}
                    onOpen={() => nav(`/admin/e/${e.id}`)} />
                ))}
                {items.length === 0 && <p className="empty">Nothing here</p>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function Card({ e, queue, dragging, onDragStart, onDragEnd, onOpen }: {
  e: EnquirySummary; queue?: number; dragging: boolean; onOpen: () => void;
  onDragStart: (ev: React.DragEvent) => void; onDragEnd: () => void;
}) {
  const flags: { text: string; cls: string }[] = [];
  if (e.client_says_paid_at && !e.deposit_paid_at) flags.push({ text: 'Says paid', cls: 'hot' });
  if (e.deposit_paid_at) flags.push({ text: 'Deposit in', cls: 'ok' });
  if (e.awaiting_reply) flags.push({ text: 'New message', cls: 'stencil' });
  if (e.session_type === 'bottomless') flags.push({ text: `Bottomless ${e.bottomless_hours ?? ''}h`, cls: 'mint' });
  if (e.session_type === 'flash') flags.push({ text: 'Flash', cls: '' });
  if (e.returning) flags.push({ text: 'Returning', cls: 'sage' });
  if (e.is_coverup) flags.push({ text: 'Cover-up', cls: '' });

  const hours = e.sessions_estimate && e.hours_per_session ? e.sessions_estimate * e.hours_per_session : null;

  return (
    <Link
      to={`/admin/e/${e.id}`}
      className={`ecard ${dragging ? 'dragging' : ''}`}
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onKeyDown={(k) => { if (k.key === ' ') { k.preventDefault(); onOpen(); } }}
    >
      <div className="ecard-top">
        <span className="ref">#{e.ref}</span>
        <span className="muted small">{queue ? `No. ${queue} in line · ` : ''}{fmtAgo(e.created_at)}</span>
      </div>
      <b className="ecard-name">{e.name}</b>
      <p className="ecard-idea">{e.description}</p>
      <p className="ecard-meta">
        {e.placement} · {e.size} · {colourLabel[e.colour]}
      </p>
      {hours != null && (
        <div className="hours" title={`${e.sessions_estimate} × ${e.hours_per_session}h`}>
          {Array.from({ length: e.sessions_estimate! }, (_, i) => (
            <span key={i} style={{ flexGrow: e.hours_per_session! }} />
          ))}
          <small>{hours}h total</small>
        </div>
      )}
      {flags.length > 0 && <div className="flags">{flags.map((f) => <span key={f.text} className={`tag ${f.cls}`}>{f.text}</span>)}</div>}
    </Link>
  );
}
