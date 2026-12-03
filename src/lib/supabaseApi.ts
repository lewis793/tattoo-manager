import { createClient } from '@supabase/supabase-js';
import { SEED_PORTFOLIO } from '../content/site';
import type { Api, EnquirySummary, FlashDesign, Message, PortalView, PortfolioItem, Session, Settings, UpcomingSession } from './types';

export function makeSupabaseApi(url: string, anonKey: string): Api {
  const sb = createClient(url, anonKey);

  const check = <T>(r: { data: T; error: { message: string } | null }): T => {
    if (r.error) throw new Error(r.error.message);
    return r.data;
  };

  async function uploadForToken(token: string, files: File[]) {
    for (const f of files) {
      const ext = (f.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
      const path = `${token}/${crypto.randomUUID()}.${ext}`;
      check(await sb.storage.from('photos').upload(path, f, { contentType: f.type || 'image/jpeg' }));
      check(await sb.rpc('client_add_photo', { p_token: token, p_path: path }));
    }
  }

  const isSeedId = (id: string) => /^s\d+$/.test(id);
  const seedUrl = (id: string) => SEED_PORTFOLIO.find((p) => p.id === id)?.url ?? '';
  async function ensureSeeded() {
    const existing = check(await sb.from('portfolio').select('id').limit(1)) as unknown[];
    if (!existing.length) check(await sb.from('portfolio').insert(SEED_PORTFOLIO.map(({ id: _id, ...p }) => p)));
  }

  return {
    mode: 'supabase',
    async getSettings() {
      return check(await sb.from('settings').select('*').eq('id', 1).single()) as Settings;
    },
    async submitEnquiry(input, files) {
      const res = check(await sb.rpc('submit_enquiry', { p: input })) as { token: string; ref: number };
      await uploadForToken(res.token, files);
      return res;
    },
    async getPortal(token) {
      return check(await sb.rpc('get_portal', { p_token: token })) as PortalView | null;
    },
    async clientPostMessage(token, body) {
      check(await sb.rpc('client_post_message', { p_token: token, p_body: body }));
    },
    async clientMarkPaid(token) {
      check(await sb.rpc('client_mark_paid', { p_token: token }));
    },
    clientUploadPhotos: uploadForToken,

    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
    },
    async signOut() { await sb.auth.signOut(); },
    async isSignedIn() {
      const { data } = await sb.auth.getSession();
      return !!data.session;
    },
    async listEnquiries() {
      const rows = check(
        await sb.from('enquiries')
          .select('*, photos(count), messages(sender, created_at), sessions(starts_at, status)')
          .order('created_at', { ascending: false }),
      ) as any[];
      const nowIso = new Date().toISOString();
      return rows.map(({ photos, messages, sessions, ...e }) => {
        const msgs = (messages as Pick<Message, 'sender' | 'created_at'>[]).sort((a, b) => a.created_at.localeCompare(b.created_at));
        const upcoming = (sessions as Pick<Session, 'starts_at' | 'status'>[])
          .filter((s) => s.status === 'scheduled' && s.starts_at > nowIso)
          .map((s) => s.starts_at).sort();
        return {
          ...e,
          photo_count: photos?.[0]?.count ?? 0,
          awaiting_reply: msgs.length > 0 && msgs[msgs.length - 1].sender === 'client',
          next_session: upcoming[0] ?? null,
        } as EnquirySummary;
      });
    },
    async getEnquiry(id) {
      const enquiry = check(await sb.from('enquiries').select('*').eq('id', id).maybeSingle());
      if (!enquiry) return null;
      const [photos, messages, sessions] = await Promise.all([
        sb.from('photos').select('*').eq('enquiry_id', id).order('created_at'),
        sb.from('messages').select('*').eq('enquiry_id', id).order('created_at'),
        sb.from('sessions').select('*').eq('enquiry_id', id).order('starts_at'),
      ]);
      const photoRows = check(photos) as { id: string; path: string; enquiry_id: string; uploaded_by: 'client' | 'artist'; created_at: string }[];
      let urls: Record<string, string> = {};
      if (photoRows.length) {
        const signed = check(await sb.storage.from('photos').createSignedUrls(photoRows.map((p) => p.path), 3600));
        urls = Object.fromEntries((signed ?? []).map((s) => [s.path ?? '', s.signedUrl]));
      }
      return {
        enquiry,
        photos: photoRows.map((p) => ({ ...p, url: urls[p.path] ?? '' })),
        messages: check(messages) as Message[],
        sessions: check(sessions) as Session[],
      };
    },
    async updateEnquiry(id, patch) {
      const { id: _i, ref: _r, token: _t, created_at: _c, ...rest } = patch as any;
      check(await sb.from('enquiries').update(rest).eq('id', id));
    },
    async artistPostMessage(id, body) {
      check(await sb.from('messages').insert({ enquiry_id: id, sender: 'artist', body }));
    },
    async addSession(id, starts_at, duration_hours) {
      check(await sb.from('sessions').insert({ enquiry_id: id, starts_at, duration_hours }));
    },
    async updateSession(sid, patch) {
      check(await sb.from('sessions').update(patch).eq('id', sid));
    },
    async deleteSession(sid) {
      check(await sb.from('sessions').delete().eq('id', sid));
    },
    async listSessions(from, to) {
      const rows = check(
        await sb.from('sessions').select('*, enquiries(ref, name)')
          .neq('status', 'cancelled').gte('starts_at', from).lt('starts_at', to).order('starts_at'),
      ) as any[];
      return rows.map(({ enquiries, ...s }) => ({ ...s, ref: enquiries?.ref, name: enquiries?.name }) as UpcomingSession);
    },
    async saveSettings(s) {
      check(await sb.from('settings').update(s).eq('id', 1));
    },
    async listPortfolio() {
      const rows = check(await sb.from('portfolio').select('*').order('position')) as PortfolioItem[];
      return rows.length ? rows : SEED_PORTFOLIO; // until she adds her own
    },
    async addPortfolio(file, caption, style) {
      // The first edit copies the starter set into the table, so nothing disappears from the site.
      await ensureSeeded();
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
      const path = `${crypto.randomUUID()}.${ext}`;
      check(await sb.storage.from('portfolio').upload(path, file, { contentType: file.type || 'image/jpeg' }));
      const url = sb.storage.from('portfolio').getPublicUrl(path).data.publicUrl;
      const top = check(await sb.from('portfolio').select('position').order('position').limit(1)) as { position: number }[];
      check(await sb.from('portfolio').insert({ url, path, caption, style, featured: false, position: (top[0]?.position ?? 0) - 1 }));
    },
    async updatePortfolio(id, patch) {
      await ensureSeeded();
      const { id: _id, ...rest } = patch;
      check(await sb.from('portfolio').update(rest).eq(isSeedId(id) ? 'url' : 'id', isSeedId(id) ? seedUrl(id) : id));
    },
    async deletePortfolio(id) {
      await ensureSeeded();
      const col = isSeedId(id) ? 'url' : 'id';
      const val = isSeedId(id) ? seedUrl(id) : id;
      const row = check(await sb.from('portfolio').select('path').eq(col, val).maybeSingle()) as { path: string | null } | null;
      if (row?.path) await sb.storage.from('portfolio').remove([row.path]);
      check(await sb.from('portfolio').delete().eq(col, val));
    },
    async listFlash() {
      return check(await sb.from('flash').select('id, url, name, position').order('position')) as FlashDesign[];
    },
    async addFlash(file, name) {
      const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '');
      const path = `flash/${crypto.randomUUID()}.${ext}`;
      check(await sb.storage.from('portfolio').upload(path, file, { contentType: file.type || 'image/png' }));
      const url = sb.storage.from('portfolio').getPublicUrl(path).data.publicUrl;
      const top = check(await sb.from('flash').select('position').order('position').limit(1)) as { position: number }[];
      check(await sb.from('flash').insert({ url, path, name, position: (top[0]?.position ?? 0) - 1 }));
    },
    async updateFlash(id, patch) {
      const { id: _id, ...rest } = patch;
      check(await sb.from('flash').update(rest).eq('id', id));
    },
    async deleteFlash(id) {
      const row = check(await sb.from('flash').select('path').eq('id', id).maybeSingle()) as { path: string | null } | null;
      if (row?.path) await sb.storage.from('portfolio').remove([row.path]);
      check(await sb.from('flash').delete().eq('id', id));
    },
  };
}
