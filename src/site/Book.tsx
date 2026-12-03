import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ARTIST, BOTTOMLESS, FLASH } from '../content/site';
import { api } from '../lib/api';
import { portalUrl } from '../lib/format';
import {
  CONTACT_METHODS, FLEXIBILITY, LIMITED, SIZES, TIMINGS, type EnquiryInput, type SessionType,
} from '../lib/types';
import { useLoad } from '../lib/useLoad';
import PhotoPicker from '../components/PhotoPicker';
import { clearTryOnHandoff, peekTryOnHandoff } from '../lib/tryOnHandoff';

const DRAFT_KEY = 'mica-enquiry-draft';
const EMPTY: EnquiryInput = {
  name: '', email: '', phone: '', dob: '', contact_method: 'instagram', contact_handle: '', returning: false,
  session_type: 'custom', bottomless_hours: null, description: '', placement: '', size: '', colour: 'black_grey',
  is_coverup: false, timing: '', flexibility: '', availability: '',
};

const STEPS = ['You', 'Your tattoo', 'Timing', 'Check & send'];

const WAITLIST_TERMS = [
  'Submitting this form adds me to the waiting list and does not secure an appointment.',
  "Mica will work through the list once she's back, and can't guarantee a specific date, design or placement.",
  "One form per tattoo idea (I'll mention any extra ideas in this one).",
  'Response times may vary while Mica is on maternity leave.',
];
const OPEN_TERMS = [
  "Sending this doesn't book an appointment. Mica will reply with a quote and dates.",
  'My booking is only confirmed once I pay a deposit, which comes off the price.',
  'One form per tattoo idea (I’ll mention any extra ideas in this one).',
];

function age(dob: string) {
  if (!dob) return 0;
  const d = new Date(dob);
  const n = new Date();
  let a = n.getFullYear() - d.getFullYear();
  if (n.getMonth() < d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() < d.getDate())) a--;
  return a;
}

