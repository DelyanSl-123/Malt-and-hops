-- Checks for 20261220400000_security.sql. Runs against a database with the migrations applied
-- (scripts/test-security-sql.sh builds a throwaway Postgres with a stub of Supabase's auth schema).
-- Every check raises an exception on failure; the script stops at the first one.
\set ON_ERROR_STOP 1
begin;

-- Fixtures: a staff member, a client, their sessions.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'staff@test.bg'),
  ('00000000-0000-0000-0000-0000000000c1', 'client@test.bg');
insert into public.profiles (id, full_name, phone, role) values
  ('00000000-0000-0000-0000-0000000000a1', 'Служител Тест', '+359888000001', 'staff'),
  ('00000000-0000-0000-0000-0000000000c1', 'Клиент Тест', '+359888000002', 'client')
on conflict (id) do update set role = excluded.role;
insert into auth.sessions (id, user_id, created_at) values
  ('00000000-0000-0000-0000-00000000005a', '00000000-0000-0000-0000-0000000000a1', now()),
  ('00000000-0000-0000-0000-00000000005c', '00000000-0000-0000-0000-0000000000c1', now() - interval '9 hours');

create function pg_temp.as_user(uid text, sid text, aal text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'session_id', sid, 'aal', aal, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin
  if ok is not true then raise exception 'FAILED: %', what; end if;
  raise notice 'ok - %', what;
end $$;

-- Staff without the second factor cannot write
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000005a', 'aal1');
set local role authenticated;
do $$ begin
  insert into public.events (slug, title, starts_at) values ('aal1-test', 'X', now());
  raise exception 'FAILED: staff with aal1 could create an event';
exception when insufficient_privilege then raise notice 'ok - staff with aal1 cannot write';
end $$;
reset role;

-- 1. Staff: password only (aal1) is not enough
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000005a', 'aal1');
set local role authenticated;
select pg_temp.check((select state from public.session_status(true)) = 'active', 'new session is tracked and active');
select pg_temp.check(not public.is_staff(), 'staff with aal1 is not staff for RLS');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000005a', 'aal2');
select pg_temp.check(public.is_staff(), 'staff with aal2 and a live session is staff');
select pg_temp.check(not public.is_admin(), 'staff is not admin');
select pg_temp.check((select remaining_ms from public.session_status(false)) between 29 * 60000 and 30 * 60000, 'about 30 minutes left');

-- 2. Audit: a change by staff is logged with the changed fields only
insert into public.events (slug, title, starts_at, price_note) values ('test-vecher', 'Тест вечер', now() + interval '1 day', '10 лв');
update public.events set price_note = '15 лв' where slug = 'test-vecher';
reset role;
select pg_temp.check(
  (select data -> 'price_note' ->> 'to' from public.audit_log where action = 'data.events.updated' order by id desc limit 1) = '15 лв',
  'update is logged as from -> to');
select pg_temp.check(
  (select data ? 'title' from public.audit_log where action = 'data.events.updated' order by id desc limit 1) = false,
  'unchanged fields are not in the diff');
select pg_temp.check(
  (select actor_id from public.audit_log where action = 'data.events.created' order by id desc limit 1) = '00000000-0000-0000-0000-0000000000a1',
  'actor is the signed-in user');

-- Personal data is masked
select pg_temp.as_user('', '', '');
set local role anon;
insert into public.reservations (name, phone, email, date, time, guests, status)
values ('Петър Петров', '+359 888 123 456', 'petar@abv.bg', current_date + 1, '19:00', 2, 'new');
reset role;
select pg_temp.check(
  (select data ->> 'phone' = '***3456' and data ->> 'email' = 'p***@abv.bg' and data ->> 'name' = 'П***'
   from public.audit_log where action = 'data.reservations.created' order by id desc limit 1),
  'phone, e-mail and name are masked');
select pg_temp.check(
  (select actor_type from public.audit_log where action = 'data.reservations.created' order by id desc limit 1) = 'guest',
  'anonymous change is logged as guest');

-- log_event: known actions only, actor from the session
set local role anon;
select public.log_event('auth.login.wrong_password', 'failure', null, '{"email": "x@abv.bg", "password": "secret"}');
reset role;
select pg_temp.check(
  (select data ->> 'password' = '[redacted]' and data ->> 'email' = 'x***@abv.bg' from public.audit_log order by id desc limit 1),
  'log_event redacts secrets and masks e-mail');
set local role anon;
do $$ begin
  perform public.log_event('data.beers.deleted');
  raise exception 'FAILED: log_event accepted a data action';
exception when sqlstate '22023' then raise notice 'ok - log_event refuses non-auth actions';
end $$;

-- Nobody changes the log through the API
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000005a', 'aal2');
set local role authenticated;
do $$ begin
  insert into public.audit_log (action) values ('auth.login.ok');
  raise exception 'FAILED: authenticated could insert into audit_log';
exception when insufficient_privilege then raise notice 'ok - no direct insert';
end $$;
do $$ begin
  update public.audit_log set reason = 'x';
  raise exception 'FAILED: authenticated could update audit_log';
exception when insufficient_privilege then raise notice 'ok - no direct update';
end $$;
reset role;
do $$ begin
  update public.audit_log set reason = 'x' where id = (select min(id) from public.audit_log);
  raise exception 'FAILED: even the owner could update audit_log';
exception when insufficient_privilege then raise notice 'ok - append-only trigger stops the owner too';
end $$;

-- 3. Recovery codes
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000005c', 'aal1');
set local role authenticated;
do $$ begin
  perform public.set_recovery_codes(array(select encode(sha256(i::text::bytea), 'hex') from generate_series(1, 10) i));
  raise exception 'FAILED: recovery codes set without the second factor';
exception when insufficient_privilege then raise notice 'ok - recovery codes need aal2';
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000005c', 'aal2');
select public.set_recovery_codes(array(select encode(sha256(convert_to('code' || i, 'UTF8')), 'hex') from generate_series(1, 10) i));
select pg_temp.check(public.recovery_codes_left() = 10, '10 recovery codes');
reset role;
insert into auth.mfa_factors (user_id) values ('00000000-0000-0000-0000-0000000000c1');
set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000005c', 'aal1');
select pg_temp.check(not public.redeem_recovery_code(encode(sha256(convert_to('wrong', 'UTF8')), 'hex')), 'wrong code refused');
select pg_temp.check(public.redeem_recovery_code(encode(sha256(convert_to('code3', 'UTF8')), 'hex')), 'right code accepted');
select pg_temp.check(not public.redeem_recovery_code(encode(sha256(convert_to('code3', 'UTF8')), 'hex')), 'a used code is refused');
select pg_temp.check(public.recovery_codes_left() = 9, '9 codes left');
reset role;
select pg_temp.check(not exists (select 1 from auth.mfa_factors where user_id = '00000000-0000-0000-0000-0000000000c1'), 'recovery switches the old factor off');
select pg_temp.check(not exists (select 1 from public.mfa_recovery_codes where code_hash !~ '^[0-9a-f]{64}$'), 'only hashes are stored');

-- 4. Session limits
set local role authenticated;
select pg_temp.check((select state from public.session_status(true)) = 'absolute_expired', 'session older than 8 hours is ended');
reset role;
select pg_temp.check(not exists (select 1 from auth.sessions where id = '00000000-0000-0000-0000-00000000005c'), 'expired session is removed from auth');
update public.session_activity set last_seen_at = now() - interval '29 minutes 59 seconds' where session_id = '00000000-0000-0000-0000-00000000005a';
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000005a', 'aal2');
set local role authenticated;
select pg_temp.check(public.is_staff(), '29:59 idle: still active');
reset role;
update public.session_activity set last_seen_at = now() - interval '30 minutes' where session_id = '00000000-0000-0000-0000-00000000005a';
set local role authenticated;
select pg_temp.check(not public.is_staff(), '30:00 idle: staff rights gone');
select pg_temp.check((select state from public.session_status(true)) = 'idle_expired', '30:00 idle: session ended');
reset role;
select pg_temp.check(exists (select 1 from public.audit_log where action = 'auth.session.expired' and reason = 'idle'), 'expiry is logged');

-- 5. Hash chain
create temp table admin_check as select 1;
insert into public.profiles (id, role) select id, 'admin' from auth.users where email = 'staff@test.bg'
on conflict (id) do update set role = 'admin';
insert into auth.sessions (id, user_id) values ('00000000-0000-0000-0000-0000000000ad', '00000000-0000-0000-0000-0000000000a1');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000ad', 'aal2');
set local role authenticated;
select public.session_status(true);
select pg_temp.check(public.audit_verify() is null, 'chain is intact');
reset role;
alter table public.audit_log disable trigger audit_append_only;
update public.audit_log set reason = 'tampered' where id = (select min(id) + 1 from public.audit_log);
alter table public.audit_log enable trigger audit_append_only;
set local role authenticated;
select pg_temp.check(public.audit_verify() = (select min(id) + 1 from public.audit_log), 'tampering is found at the changed row');
reset role;

rollback;
