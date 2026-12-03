-- Tattoo Manager schema. Paste this whole file into Supabase → SQL Editor → Run.
-- Security model:
--   * The artist logs in (Supabase Auth). Logged-in users can do everything.
--   * Clients never log in. They reach their enquiry by an unguessable token in their link,
--     and can only act through the security-definer functions at the bottom of this file.
--   * Turn OFF public sign-ups (Authentication → Providers → Email → "Allow new users to sign up")
--     after creating the artist's account, otherwise anyone could register and see enquiries.

create table if not exists settings (
  id int primary key default 1 check (id = 1),
  studio_name text not null default 'Ink Studio',
  artist_name text not null default '',
  monzo_link text not null default '',
  default_deposit numeric not null default 30,
  books_mode text not null default 'waitlist' check (books_mode in ('open', 'waitlist', 'closed')),
  waitlist_message text not null default '',
  books_closed_message text not null default 'My books are closed right now.',
  booking_policy text not null default '',
  aftercare text not null default ''
);
insert into settings (id) values (1) on conflict do nothing;

create table if not exists enquiries (
  id uuid primary key default gen_random_uuid(),
  ref serial unique,
  token text not null unique default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now(),
  name text not null,
  email text not null,
  phone text not null default '',
  dob date,
  contact_method text not null default 'instagram' check (contact_method in ('instagram', 'whatsapp', 'text', 'messenger')),
  contact_handle text not null default '',
  returning boolean not null default false,
  session_type text not null default 'custom' check (session_type in ('custom', 'bottomless', 'flash')),
  bottomless_hours int,
  description text not null,
  placement text not null default '',
  size text not null default '',
  colour text not null default 'unsure' check (colour in ('black_grey', 'colour', 'unsure')),
  is_coverup boolean not null default false,
  timing text not null default '',
  flexibility text not null default '',
  availability text not null default '',
  status text not null default 'new'
    check (status in ('waitlist', 'new', 'messaged', 'quoted', 'booked', 'in_progress', 'completed', 'declined')),
  sessions_estimate int,
  hours_per_session numeric,
  price_estimate text not null default '',
  deposit_amount numeric,
  deposit_paid_at timestamptz,
  client_says_paid_at timestamptz,
  notes text not null default ''
);

create table if not exists photos (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references enquiries(id) on delete cascade,
  path text not null,
  uploaded_by text not null default 'client' check (uploaded_by in ('client', 'artist')),
  created_at timestamptz not null default now()
);

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references enquiries(id) on delete cascade,
  sender text not null check (sender in ('client', 'artist')),
  body text not null check (length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references enquiries(id) on delete cascade,
  starts_at timestamptz not null,
  duration_hours numeric not null check (duration_hours > 0),
  status text not null default 'scheduled' check (status in ('scheduled', 'done', 'cancelled'))
);

-- Her portfolio on the public site. Empty = the site shows the starter set bundled with the code.
create table if not exists portfolio (
  id uuid primary key default gen_random_uuid(),
  url text not null,
  path text, -- storage path for uploads; null for the bundled starter images
  caption text not null default '',
  style text not null default 'floral' check (style in ('floral', 'ornamental', 'illustrative', 'script')),
  featured boolean not null default false,
  position int not null default 0,
  created_at timestamptz not null default now()
);

-- Flash designs clients can try on with their camera. Images live in the public portfolio bucket under flash/.
create table if not exists flash (
  id uuid primary key default gen_random_uuid(),
  url text not null,
  path text,
  name text not null default '',
  position int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists photos_enquiry on photos(enquiry_id);
create index if not exists messages_enquiry on messages(enquiry_id, created_at);
create index if not exists sessions_enquiry on sessions(enquiry_id, starts_at);

-- Row level security: only the logged-in artist touches tables directly.
alter table settings enable row level security;
alter table enquiries enable row level security;
alter table photos enable row level security;
alter table messages enable row level security;
alter table sessions enable row level security;
alter table portfolio enable row level security;
alter table flash enable row level security;

drop policy if exists artist_all on settings;
create policy artist_all on settings for all to authenticated using (true) with check (true);
drop policy if exists public_read on settings;
create policy public_read on settings for select to anon using (true);
drop policy if exists artist_all on enquiries;
create policy artist_all on enquiries for all to authenticated using (true) with check (true);
drop policy if exists artist_all on photos;
create policy artist_all on photos for all to authenticated using (true) with check (true);
drop policy if exists artist_all on messages;
create policy artist_all on messages for all to authenticated using (true) with check (true);
drop policy if exists artist_all on sessions;
create policy artist_all on sessions for all to authenticated using (true) with check (true);
drop policy if exists artist_all on portfolio;
create policy artist_all on portfolio for all to authenticated using (true) with check (true);
drop policy if exists public_read on portfolio;
create policy public_read on portfolio for select to anon using (true);
drop policy if exists artist_all on flash;
create policy artist_all on flash for all to authenticated using (true) with check (true);
drop policy if exists public_read on flash;
create policy public_read on flash for select to anon using (true);

-- Private photo bucket. Clients may upload (insert) but not list or read; the artist reads via signed URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do nothing;

-- Public bucket for portfolio images; only the artist can write to it.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portfolio', 'portfolio', true, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
drop policy if exists "artist manages portfolio" on storage.objects;
create policy "artist manages portfolio" on storage.objects for all to authenticated
  using (bucket_id = 'portfolio') with check (bucket_id = 'portfolio');

drop policy if exists "anyone can upload photos" on storage.objects;
create policy "anyone can upload photos" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'photos');
drop policy if exists "artist reads photos" on storage.objects;
create policy "artist reads photos" on storage.objects for select to authenticated
  using (bucket_id = 'photos');
