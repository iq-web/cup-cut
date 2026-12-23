-- Local check of the booking rules. Run after schema.sql and seed.sql on an empty test database, never on the live one.
\set ON_ERROR_STOP 1
create temp table log (n serial, ok boolean, what text); grant all on log to anon, authenticated; grant usage on sequence log_n_seq to anon, authenticated;
create function pg_temp.t(what text, ok boolean) returns void language sql as $$ insert into log(ok, what) values (coalesce(ok, false), what) $$;
create function pg_temp.err(q text) returns text language plpgsql as $$ begin execute q; return 'none'; exception when others then return sqlerrm; end $$;
create function pg_temp.bk(id text, bar text, d int, m int, ph text default '07701234567', svc text default 'cut') returns text language plpgsql as $$
begin return public.cc_book(jsonb_build_object('id', id, 'name', 'زبون تجربة', 'phone', ph, 'service', svc, 'barber', bar, 'day', ((now() at time zone 'Asia/Baghdad')::date + d)::text, 'at', m))::text; exception when others then return sqlerrm; end $$;

insert into auth.users values ('00000000-0000-0000-0000-000000000001', 'admin@example.com'), ('00000000-0000-0000-0000-000000000002', 'other@example.com');
insert into public.cc_admins values ('00000000-0000-0000-0000-000000000001');

set role anon;
select pg_temp.t('visitor reads content', (select count(*) = 1 from public.cc_content));
select pg_temp.t('visitor cannot read bookings', pg_temp.err('select * from public.cc_bookings') like 'permission denied%');
select pg_temp.t('visitor cannot insert a row directly', pg_temp.err($$insert into public.cc_bookings(id,name,phone,type) values ('CC-AAAAA','abc','07701234567','course')$$) like 'permission denied%');
select pg_temp.t('visitor cannot change content', pg_temp.err($$update public.cc_content set data='{}'$$) like 'permission denied%');
select pg_temp.t('visitor cannot read admins', pg_temp.err('select * from public.cc_admins') like 'permission denied%');
select pg_temp.t('visitor cannot call private code', pg_temp.err($$select cc_private.is_admin()$$) like 'permission denied%');
select pg_temp.t('visitor cannot ask am_admin', pg_temp.err($$select public.cc_am_admin()$$) like 'permission denied%');
select pg_temp.t('books Sajjad at 15,000', pg_temp.bk('CC-TEST1', 'sajjad', 1, 1020)::jsonb = '{"id":"CC-TEST1","barber":"sajjad","total":15000}');
select pg_temp.t('same request twice returns the same booking', (pg_temp.bk('CC-TEST1', 'sajjad', 1, 1020)::jsonb ->> 'again') = 'true');
select pg_temp.t('same code, other phone refused', pg_temp.bk('CC-TEST1', 'sajjad', 1, 1080, '07709999999') = 'code_used');
select pg_temp.t('same hour refused', pg_temp.bk('CC-TEST2', 'sajjad', 1, 1020, '07701111111') = 'slot_taken');
select pg_temp.t('other barber, same hour allowed', pg_temp.bk('CC-TEST3', 'ali-hussein', 1, 1020, '07701111111')::jsonb ->> 'total' = '10000');
select pg_temp.t('week shows two taken hours, no customer data', (select count(*) = 2 from public.cc_week()));
select pg_temp.t('first free barber: never the 15,000 one', pg_temp.bk('CC-TEST4', 'any', 1, 1020, '07701111112')::jsonb ->> 'barber' in ('ali-mohammed', 'ahmed-khalid'));
select pg_temp.t('first free barber: second one', pg_temp.bk('CC-TEST5', 'any', 1, 1020, '07701111113')::jsonb ->> 'barber' in ('ali-mohammed', 'ahmed-khalid'));
select pg_temp.t('first free barber: hour is full', pg_temp.bk('CC-TEST6', 'any', 1, 1020, '07701111114') = 'slot_taken');
select pg_temp.t('skin care costs 25,000', pg_temp.bk('CC-TEST7', 'muntadhar', 1, 720, '07701111115', 'skin')::jsonb ->> 'total' = '25000');
select pg_temp.t('barber without that service refused', pg_temp.bk('CC-TEST8', 'sajjad', 1, 720, '07701111115', 'skin') = 'bad_service');
select pg_temp.t('unknown service refused', pg_temp.bk('CC-TEST8', 'sajjad', 1, 720, '07701111115', 'x') = 'bad_service');
select pg_temp.t('unknown barber refused', pg_temp.bk('CC-TEST8', 'nobody', 1, 720) = 'barber_off');
select pg_temp.t('before opening refused', pg_temp.bk('CC-TEST8', 'sajjad', 1, 660) = 'bad_time');
select pg_temp.t('after closing refused', pg_temp.bk('CC-TEST8', 'sajjad', 1, 1440) = 'bad_time');
select pg_temp.t('last hour (11 pm) allowed', pg_temp.bk('CC-TEST9', 'sajjad', 1, 1380, '07701111116')::jsonb ->> 'id' = 'CC-TEST9');
select pg_temp.t('half hour refused', pg_temp.bk('CC-TEST8', 'sajjad', 1, 750) = 'bad_time');
select pg_temp.t('yesterday refused', pg_temp.bk('CC-TEST8', 'sajjad', -1, 1020) = 'past');
select pg_temp.t('eighth day refused', pg_temp.bk('CC-TEST8', 'sajjad', 7, 1020) = 'past');
select pg_temp.t('seventh day allowed', pg_temp.bk('CC-TESTA', 'sajjad', 6, 1020, '07701111117')::jsonb ->> 'id' = 'CC-TESTA');
select pg_temp.t('bad phone refused', pg_temp.bk('CC-TEST8', 'sajjad', 2, 1020, '0770123') = 'bad_phone');
select pg_temp.t('missing phone refused', pg_temp.err($$select public.cc_book('{"id":"CC-TEST8","name":"abc"}')$$) = 'bad_phone');
select pg_temp.t('bad code refused', pg_temp.bk('hello', 'sajjad', 2, 1020) = 'bad_code');
select pg_temp.t('garbage day refused', pg_temp.err($$select public.cc_book('{"id":"CC-TEST8","name":"abc","phone":"07701234567","day":"x","at":"y"}')$$) = 'bad_time');
select pg_temp.t('empty request refused', pg_temp.err($$select public.cc_book('{}')$$) = 'bad_code');
select pg_temp.t('null request refused', pg_temp.err($$select public.cc_book(null)$$) = 'bad_code');
do $$ begin for i in 1..5 loop perform pg_temp.bk('CC-LIM0' || i, 'sajjad', 3, 720 + i * 60, '07702222222'); end loop; end $$;
select pg_temp.t('sixth open booking for one phone refused', pg_temp.bk('CC-LIM06', 'sajjad', 4, 1200, '07702222222') = 'too_many');
select pg_temp.t('course request saved', public.cc_book('{"id":"CC-CRS01","type":"course","name":"طالب","phone":"07703333333"}') = '{"id":"CC-CRS01","total":300000}');
select pg_temp.t('mark whatsapp', public.cc_mark_wa('CC-TEST1'));
select pg_temp.t('mark whatsapp on unknown code', not public.cc_mark_wa('CC-NOPE1'));
reset role;

