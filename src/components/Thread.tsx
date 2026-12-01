import { useEffect, useRef, useState } from 'react';
import type { Message } from '../lib/types';
import { fmtDateTime } from '../lib/format';

/** Message thread. `me` is whose bubbles sit on the right. */
export default function Thread({
  messages, me, onSend, otherName,
}: { messages: Message[]; me: Message['sender']; onSend: (body: string) => Promise<void>; otherName: string }) {
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [messages.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    try {
      await onSend(body.trim());
      setBody('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="thread">
      <div className="thread-list">
        {messages.length === 0 && <p className="muted">No messages yet.</p>}
        {messages.map((m) => (
          <div key={m.id} className={`bubble ${m.sender === me ? 'mine' : 'theirs'}`}>
            <div>{m.body}</div>
            <small>{m.sender === me ? 'You' : otherName} · {fmtDateTime(m.created_at)}</small>
          </div>
        ))}
        <div ref={end} />
      </div>
      <form className="thread-form" onSubmit={send}>
        <textarea rows={2} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write a message…" />
        <button className="btn" disabled={busy || !body.trim()}>{busy ? 'Sending…' : 'Send'}</button>
      </form>
    </div>
  );
}