drop policy if exists "artist deletes photos" on storage.objects;
create policy "artist deletes photos" on storage.objects for delete to authenticated
  using (bucket_id = 'photos');

-- ===== Client-facing functions (run as owner, check the token) =====

create or replace function submit_enquiry(p jsonb)
returns json language plpgsql security definer set search_path = public as $$
declare e enquiries; m text;
begin
  select books_mode into m from settings where id = 1;
  if m = 'closed' then
    raise exception 'Books are closed';
  end if;
  insert into enquiries (name, email, phone, dob, contact_method, contact_handle, returning, session_type, bottomless_hours,
                         description, placement, size, colour, is_coverup, timing, flexibility, availability, status)
  values (
    left(p->>'name', 200), left(p->>'email', 200), left(coalesce(p->>'phone', ''), 50),
    nullif(p->>'dob', '')::date, coalesce(p->>'contact_method', 'instagram'), left(coalesce(p->>'contact_handle', ''), 200),
    coalesce((p->>'returning')::boolean, false), coalesce(p->>'session_type', 'custom'), nullif(p->>'bottomless_hours', '')::int,
    left(p->>'description', 4000), left(coalesce(p->>'placement', ''), 500), left(coalesce(p->>'size', ''), 100),
    coalesce(p->>'colour', 'unsure'), coalesce((p->>'is_coverup')::boolean, false),
    left(coalesce(p->>'timing', ''), 200), left(coalesce(p->>'flexibility', ''), 200), left(coalesce(p->>'availability', ''), 1000),
    case when m = 'waitlist' then 'waitlist' else 'new' end
  ) returning * into e;
  return json_build_object('token', e.token, 'ref', e.ref);
end $$;

create or replace function get_portal(p_token text)
returns json language plpgsql security definer set search_path = public as $$
declare e enquiries;
begin
  select * into e from enquiries where token = p_token;
  if not found then return null; end if;
  return json_build_object(
    'enquiry', to_jsonb(e) - 'notes' - 'id',
    'messages', coalesce((select json_agg(m order by m.created_at) from messages m where m.enquiry_id = e.id), '[]'),
    'sessions', coalesce((select json_agg(s order by s.starts_at) from sessions s
                          where s.enquiry_id = e.id and s.status <> 'cancelled'), '[]'),
    'photo_count', (select count(*) from photos where enquiry_id = e.id),
    'settings', (select to_jsonb(st) - 'id' from settings st where id = 1)
  );
end $$;

create or replace function client_post_message(p_token text, p_body text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into messages (enquiry_id, sender, body)
  select id, 'client', left(p_body, 4000) from enquiries where token = p_token;
end $$;

create or replace function client_mark_paid(p_token text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update enquiries set client_says_paid_at = now() where token = p_token;
end $$;

create or replace function client_add_photo(p_token text, p_path text)
returns void language plpgsql security definer set search_path = public as $$
begin
  -- path must sit in this enquiry's folder
  if p_path not like p_token || '/%' then raise exception 'bad path'; end if;
  insert into photos (enquiry_id, path, uploaded_by)
  select id, p_path, 'client' from enquiries where token = p_token;
end $$;

grant execute on function submit_enquiry(jsonb), get_portal(text), client_post_message(text, text),
  client_mark_paid(text), client_add_photo(text, text) to anon, authenticated;