-- a booking whose WhatsApp was never opened frees its hour after 15 minutes
update public.cc_bookings set created_at = now() - interval '16 minutes' where id in ('CC-TEST1', 'CC-TEST3');
set role anon;
select pg_temp.t('opened WhatsApp still holds the hour', pg_temp.bk('CC-HOLD1', 'sajjad', 1, 1020, '07704444444') = 'slot_taken');
select pg_temp.t('never opened: hour is free again', pg_temp.bk('CC-HOLD2', 'ali-hussein', 1, 1020, '07704444444')::jsonb ->> 'id' = 'CC-HOLD2');
select pg_temp.t('late WhatsApp cannot steal it back', not public.cc_mark_wa('CC-TEST3'));

-- who leaves without sending the message has no booking, and the hour is free at once
select pg_temp.t('a booking to leave again', pg_temp.bk('CC-LEAV1', 'ali-mohammed', 5, 900, '07705555555')::jsonb ->> 'id' = 'CC-LEAV1');
select pg_temp.t('its hour is held', pg_temp.bk('CC-LEAV2', 'ali-mohammed', 5, 900, '07706666666') = 'slot_taken');
select pg_temp.t('leaving, even after WhatsApp was opened', public.cc_mark_wa('CC-LEAV1') and public.cc_leave('CC-LEAV1'));
select pg_temp.t('the hour is free at once', pg_temp.bk('CC-LEAV2', 'ali-mohammed', 5, 900, '07706666666')::jsonb ->> 'id' = 'CC-LEAV2');
select pg_temp.t('leaving twice, or with an unknown code, does nothing', not public.cc_leave('CC-LEAV1') and not public.cc_leave('CC-NOPE1'));
reset role;
update public.cc_bookings set status = 'confirmed' where id = 'CC-LEAV2';
set role anon;
select pg_temp.t('what the salon has confirmed cannot be left from outside', not public.cc_leave('CC-LEAV2'));
reset role;

