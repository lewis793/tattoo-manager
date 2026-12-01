import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';

const DAYS = 14;
const OPEN = 9; // the strip's working day, 9:00 to 21:00
const CLOSE = 21;

/** Next two weeks at a glance. Each appointment is drawn at its real length, so a full day looks full. */
export default function WeekStrip() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + DAYS);
  const { data } = useLoad(() => api.listSessions(start.toISOString(), end.toISOString()), [start.toDateString()]);

  const days = Array.from({ length: DAYS }, (_, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    return d;
  });

  return (
    <section className="strip" aria-label="Appointments in the next two weeks">
      <div className="strip-days">
        {days.map((d, i) => {
          const items = (data ?? []).filter((s) => new Date(s.starts_at).toDateString() === d.toDateString());
          const hours = items.reduce((n, s) => n + Number(s.duration_hours), 0);
          const weekend = d.getDay() === 0 || d.getDay() === 6;
          return (
            <div key={i} className={`strip-day ${i === 0 ? 'today' : ''} ${weekend ? 'weekend' : ''}`}>
              <div className="strip-label">
                <span>{d.toLocaleDateString('en-GB', { weekday: 'short' })}</span>
                <b>{d.getDate()}</b>
              </div>
              <div className="strip-track">
                {items.map((s) => {
                  const t = new Date(s.starts_at);
                  const from = t.getHours() + t.getMinutes() / 60;
                  const top = ((Math.max(from, OPEN) - OPEN) / (CLOSE - OPEN)) * 100;
                  const height = (Math.min(Number(s.duration_hours), CLOSE - from) / (CLOSE - OPEN)) * 100;
                  return (
                    <Link key={s.id} to={`/admin/e/${s.enquiry_id}`} className={`strip-block ${s.status}`}
                      style={{ top: `${top}%`, height: `${height}%` }}
                      title={`#${s.ref} ${s.name}, ${t.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} for ${s.duration_hours}h`}>
                      <span>{s.name.split(' ')[0]}</span>
                    </Link>
                  );
                })}
              </div>
              <small className="strip-hours">{hours ? `${hours}h` : ''}</small>
            </div>
          );
        })}
      </div>
    </section>
  );
}
