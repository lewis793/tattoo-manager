import type { Status } from '../lib/types';

const FLOW: { key: Status[]; label: string }[] = [
  { key: ['waitlist', 'new', 'messaged'], label: 'Enquiry' },
  { key: ['quoted'], label: 'Deposit' },
  { key: ['booked'], label: 'Booked' },
  { key: ['in_progress'], label: 'In the chair' },
  { key: ['completed'], label: 'Healed and done' },
];

/** Progress drawn like a stencil: violet dashes for what's planned, black ink for what's happened. */
export default function Steps({ status }: { status: Status }) {
  if (status === 'declined') return null;
  const at = FLOW.findIndex((s) => s.key.includes(status));
  return (
    <ol className="steps" aria-label="Progress">
      {FLOW.map((s, i) => (
        <li key={s.label} className={i < at ? 'done' : i === at ? 'now' : ''} aria-current={i === at ? 'step' : undefined}>
          <span className="dot" />
          <span className="label">{s.label}</span>
        </li>
      ))}
    </ol>
  );
}