-- a signed-in stranger is not an admin
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002'; set role authenticated;
select pg_temp.t('stranger is not admin', not public.cc_am_admin());
select pg_temp.t('stranger sees no bookings', (select count(*) = 0 from public.cc_bookings));
with u as (update public.cc_content set data = '{}' returning 1) select pg_temp.t('stranger cannot change content', (select count(*) = 0 from u));
with u as (update public.cc_bookings set status = 'cancelled' returning 1) select pg_temp.t('stranger cannot change bookings', (select count(*) = 0 from u));
with u as (delete from public.cc_bookings returning 1) select pg_temp.t('stranger cannot delete bookings', (select count(*) = 0 from u));
select pg_temp.t('stranger cannot make himself admin', pg_temp.err($$insert into public.cc_admins values ('00000000-0000-0000-0000-000000000002')$$) like 'permission denied%');
select pg_temp.t('stranger cannot upload photos', pg_temp.err($$insert into storage.objects(bucket_id,name) values ('cc-photos','x.webp')$$) like '%row-level security%');
reset role;

-- the admin
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001'; set role authenticated;
select pg_temp.t('admin is admin', public.cc_am_admin());
select pg_temp.t('admin sees bookings', (select count(*) > 10 from public.cc_bookings));
with u as (update public.cc_bookings set status = 'cancelled' where id = 'CC-TEST1' returning 1) select pg_temp.t('admin cancels', (select count(*) = 1 from u));
select pg_temp.t('admin adds a phone booking without a number', (public.cc_book(jsonb_build_object('id', 'CC-ADM01', 'name', 'زبون بالتلفون', 'service', 'cut', 'barber', 'sajjad', 'day', ((now() at time zone 'Asia/Baghdad')::date + 1)::text, 'at', 1020)) ->> 'id') = 'CC-ADM01');
select pg_temp.t('phone booking is confirmed at once', (select status = 'confirmed' and wa from public.cc_bookings where id = 'CC-ADM01'));
select pg_temp.t('cancelled booking cannot come back over another', pg_temp.err($$update public.cc_bookings set status = 'confirmed' where id = 'CC-TEST1'$$) = 'slot_taken');
select pg_temp.t('admin cannot rewrite customer data', pg_temp.err($$update public.cc_bookings set phone = '07700000000'$$) like 'permission denied%');
with u as (update public.cc_content set data = jsonb_set(data, '{barbers,0,pause}', '{"t":"manual"}') returning 1) select pg_temp.t('admin pauses Sajjad', (select count(*) = 1 from u));
select pg_temp.t('admin uploads a photo', pg_temp.err($$insert into storage.objects(bucket_id,name) values ('cc-photos','x.webp')$$) = 'none');
select pg_temp.t('admin cannot upload to other sites', pg_temp.err($$insert into storage.objects(bucket_id,name) values ('pc-photos','x.webp')$$) like '%row-level security%');
with u as (delete from public.cc_bookings where id = 'CC-TEST9' returning 1) select pg_temp.t('admin deletes', (select count(*) = 1 from u));
reset role; reset request.jwt.claim.sub;