export default function Book() {
  const [params] = useSearchParams();
  const { data: settings } = useLoad(() => api.getSettings(), []);
  const [tryOn] = useState(peekTryOnHandoff); // a picture from the try-on page, if they came from there
  const [f, setF] = useState<EnquiryInput>(() => {
    let draft: Partial<EnquiryInput> = {};
    try { draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}'); } catch { /* ignore */ }
    const type = (params.get('type') as SessionType | null) ?? (tryOn?.isFlash ? 'flash' : null);
    const merged = { ...EMPTY, ...draft, ...(type ? { session_type: type } : {}) };
    if (tryOn && !merged.description.trim()) {
      merged.description = tryOn.isFlash ? `Your flash design "${tryOn.designName}" (try-on picture attached). ` : 'My own design (try-on picture attached). ';
    }
    return merged;
  });
  const [step, setStep] = useState(0);
  const [files, setFiles] = useState<File[]>(() => (tryOn ? [tryOn.file] : []));
  const [terms, setTerms] = useState<boolean[]>([]);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ token: string; ref: number } | null>(null);

  useEffect(clearTryOnHandoff, []); // used once; a later visit to the form starts clean
  useEffect(() => {
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(f)); } catch { /* ignore */ }
  }, [f]);

  const waitlist = settings?.books_mode === 'waitlist';
  const termList = waitlist ? WAITLIST_TERMS : OPEN_TERMS;
  const set = <K extends keyof EnquiryInput>(k: K, v: EnquiryInput[K]) => setF((p) => ({ ...p, [k]: v }));
  const method = CONTACT_METHODS.find((m) => m.value === f.contact_method)!;

  const problems = useMemo(() => {
    const p: string[][] = [[], [], [], []];
    if (!f.name.trim()) p[0].push('name');
    if (!/^\S+@\S+\.\S+$/.test(f.email)) p[0].push('email');
    if (f.phone.replace(/\D/g, '').length < 10) p[0].push('phone');
    if (!f.dob) p[0].push('dob');
    else if (age(f.dob) < 18) p[0].push('dob18');
    if (!f.contact_handle.trim()) p[0].push('handle');
    if (f.description.trim().length < 10) p[1].push('description');
    if (!f.placement.trim()) p[1].push('placement');
    if (!f.size) p[1].push('size');
    if (f.session_type === 'bottomless' && !f.bottomless_hours) p[1].push('hours');
    if (!f.timing) p[2].push('timing');
    if (!f.flexibility) p[2].push('flexibility');
    if (f.flexibility === LIMITED && !f.availability.trim()) p[2].push('availability');
    if (termList.some((_, i) => !terms[i])) p[3].push('terms');
    return p;
  }, [f, terms, termList]);
  const bad = (k: string) => tried && problems[step].includes(k);

  function next() {
    if (problems[step].length) { setTried(true); return; }
    setTried(false);
    setStep((s) => s + 1);
    document.querySelector('.book')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function submit() {
    if (problems[3].length) { setTried(true); return; }
    setBusy(true);
    setError('');
    try {
      const payload = { ...f, bottomless_hours: f.session_type === 'bottomless' ? f.bottomless_hours : null };
      setDone(await api.submitEnquiry(payload, files));
      localStorage.removeItem(DRAFT_KEY);
      window.scrollTo(0, 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong, please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (!settings) return <main className="page-narrow"><p className="muted">Loading…</p></main>;

  if (settings.books_mode === 'closed') {
    return (
      <main className="page-narrow">
        <header className="page-head"><h1>Books closed</h1><p className="lede">{settings.books_closed_message}</p></header>
        <a className="btn btn-primary" href={`https://instagram.com/${ARTIST.instagram}`} target="_blank" rel="noreferrer">Follow on Instagram</a>
      </main>
    );
  }

  if (done) {
    const link = portalUrl(done.token);
    return (
      <main className="page-narrow">
        <header className="page-head">
          <p className="kicker">Enquiry #{done.ref}</p>
          <h1>{waitlist ? "You're on the list 🖤" : 'Thank you 🖤'}</h1>
          <p className="lede">
            {waitlist
              ? "I'll be in touch once I'm back and working through the waiting list."
              : "I'll look at your idea and come back to you with a quote and how long it'll take."}
            {' '}I'll contact you by {method.label}{f.contact_method === 'instagram' ? ` (${f.contact_handle})` : ''}.
          </p>
        </header>
        <section className="card">
          <h2>Your enquiry page</h2>
          <p>Save this link. It's where you can check where you are on the list, message me, add photos, and later see your quote and pay your deposit.</p>
          <div className="copy-row">
            <input readOnly value={link} onFocus={(e) => e.target.select()} aria-label="Your enquiry link" />
            <button className="btn" onClick={() => navigator.clipboard.writeText(link)}>Copy</button>
          </div>
          <Link className="btn btn-primary" to={`/c/${done.token}`}>Open my page →</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="page-narrow book">
      <header className="page-head">
        <h1>{waitlist ? 'Join my waiting list' : 'Tell me your idea'}</h1>
        <p className="lede">{waitlist ? settings.waitlist_message : 'Fill this in with as much detail as possible about the tattoo you’d like. I read every one myself.'}</p>
        {tryOn && <p className="tryon-attached">Your try-on picture is attached. You'll see it on the “Your tattoo” step.</p>}
      </header>

      <ol className="form-steps" aria-label="Form progress">
        {STEPS.map((s, i) => (
          <li key={s} className={i < step ? 'done' : i === step ? 'now' : ''}>
            <button type="button" disabled={i > step} onClick={() => setStep(i)}>
              <span className="n">{i + 1}</span><span className="t">{s}</span>
            </button>
          </li>
        ))}
      </ol>

      <form className="card form" onSubmit={(e) => { e.preventDefault(); step < 3 ? next() : submit(); }} noValidate>
        {step === 0 && (
          <fieldset>
            <legend>Firstly, let's get personal so I know what to call you!</legend>
            <div className="grid2">
              <Field label="Full name" err={bad('name') && 'Please add your name'}>
                <input value={f.name} onChange={(e) => set('name', e.target.value)} autoComplete="name" />
              </Field>
              <Field label="Email" err={bad('email') && 'Please check your email'}>
                <input type="email" value={f.email} onChange={(e) => set('email', e.target.value)} autoComplete="email" />
              </Field>
              <Field label="Phone number" err={bad('phone') && 'Please add a phone number'}>
                <input type="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} autoComplete="tel" />
              </Field>
              <Field label="Date of birth" err={bad('dob') ? 'Please add your date of birth' : bad('dob18') ? 'You need to be 18 or over to get tattooed' : ''}>
                <input type="date" value={f.dob} max={new Date().toISOString().slice(0, 10)} onChange={(e) => set('dob', e.target.value)} autoComplete="bday" />
              </Field>
            </div>

            <p className="q">How would you like me to contact you?</p>
            <div className="choice-row">
              {CONTACT_METHODS.map((m) => (
                <label key={m.value} className={`choice ${f.contact_method === m.value ? 'on' : ''}`}>
                  <input type="radio" name="cm" checked={f.contact_method === m.value} onChange={() => set('contact_method', m.value)} />
                  {m.label}
                </label>
              ))}
            </div>
            <Field label={method.handle} err={bad('handle') && 'Please add how I can reach you'}>
              <input value={f.contact_handle} onChange={(e) => set('contact_handle', e.target.value)}
                placeholder={f.contact_method === 'instagram' ? '@yourname' : ''} />
            </Field>

            <p className="q">Have you had a tattoo by {ARTIST.firstName} before?</p>
            <div className="choice-row">
              {[true, false].map((v) => (
                <label key={String(v)} className={`choice ${f.returning === v ? 'on' : ''}`}>
                  <input type="radio" name="ret" checked={f.returning === v} onChange={() => set('returning', v)} />
                  {v ? 'Yes' : 'No, first time with you'}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {step === 1 && (
          <fieldset>
            <legend>What would you like to get tattooed?</legend>
            <div className="type-cards">
              {([
                ['custom', 'Custom piece', 'Your own idea, drawn for you'],
                ['bottomless', 'Bottomless session', `From £${BOTTOMLESS[0].price}, as many as we can fit`],
                ['flash', 'Flash design', `From £${FLASH[0].price}, pick from my sheet`],
              ] as [SessionType, string, string][]).map(([v, t, d]) => (
                <label key={v} className={`type-card ${f.session_type === v ? 'on' : ''}`}>
                  <input type="radio" name="type" checked={f.session_type === v}
                    onChange={() => { set('session_type', v); if (v === 'bottomless') set('size', 'Bottomless: multiple sizes'); }} />
                  <b>{t}</b><span>{d}</span>
                </label>
              ))}
            </div>

            {f.session_type === 'bottomless' && (
              <>
                <p className="q">How long would you like?</p>
                <div className="choice-row">
                  {BOTTOMLESS.map((b) => (
                    <label key={b.hours} className={`choice ${f.bottomless_hours === b.hours ? 'on' : ''}`}>
                      <input type="radio" name="bh" checked={f.bottomless_hours === b.hours} onChange={() => set('bottomless_hours', b.hours)} />
                      {b.hours}h · £{b.price}
                    </label>
                  ))}
                </div>
                {bad('hours') && <p className="field-err">Pick a length</p>}
              </>
            )}

            <Field label="Your idea" err={bad('description') && 'Tell me a bit more about your idea'}
              hint="As much detail as you can: style, black/greywash/colour, imagery, dates, names. If it's a cover-up or rework, mention it here too.">
              <textarea rows={5} value={f.description} onChange={(e) => set('description', e.target.value)} />
            </Field>
            <label className="check"><input type="checkbox" checked={f.is_coverup} onChange={(e) => set('is_coverup', e.target.checked)} /> This is a cover-up or rework of an existing tattoo</label>

            <Field label="Placement" err={bad('placement') && 'Where would you like it?'}
              hint="As specific as you can, e.g. upper left arm. Not sure, or torn between two? We can figure it out together on the day.">
              <input value={f.placement} onChange={(e) => set('placement', e.target.value)} />
            </Field>

            <div className="grid2">
              <Field label="Approximate size" err={bad('size') && 'Pick a rough size'} hint="Doesn't need to be exact.">
                <select value={f.size} onChange={(e) => set('size', e.target.value)}>
                  <option value="" disabled>Choose…</option>
                  {SIZES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Colour">
                <select value={f.colour} onChange={(e) => set('colour', e.target.value as EnquiryInput['colour'])}>
                  <option value="black_grey">Black & grey</option>
                  <option value="colour">Colour</option>
                  <option value="unsure">Not sure yet</option>
                </select>
              </Field>
            </div>

            {!tryOn && <p className="hint">Not sure how big? <Link to="/try-on">Try a design on with your camera</Link>.</p>}

            <p className="q">Reference photos <span className="muted">(optional)</span></p>
            <PhotoPicker files={files} onChange={setFiles} />
          </fieldset>
        )}

        {step === 2 && (
          <fieldset>
            <legend>When would you ideally like your tattoo?</legend>
            {waitlist && <p className="hint">I'll work through my waiting list once I'm back, and announce it on my socials. I can't guarantee a specific date yet.</p>}
            <div className="choice-col">
              {TIMINGS.map((t) => (
                <label key={t} className={`choice ${f.timing === t ? 'on' : ''}`}>
                  <input type="radio" name="timing" checked={f.timing === t} onChange={() => set('timing', t)} />{t}
                </label>
              ))}
            </div>
            {bad('timing') && <p className="field-err">Pick one</p>}

            <p className="q">How flexible are you with appointments?</p>
            <div className="choice-col">
              {FLEXIBILITY.map((t) => (
                <label key={t} className={`choice ${f.flexibility === t ? 'on' : ''}`}>
                  <input type="radio" name="flex" checked={f.flexibility === t} onChange={() => set('flexibility', t)} />{t}
                </label>
              ))}
            </div>
            {bad('flexibility') && <p className="field-err">Pick one</p>}

            <Field label={f.flexibility === LIMITED ? 'Which dates/times can you do?' : 'Anything else about your availability?'}
              err={bad('availability') && 'Let me know which days/times work'}
              hint="As much detail as possible, so I can offer you times that suit you best.">
              <textarea rows={3} value={f.availability} onChange={(e) => set('availability', e.target.value)} />
            </Field>
          </fieldset>
        )}

        {step === 3 && (
          <fieldset>
            <legend>Nearly done</legend>
            <dl className="summary">
              <dt>You</dt><dd>{f.name} · {f.email} · {f.phone}</dd>
              <dt>Contact by</dt><dd>{method.label}: {f.contact_handle}</dd>
              <dt>Tattoo</dt><dd>{f.session_type === 'bottomless' ? `Bottomless, ${f.bottomless_hours}h` : f.session_type === 'flash' ? 'Flash' : 'Custom'} · {f.placement} · {f.size}</dd>
              <dt>Idea</dt><dd className="prewrap">{f.description}</dd>
              <dt>Photos</dt><dd>{files.length || 'None'}</dd>
              <dt>Timing</dt><dd>{f.timing} · {f.flexibility}</dd>
            </dl>
            <p className="q">{waitlist ? 'Waiting list terms' : 'Before you send'}</p>
            <div className="terms">
              {termList.map((t, i) => (
                <label key={t} className="check">
                  <input type="checkbox" checked={!!terms[i]} onChange={(e) => { const n = [...terms]; n[i] = e.target.checked; setTerms(n); }} />
                  {t}
                </label>
              ))}
            </div>
            {bad('terms') && <p className="field-err">Please tick each one</p>}
            {error && <p className="error">{error}</p>}
          </fieldset>
        )}

        <div className="form-nav">
          {step > 0 ? <button type="button" className="btn" onClick={() => { setTried(false); setStep(step - 1); }}>Back</button> : <span className="muted small">Your answers are saved on this device as you go.</span>}
          <button className="btn btn-primary btn-lg" disabled={busy}>
            {step < 3 ? 'Next' : busy ? 'Sending…' : waitlist ? 'Join the waiting list' : 'Send enquiry'}
          </button>
        </div>
      </form>
    </main>
  );
}

function Field({ label, hint, err, children }: { label: string; hint?: string; err?: string | false; children: React.ReactNode }) {
  return (
    <label className={`field ${err ? 'has-err' : ''}`}>
      <span className="field-label">{label}</span>
      {hint && <span className="hint">{hint}</span>}
      {children}
      {err && <span className="field-err">{err}</span>}
    </label>
  );
}
