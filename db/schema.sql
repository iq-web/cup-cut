-- CUP CUT: booking tables. Everything is prefixed cc_ and lives beside the other sites in the shared project.
-- Visitors never touch a table directly: they call cc_book / cc_week / cc_mark_wa / cc_leave.

create schema if not exists cc_private;
revoke all on schema cc_private from public;
grant usage on schema cc_private to authenticated;

-- ---------- tables ----------
create table public.cc_content (
  id smallint primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now()
);

create table public.cc_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.cc_bookings (
  id text primary key check (id ~ '^CC-[A-Z0-9]{5,8}$'),
  type text not null default 'booking' check (type in ('booking', 'course')),
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 2 and 60),
  phone text check (phone ~ '^07[0-9]{9}$'),
  service text check (char_length(service) <= 40),
  barber text check (char_length(barber) <= 40),
  day date,
  at smallint check (at between 0 and 2160),        -- minutes since midnight of "day"; may pass 1440 when the shop closes after midnight
  mins smallint check (mins between 10 and 240),    -- how long the chair is held
  total integer not null default 0 check (total between 0 and 10000000),
  status text not null default 'new' check (status in ('new', 'confirmed', 'done', 'noshow', 'cancelled')),
  wa boolean not null default false,                -- WhatsApp was opened with the booking message
  wa_at timestamptz,
  note text check (char_length(note) <= 300),
  lang text not null default 'ar' check (lang in ('ar', 'ckb', 'en')),
  check (type = 'course' or (service is not null and barber is not null and day is not null and at is not null and mins is not null))
);
create index cc_bookings_day_idx on public.cc_bookings (day, barber);
create index cc_bookings_created_idx on public.cc_bookings (created_at desc);
create index cc_bookings_phone_idx on public.cc_bookings (phone);

-- ---------- helpers (not reachable from the API) ----------
create function cc_private.is_admin() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.cc_admins where user_id = (select auth.uid())) $$;

-- does this booking still hold its hour? new ones hold it for 15 minutes unless WhatsApp was opened
create function cc_private.holds(p_status text, p_wa boolean, p_created timestamptz) returns boolean
language sql stable set search_path = '' as
$$ select p_status not in ('cancelled', 'noshow') and (p_wa or p_status in ('confirmed', 'done') or p_created > now() - interval '15 minutes') $$;

create function cc_private.today() returns date
language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Baghdad')::date $$;