set role anon;
select pg_temp.t('paused barber refused', pg_temp.bk('CC-PAUS1', 'sajjad', 2, 1020) = 'barber_off');
reset role;
update public.cc_content set data = jsonb_set(data, '{barbers,0,pause}', jsonb_build_object('t', 'dates', 'from', ((now() at time zone 'Asia/Baghdad')::date + 2)::text, 'to', ((now() at time zone 'Asia/Baghdad')::date + 2)::text));
set role anon;
select pg_temp.t('paused by date refused', pg_temp.bk('CC-PAUS1', 'sajjad', 2, 1020) = 'barber_off');
select pg_temp.t('day after the pause allowed', pg_temp.bk('CC-PAUS2', 'sajjad', 4, 1320)::jsonb ->> 'id' = 'CC-PAUS2');
reset role;
update public.cc_content set data = jsonb_set(jsonb_set(data, '{barbers,0,pause}', jsonb_build_object('t', 'weekly', 'days', jsonb_build_array(extract(dow from (now() at time zone 'Asia/Baghdad')::date + 5)::int))), '{hours,closed}', jsonb_build_array(extract(dow from (now() at time zone 'Asia/Baghdad')::date + 3)::int));
set role anon;
select pg_temp.t('weekly day off refused', pg_temp.bk('CC-PAUS3', 'sajjad', 5, 1020) = 'barber_off');
select pg_temp.t('shop closed that day', pg_temp.bk('CC-PAUS3', 'ali-hussein', 3, 1020) = 'closed_day');
reset role;
-- a barber with his own hours: 4 pm to 8 pm
update public.cc_content set data = jsonb_set(data, '{barbers,1}', (data #> '{barbers,1}') || '{"from":960,"to":1200}');
set role anon;
select pg_temp.t('own hours: too early', pg_temp.bk('CC-OWN01', 'ali-hussein', 2, 900) = 'barber_off');
select pg_temp.t('own hours: too late', pg_temp.bk('CC-OWN01', 'ali-hussein', 2, 1200) = 'barber_off');
select pg_temp.t('own hours: last hour allowed', pg_temp.bk('CC-OWN02', 'ali-hussein', 2, 1140, '07706666666')::jsonb ->> 'id' = 'CC-OWN02');
reset role;
update public.cc_content set data = jsonb_set(data, '{barbers,1}', (data #> '{barbers,1}') - 'from' - 'to');
-- a shop that closes at 2 am: 1 am belongs to the day before
update public.cc_content set data = jsonb_set(jsonb_set(data, '{hours}', '{"open":720,"close":1560,"step":30,"closed":[]}'), '{barbers,0,pause}', 'null');
set role anon;
select pg_temp.t('1 am after a late night allowed', pg_temp.bk('CC-LATE1', 'ali-mohammed', 1, 1500, '07705555555')::jsonb ->> 'id' = 'CC-LATE1');
select pg_temp.t('half-hour steps: overlap with an old one-hour booking refused', pg_temp.bk('CC-LATE2', 'ali-hussein', 1, 1050, '07705555555') = 'slot_taken');
select pg_temp.t('half-hour steps: right after it allowed', pg_temp.bk('CC-LATE3', 'ali-hussein', 1, 1080, '07705555555')::jsonb ->> 'id' = 'CC-LATE3');
reset role;
update public.cc_content set data = jsonb_set(data, '{course,on}', 'false');
set role anon;
select pg_temp.t('course closed', pg_temp.err($$select public.cc_book('{"id":"CC-CRS02","type":"course","name":"طالب","phone":"07703333333"}')$$) = 'course_off');
reset role;
-- the running hour: closed for visitors, open for the admin (the shop is set to be open all day for this one)
update public.cc_content set data = jsonb_set(data, '{hours}', '{"open":0,"close":1440,"step":60,"closed":[]}');
select set_config('cc.h', (extract(hour from now() at time zone 'Asia/Baghdad')::int * 60)::text, false);
set role anon;
select pg_temp.t('running hour refused for visitors', pg_temp.bk('CC-NOW01', 'ahmed-khalid', 0, current_setting('cc.h')::int) = 'past');
reset role; set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001'; set role authenticated;
select pg_temp.t('running hour allowed for the admin', pg_temp.bk('CC-NOW02', 'ahmed-khalid', 0, current_setting('cc.h')::int)::jsonb ->> 'id' = 'CC-NOW02');
reset role; reset request.jwt.claim.sub;
-- flood
insert into public.cc_bookings(id, type, name, phone) select 'CC-FLD' || lpad(i::text, 3, '0'), 'course', 'x y', '07708888888' from generate_series(1, 45) i;
set role anon;
select pg_temp.t('flood stops new requests', pg_temp.bk('CC-FLOOD', 'ali-mohammed', 5, 1020, '07709999999') = 'too_busy');
reset role;
\pset format unaligned
\pset tuples_only on
select 'FAIL ' || what from log where not ok;
select count(*) filter (where ok) || ' of ' || count(*) || ' checks passed' from log;
