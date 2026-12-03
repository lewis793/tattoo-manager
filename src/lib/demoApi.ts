// Demo backend: everything lives in this browser's localStorage. Lets you try the app with zero setup.
import { SEED_PORTFOLIO } from '../content/site';
import {
  Api, DEFAULT_SETTINGS, Enquiry, EnquiryInput, FlashDesign, Message, Photo, PortfolioItem, Session, Settings,
} from './types';

interface DB {
  nextRef: number;
  enquiries: Enquiry[];
  photos: Photo[];
  messages: Message[];
  sessions: Session[];
  portfolio: PortfolioItem[];
  flash?: FlashDesign[];
  settings: Settings;
}

const KEY = 'tattoo-manager-demo-v2';
const AUTH_KEY = 'tattoo-manager-demo-auth';
const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
const token = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
const now = () => new Date().toISOString();
const daysFromNow = (d: number, hour = 11) => {
  const t = new Date();
  t.setDate(t.getDate() + d);
  t.setHours(hour, 0, 0, 0);
  return t.toISOString();
};

type Base = Omit<Enquiry, 'id' | 'ref' | 'token' | 'created_at' | 'status' | 'name' | 'email' | 'description'>;
const BLANK: Base = {
  phone: '07700 900000', dob: '1998-04-12', contact_method: 'instagram', contact_handle: '', returning: false,
  session_type: 'custom', bottomless_hours: null, placement: '', size: 'Palm (10cm)', colour: 'black_grey', is_coverup: false,
  timing: 'I’m flexible', flexibility: 'Very flexible', availability: '',
  sessions_estimate: null, hours_per_session: null, price_estimate: '', deposit_amount: null,
  deposit_paid_at: null, client_says_paid_at: null, notes: '',
};

function seed(): DB {
  const e1: Enquiry = {
    ...BLANK, id: uid(), ref: 1, token: token(), created_at: daysFromNow(-40), status: 'booked',
    name: 'Jess Carter', email: 'jess@example.com', contact_handle: '@jess.c', returning: true,
    description: 'Peony and snake wrapping around the forearm, fine line', placement: 'Left forearm', size: 'Book page (21cm)',
    sessions_estimate: 2, hours_per_session: 4, price_estimate: '£420', deposit_amount: 50, deposit_paid_at: daysFromNow(-5),
  };
  const e2: Enquiry = {
    ...BLANK, id: uid(), ref: 2, token: token(), created_at: daysFromNow(-20), status: 'quoted',
    name: 'Sam Okafor', email: 'sam@example.com', contact_handle: '@samok',
    session_type: 'bottomless', bottomless_hours: 3, size: 'Bottomless: multiple sizes',
    description: 'A patchwork of small bits: a stamp with a mountain, cherries, a little moth, my nan’s handwriting.',
    placement: 'Right arm, filling gaps', sessions_estimate: 1, hours_per_session: 3, price_estimate: '£150', deposit_amount: 30,
    client_says_paid_at: daysFromNow(0, 9),
  };
  const e3: Enquiry = {
    ...BLANK, id: uid(), ref: 3, token: token(), created_at: daysFromNow(-6), status: 'waitlist',
    name: 'Priya Shah', email: 'priya@example.com', contact_method: 'whatsapp', contact_handle: '07700 900123',
    description: 'Fine line wildflower bouquet with my daughter’s name in script under it', placement: 'Inner forearm',
    size: 'Hand (18cm)', timing: 'As soon as you’re taking bookings again', flexibility: 'Weekends preferred',
  };
  const e4: Enquiry = {
    ...BLANK, id: uid(), ref: 4, token: token(), created_at: daysFromNow(-2), status: 'waitlist',
    name: 'Ellie Morgan', email: 'ellie@example.com', contact_handle: '@elliemorg',
    description: 'Highland cow, black and grey, like the one on your page but with flowers in its fringe', placement: 'Calf',
    size: 'Phone (14cm)', flexibility: 'I’m limited to specific day/time', availability: 'Only Mondays, I work weekends',
  };
  return {
    nextRef: 5,
    enquiries: [e1, e2, e3, e4],
    photos: [],
    sessions: [
      { id: uid(), enquiry_id: e1.id, starts_at: daysFromNow(4, 13), duration_hours: 4, status: 'scheduled' },
      { id: uid(), enquiry_id: e1.id, starts_at: daysFromNow(25, 13), duration_hours: 4, status: 'scheduled' },
    ],
    messages: [
      { id: uid(), enquiry_id: e2.id, sender: 'artist', body: 'Love these! 3 hours should fit them all, £150. Deposit link is on this page 🖤', created_at: daysFromNow(-1) },
      { id: uid(), enquiry_id: e2.id, sender: 'client', body: 'Amazing, just paid the deposit 🙌', created_at: daysFromNow(0, 9) },
    ],
    portfolio: SEED_PORTFOLIO.map((p) => ({ ...p })),
    flash: [],
    settings: { ...DEFAULT_SETTINGS, monzo_link: 'https://monzo.me/yourname' },
  };
}

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as DB;
  } catch { /* fall through */ }
  const db = seed();
  save(db);
  return db;
}
function save(db: DB) {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    throw new Error('Demo storage is full. Try fewer or smaller photos.');
  }
}
function mutate<T>(fn: (db: DB) => T): T {
  const db = load();
  const r = fn(db);
  save(db);
  return r;
}

