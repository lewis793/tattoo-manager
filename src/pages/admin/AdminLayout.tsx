import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';

export default function AdminLayout() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const nav = useNavigate();

  useEffect(() => {
    document.documentElement.dataset.area = 'studio';
    api.isSignedIn().then(setSignedIn);
    return () => { delete document.documentElement.dataset.area; };
  }, []);

  if (signedIn === null) return <main className="studio-page"><p className="muted">Loading…</p></main>;
  if (!signedIn) return <Login onDone={() => setSignedIn(true)} />;

  return (
    <div className="studio">
      <nav className="studio-nav">
        <span className="mark" aria-hidden />
        <NavLink end to="/admin">Enquiries</NavLink>
        <NavLink to="/admin/portfolio">Portfolio</NavLink>
        <NavLink to="/admin/flash">Flash</NavLink>
        <NavLink to="/admin/settings">Settings</NavLink>
        <span className="sp" />
        <a href="#/" target="_blank" rel="noreferrer">Website ↗</a>
        <button className="link" onClick={async () => { await api.signOut(); setSignedIn(false); nav('/admin'); }}>Sign out</button>
      </nav>
      <main className="studio-page"><Outlet /></main>
    </div>
  );
}

function Login({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.signIn(email, password);
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="studio-page login">
      <form className="panel form" onSubmit={submit}>
        <span className="mark" aria-hidden />
        <h1>Studio</h1>
        <label>Email<input type="email" required={api.mode !== 'demo'} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" /></label>
        <label>Password<input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></label>
        {error && <p className="error">{error}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  );
}