-- is the barber working that day, at that hour? (from / to: his own hours, when they differ from the shop's)
create function cc_private.works(b jsonb, d date, m int, st int) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(b ->> 'on', 'true') <> 'false' and m >= coalesce((b ->> 'from')::int, 0) and m + st <= coalesce((b ->> 'to')::int, 100000)
  and not coalesce(case b -> 'pause' ->> 't'
    when 'manual' then true
    when 'dates' then d between (b -> 'pause' ->> 'from')::date and (b -> 'pause' ->> 'to')::date
    when 'weekly' then exists (select 1 from jsonb_array_elements_text(b -> 'pause' -> 'days') x where x::int = extract(dow from d)::int)
    else false end, false) $$;

-- the barber's price for a service, null when he does not offer it
create function cc_private.price(b jsonb, s text) returns integer
language sql immutable set search_path = '' as $$
  select (o ->> 'p')::int from jsonb_array_elements(case when jsonb_typeof(b -> 'offers') = 'array' then b -> 'offers' else '[]'::jsonb end) o where o ->> 's' = s limit 1 $$;

create function cc_private.busy(p_barber text, p_day date, p_at int, p_mins int, p_skip text default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.cc_bookings b
    where b.type = 'booking' and b.barber = p_barber and b.day = p_day and b.id is distinct from p_skip
      and b.at < p_at + p_mins and p_at < b.at + b.mins and cc_private.holds(b.status, b.wa, b.created_at)) $$;

create function cc_private.touch() returns trigger
language plpgsql set search_path = '' as $$ begin new.updated_at := now(); return new; end $$;
create trigger cc_content_touch before update on public.cc_content for each row execute function cc_private.touch();

-- an admin cannot bring back a booking whose hour now belongs to someone else
create function cc_private.guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.type = 'booking' and cc_private.holds(new.status, new.wa, new.created_at) then
    perform pg_advisory_xact_lock(hashtext('cc:' || new.day));
    if cc_private.busy(new.barber, new.day, new.at, new.mins, new.id) then raise exception 'slot_taken'; end if;
  end if;
  return new;
end $$;
create trigger cc_bookings_guard before update of status, barber, day, at on public.cc_bookings for each row execute function cc_private.guard();

-- ---------- against floods ----------
-- Which request came from which connection, for eight days. The address itself is never kept, only a scrambled form of it.
create table cc_private.asks (id text primary key, ip text, at timestamptz not null default now());
create index cc_asks_ip_idx on cc_private.asks (ip, at);
alter table cc_private.asks enable row level security;
create table cc_private.salt (one boolean primary key default true check (one), v text not null default gen_random_uuid()::text);
alter table cc_private.salt enable row level security;
insert into cc_private.salt default values;

-- The visitor's connection, scrambled. The address is the one Cloudflare saw, which a visitor cannot invent. An IPv6 line counts as one (/64).
create function cc_private.line() returns text
language plpgsql stable security definer set search_path = '' as $$
declare a inet;
begin
  a := (nullif(current_setting('request.headers', true), '')::json ->> 'cf-connecting-ip')::inet;
  if a is null then return null; end if;
  if family(a) = 6 then a := network(set_masklen(a, 64)); end if;
  return md5((select v from cc_private.salt) || a::text);
exception when others then return null; end $$;

-- What people type, without control signs, invisible signs and signs that turn the direction of the text around. Kurdish needs U+200C, so that one stays.
create function cc_private.plain(t text) returns text
language sql immutable set search_path = '' as
$$ select regexp_replace(replace(t, chr(13), ''), '[\u0001-\u0009\u000b-\u001f\u007f-\u009f\u00ad\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff]', '', 'g') $$;

-- ---------- the one-time link that makes the admin's account ----------
-- Only a scrambled form of the link's token is kept. Used by the server function db/functions/cc-first-admin, by nobody else.
-- A new link: insert into cc_private.invites (hash) values (encode(sha256(convert_to('<token>', 'UTF8')), 'hex'));
create table cc_private.invites (hash text primary key, until timestamptz not null default now() + interval '7 days');
alter table cc_private.invites enable row level security;
create function public.cc_invite_open(p_token text) returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from cc_private.invites where hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') and until > now()) $$;
create function public.cc_invite_use(p_token text, p_user uuid) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from cc_private.invites where hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') and until > now();
  if not found then return false; end if;
  insert into public.cc_admins (user_id) values (p_user) on conflict do nothing;
  return true;
end $$;
revoke all on cc_private.invites from public, anon, authenticated;
revoke execute on function public.cc_invite_open(text), public.cc_invite_use(text, uuid) from public, anon, authenticated;
grant execute on function public.cc_invite_open(text), public.cc_invite_use(text, uuid) to service_role;

-- ---------- what the site calls ----------
-- hours already held this week; no customer details
create function public.cc_week() returns table (day date, at smallint, mins smallint, barber text)
language sql stable security definer set search_path = '' as $$
  select b.day, b.at, b.mins, b.barber from public.cc_bookings b
  where b.type = 'booking' and b.day between cc_private.today() - 1 and cc_private.today() + 6 and cc_private.holds(b.status, b.wa, b.created_at) $$;

-- p: {id, type, name, phone, note, lang, service, barber | "any", day, at}
create function public.cc_book(p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  c jsonb; adm boolean := cc_private.is_admin();
  code text := p ->> 'id'; kind text := coalesce(p ->> 'type', 'booking');
  nm text := btrim(regexp_replace(cc_private.plain(left(coalesce(p ->> 'name', ''), 400)), '\s+', ' ', 'g')); ph text := nullif(p ->> 'phone', ''); nt text := nullif(btrim(cc_private.plain(left(coalesce(p ->> 'note', ''), 2000))), '');
  lg text := case when p ->> 'lang' in ('ar', 'ckb', 'en') then p ->> 'lang' else 'ar' end;
  svc text := p ->> 'service'; bar text := p ->> 'barber'; d date; m int; op int; cl int; st int; cost int; low int; b jsonb;
  today date := cc_private.today(); nowm int := extract(hour from now() at time zone 'Asia/Baghdad')::int * 60 + extract(minute from now() at time zone 'Asia/Baghdad')::int;
  old public.cc_bookings; net text;
begin
  if code is null or code !~ '^CC-[A-Z0-9]{5,8}$' then raise exception 'bad_code'; end if;
  if char_length(nm) not between 2 and 60 or char_length(translate(nm, chr(8204) || chr(8205) || ' ', '')) < 2 then raise exception 'bad_name'; end if;
  if (ph is null and not adm) or ph !~ '^07[0-9]{9}$' then raise exception 'bad_phone'; end if;
  if char_length(nt) > 300 then raise exception 'bad_note'; end if;
  if kind not in ('booking', 'course') then raise exception 'bad_type'; end if;

  -- the same request sent twice (weak network) must not book twice
  perform pg_advisory_xact_lock(hashtext('cc:id:' || code));
  select * into old from public.cc_bookings where id = code;
  if found then
    if old.phone is not distinct from ph and old.type = kind then return jsonb_build_object('id', old.id, 'barber', old.barber, 'total', old.total, 'again', true); end if;
    raise exception 'code_used';
  end if;

  -- Nobody can fill the week. Real days here are about 50 bookings; whoever is refused still gets the ready WhatsApp message from the site.
  -- Visitors are counted one after the other, so many requests at the same moment do not slip through together. Cancelled ones count too.
  if not adm then
    perform pg_advisory_xact_lock(hashtext('cc:visitors'));
    if (select count(*) from public.cc_bookings x where x.created_at > now() - interval '10 minutes') >= 40
      or (select count(*) from public.cc_bookings x where x.created_at > now() - interval '1 day') >= 200 then raise exception 'too_busy'; end if;
    net := cc_private.line();
    -- one connection: many phones of one mobile company may share it, so a little more than one person needs
    if net is not null and ((select count(*) from cc_private.asks a where a.ip = net and a.at > now() - interval '10 minutes') >= 8
      or (select count(*) from cc_private.asks a where a.ip = net and a.at > now() - interval '1 day') >= 30
      or (select count(*) from cc_private.asks a join public.cc_bookings x on x.id = a.id where a.ip = net and x.type = 'booking' and x.status = 'new' and x.day >= today and cc_private.holds(x.status, x.wa, x.created_at)) >= 15) then raise exception 'too_busy'; end if;
    delete from cc_private.asks a where a.at < now() - interval '8 days';
  end if;

  select data into c from public.cc_content where id = 1;

  if kind = 'course' then
    if coalesce(c -> 'course' ->> 'on', 'true') = 'false' then raise exception 'course_off'; end if;
    if not adm and (select count(*) from public.cc_bookings x where x.type = 'course' and x.phone = ph and x.created_at > now() - interval '1 day') >= 3 then raise exception 'too_many'; end if;
    cost := coalesce((c -> 'course' ->> 'price')::int, 0);
    insert into public.cc_bookings (id, type, name, phone, note, lang, total) values (code, 'course', nm, ph, nt, lg, cost);
    if not adm then insert into cc_private.asks (id, ip) values (code, net) on conflict (id) do update set ip = excluded.ip, at = now(); end if;
    return jsonb_build_object('id', code, 'total', cost);
  end if;

  begin d := (p ->> 'day')::date; m := (p ->> 'at')::int; exception when others then raise exception 'bad_time'; end;
  op := coalesce((c -> 'hours' ->> 'open')::int, 720); cl := coalesce((c -> 'hours' ->> 'close')::int, 1440); st := greatest(10, coalesce((c -> 'hours' ->> 'step')::int, 60));
  if d is null or not isfinite(d) or m is null or m < op or m + st > cl or (m - op) % st <> 0 then raise exception 'bad_time'; end if;
  -- an admin may still write down the customer who is in the chair now
  if d > today + 6 or (d - today) * 1440 + m + (case when adm then st - 1 else 0 end) <= nowm then raise exception 'past'; end if;
  if exists (select 1 from jsonb_array_elements_text(coalesce(c -> 'hours' -> 'closed', '[]'::jsonb)) x where x::int = extract(dow from d)::int) then raise exception 'closed_day'; end if;
  if not exists (select 1 from jsonb_array_elements(coalesce(c -> 'services', '[]'::jsonb)) x where x ->> 'id' = svc and coalesce(x ->> 'on', 'true') <> 'false') then raise exception 'bad_service'; end if;

  perform pg_advisory_xact_lock(hashtext('cc:' || d));
  if not adm and (select count(*) from public.cc_bookings x where x.type = 'booking' and x.phone = ph and x.day >= today and cc_private.holds(x.status, x.wa, x.created_at) and x.status in ('new', 'confirmed')) >= 5 then raise exception 'too_many'; end if;

  if bar = 'any' then -- the free barber at the standard (lowest) price who has the fewest bookings that day
    select min(cc_private.price(x, svc)) into low from jsonb_array_elements(c -> 'barbers') x where coalesce(x ->> 'on', 'true') <> 'false';
    select x into b from jsonb_array_elements(c -> 'barbers') x
      where cc_private.price(x, svc) = low and cc_private.works(x, d, m, st) and not cc_private.busy(x ->> 'id', d, m, st)
      order by (select count(*) from public.cc_bookings k where k.type = 'booking' and k.day = d and k.barber = x ->> 'id' and cc_private.holds(k.status, k.wa, k.created_at)), random() limit 1;
    if b is null then raise exception 'slot_taken'; end if;
    bar := b ->> 'id';
  else
    select x into b from jsonb_array_elements(coalesce(c -> 'barbers', '[]'::jsonb)) x where x ->> 'id' = bar limit 1;
    if b is null or not cc_private.works(b, d, m, st) then raise exception 'barber_off'; end if;
    if cc_private.busy(bar, d, m, st) then raise exception 'slot_taken'; end if;
  end if;
  cost := cc_private.price(b, svc);
  if cost is null then raise exception 'bad_service'; end if;

  insert into public.cc_bookings (id, name, phone, note, lang, service, barber, day, at, mins, total, status, wa, wa_at)
  values (code, nm, ph, nt, lg, svc, bar, d, m, st, cost, case when adm then 'confirmed' else 'new' end, adm, case when adm then now() end);
  if not adm then insert into cc_private.asks (id, ip) values (code, net) on conflict (id) do update set ip = excluded.ip, at = now(); end if;
  return jsonb_build_object('id', code, 'barber', bar, 'total', cost);
end $$;

-- the customer opened WhatsApp: the hour is his for good, unless the 15 minutes passed and someone else took it
create function public.cc_mark_wa(p_id text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare r public.cc_bookings;
begin
  select * into r from public.cc_bookings where id = p_id and created_at > now() - interval '3 hours' and status in ('new', 'confirmed') for update;
  if not found then return false; end if;
  if r.wa then return true; end if;
  if r.type = 'booking' then
    perform pg_advisory_xact_lock(hashtext('cc:' || r.day));
    if cc_private.busy(r.barber, r.day, r.at, r.mins, r.id) then return false; end if;
  end if;
  update public.cc_bookings set wa = true, wa_at = now() where id = p_id;
  return true;
end $$;

-- The visitor left without sending the message: nothing is booked, so the hour is free again at once.
-- Only a booking that nobody at the salon has touched yet, and only in its first three hours; the panel still shows it as cancelled.
create function public.cc_leave(p_id text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.cc_bookings set status = 'cancelled' where id = p_id and status = 'new' and created_at > now() - interval '3 hours';
  return found;
end $$;

create function public.cc_am_admin() returns boolean
language sql stable set search_path = '' as $$ select cc_private.is_admin() $$;

-- ---------- who may do what ----------
revoke all on public.cc_content, public.cc_admins, public.cc_bookings from anon, authenticated;
grant select on public.cc_content to anon, authenticated;
grant update (data) on public.cc_content to authenticated;
grant select on public.cc_admins to authenticated;
grant select, delete on public.cc_bookings to authenticated;
grant update (status, note) on public.cc_bookings to authenticated;

alter table public.cc_content enable row level security;
alter table public.cc_admins enable row level security;
alter table public.cc_bookings enable row level security;
create policy "cc anyone reads content" on public.cc_content for select to anon, authenticated using (true);
create policy "cc admins update content" on public.cc_content for update to authenticated using ((select cc_private.is_admin())) with check ((select cc_private.is_admin()));
create policy "cc admins read self" on public.cc_admins for select to authenticated using (user_id = (select auth.uid()));
create policy "cc admins read bookings" on public.cc_bookings for select to authenticated using ((select cc_private.is_admin()));
create policy "cc admins update bookings" on public.cc_bookings for update to authenticated using ((select cc_private.is_admin())) with check ((select cc_private.is_admin()));
create policy "cc admins delete bookings" on public.cc_bookings for delete to authenticated using ((select cc_private.is_admin()));

revoke execute on all functions in schema cc_private from public, anon, authenticated;
grant execute on function cc_private.is_admin() to authenticated;
revoke execute on function public.cc_book(jsonb), public.cc_week(), public.cc_mark_wa(text), public.cc_leave(text), public.cc_am_admin() from public;
grant execute on function public.cc_book(jsonb), public.cc_week(), public.cc_mark_wa(text), public.cc_leave(text) to anon, authenticated;
revoke execute on function public.cc_am_admin() from anon;
grant execute on function public.cc_am_admin() to authenticated;

-- ---------- photos ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cc-photos', 'cc-photos', true, 3145728, array['image/jpeg', 'image/png', 'image/webp']);
create policy "cc admins upload photos" on storage.objects for insert to authenticated with check (bucket_id = 'cc-photos' and (select cc_private.is_admin()));
create policy "cc admins change photos" on storage.objects for update to authenticated using (bucket_id = 'cc-photos' and (select cc_private.is_admin()));
create policy "cc admins delete photos" on storage.objects for delete to authenticated using (bucket_id = 'cc-photos' and (select cc_private.is_admin()));
create policy "cc admins list photos" on storage.objects for select to authenticated using (bucket_id = 'cc-photos' and (select cc_private.is_admin()));