/** Shrink images so they fit in localStorage. */
async function toSmallDataUrl(file: File, max = 900, type = 'image/jpeg'): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL(type, 0.72);
}

const byToken = (db: DB, t: string) => db.enquiries.find((e) => e.token === t);

async function addPhotos(enquiryId: string, files: File[], by: Photo['uploaded_by']) {
  const urls = await Promise.all(files.map((f) => toSmallDataUrl(f)));
  mutate((db) => urls.forEach((url) => db.photos.push({ id: uid(), enquiry_id: enquiryId, url, uploaded_by: by, created_at: now() })));
}

export const demoApi: Api = {
  mode: 'demo',
  async getSettings() { return load().settings; },
  async listPortfolio() { return [...load().portfolio].sort((a, b) => a.position - b.position); },
  async submitEnquiry(input: EnquiryInput, files) {
    const e = mutate((db) => {
      if (db.settings.books_mode === 'closed') throw new Error('Books are closed');
      const e: Enquiry = {
        ...input, id: uid(), ref: db.nextRef++, token: token(), created_at: now(),
        status: db.settings.books_mode === 'waitlist' ? 'waitlist' : 'new',
        sessions_estimate: null, hours_per_session: null, price_estimate: '', deposit_amount: null,
        deposit_paid_at: null, client_says_paid_at: null, notes: '',
      };
      db.enquiries.push(e);
      return e;
    });
    await addPhotos(e.id, files, 'client');
    return { token: e.token, ref: e.ref };
  },
  async getPortal(t) {
    const db = load();
    const e = byToken(db, t);
    if (!e) return null;
    const { notes: _n, id: _i, ...pub } = e;
    return {
      enquiry: pub,
      messages: db.messages.filter((m) => m.enquiry_id === e.id),
      sessions: db.sessions.filter((s) => s.enquiry_id === e.id && s.status !== 'cancelled'),
      photo_count: db.photos.filter((p) => p.enquiry_id === e.id).length,
      settings: db.settings,
    };
  },
  async clientPostMessage(t, body) {
    mutate((db) => {
      const e = byToken(db, t);
      if (e) db.messages.push({ id: uid(), enquiry_id: e.id, sender: 'client', body, created_at: now() });
    });
  },
  async clientMarkPaid(t) {
    mutate((db) => { const e = byToken(db, t); if (e) e.client_says_paid_at = now(); });
  },
  async clientUploadPhotos(t, files) {
    const e = byToken(load(), t);
    if (e) await addPhotos(e.id, files, 'client');
  },

  async signIn(_email, password) {
    if (password !== 'demo') throw new Error('In demo mode the password is "demo".');
    localStorage.setItem(AUTH_KEY, '1');
  },
  async signOut() { localStorage.removeItem(AUTH_KEY); },
  async isSignedIn() { return localStorage.getItem(AUTH_KEY) === '1'; },
  async listEnquiries() {
    const db = load();
    return db.enquiries.map((e) => {
      const msgs = db.messages.filter((m) => m.enquiry_id === e.id);
      const upcoming = db.sessions
        .filter((s) => s.enquiry_id === e.id && s.status === 'scheduled' && s.starts_at > now())
        .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
      return {
        ...e,
        photo_count: db.photos.filter((p) => p.enquiry_id === e.id).length,
        awaiting_reply: msgs.length > 0 && msgs[msgs.length - 1].sender === 'client',
        next_session: upcoming[0]?.starts_at ?? null,
      };
    });
  },
  async getEnquiry(id) {
    const db = load();
    const enquiry = db.enquiries.find((e) => e.id === id);
    if (!enquiry) return null;
    return {
      enquiry,
      photos: db.photos.filter((p) => p.enquiry_id === id),
      messages: db.messages.filter((m) => m.enquiry_id === id),
      sessions: db.sessions.filter((s) => s.enquiry_id === id).sort((a, b) => a.starts_at.localeCompare(b.starts_at)),
    };
  },
  async updateEnquiry(id, patch) {
    mutate((db) => { const e = db.enquiries.find((x) => x.id === id); if (e) Object.assign(e, patch); });
  },
  async artistPostMessage(id, body) {
    mutate((db) => db.messages.push({ id: uid(), enquiry_id: id, sender: 'artist', body, created_at: now() }));
  },
  async addSession(id, starts_at, duration_hours) {
    mutate((db) => db.sessions.push({ id: uid(), enquiry_id: id, starts_at, duration_hours, status: 'scheduled' }));
  },
  async updateSession(sid, patch) {
    mutate((db) => { const s = db.sessions.find((x) => x.id === sid); if (s) Object.assign(s, patch); });
  },
  async deleteSession(sid) {
    mutate((db) => { db.sessions = db.sessions.filter((s) => s.id !== sid); });
  },
  async listSessions(from, to) {
    const db = load();
    return db.sessions
      .filter((s) => s.status !== 'cancelled' && s.starts_at >= from && s.starts_at < to)
      .map((s) => {
        const e = db.enquiries.find((x) => x.id === s.enquiry_id)!;
        return { ...s, ref: e.ref, name: e.name };
      })
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  },
  async saveSettings(s) { mutate((db) => { db.settings = s; }); },
  async addPortfolio(file, caption, style) {
    const url = await toSmallDataUrl(file, 1200);
    mutate((db) => {
      const top = Math.min(0, ...db.portfolio.map((p) => p.position)) - 1;
      db.portfolio.push({ id: uid(), url, caption, style, featured: false, position: top });
    });
  },
  async updatePortfolio(id, patch) {
    mutate((db) => { const p = db.portfolio.find((x) => x.id === id); if (p) Object.assign(p, patch); });
  },
  async deletePortfolio(id) {
    mutate((db) => { db.portfolio = db.portfolio.filter((p) => p.id !== id); });
  },
  async listFlash() { return [...(load().flash ?? [])].sort((a, b) => a.position - b.position); },
  async addFlash(file, name) {
    const url = await toSmallDataUrl(file, 900, 'image/png'); // PNG keeps transparency
    mutate((db) => {
      db.flash ??= [];
      const top = Math.min(0, ...db.flash.map((f) => f.position)) - 1;
      db.flash.push({ id: uid(), url, name, position: top });
    });
  },
  async updateFlash(id, patch) {
    mutate((db) => { const f = db.flash?.find((x) => x.id === id); if (f) Object.assign(f, patch); });
  },
  async deleteFlash(id) {
    mutate((db) => { db.flash = (db.flash ?? []).filter((f) => f.id !== id); });
  },
};
