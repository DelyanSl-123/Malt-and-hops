-- Checks for 20261220500000_keg_requests_closing.sql (run by scripts/test-security-sql.sh).
\set ON_ERROR_STOP 1
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a2', 'staff2@test.bg'),
  ('00000000-0000-0000-0000-0000000000c2', 'client2@test.bg'),
  ('00000000-0000-0000-0000-0000000000c3', 'client3@test.bg');
insert into public.profiles (id, full_name, phone, role) values
  ('00000000-0000-0000-0000-0000000000a2', 'Служител Две', '+359888000011', 'staff'),
  ('00000000-0000-0000-0000-0000000000c2', 'Клиент Две', '+359888000012', 'client'),
  ('00000000-0000-0000-0000-0000000000c3', 'Клиент Три', '+359888000013', 'client')
on conflict (id) do update set role = excluded.role;
insert into auth.sessions (id, user_id, created_at) values
  ('00000000-0000-0000-0000-0000000005a2', '00000000-0000-0000-0000-0000000000a2', now()),
  ('00000000-0000-0000-0000-0000000005c2', '00000000-0000-0000-0000-0000000000c2', now()),
  ('00000000-0000-0000-0000-0000000005c3', '00000000-0000-0000-0000-0000000000c3', now());

insert into public.keg_packages (id, name, volume_l, price_eur) values
  ('00000000-0000-0000-0000-00000000f001', 'Тест кег', 30, 100);

insert into public.keg_requests (id, user_id, name, phone, event_date, package_id, quantity, status)
select v.id::uuid, v.uid::uuid, 'Клиент Две', '+359888000012', v.d, '00000000-0000-0000-0000-00000000f001'::uuid, 1, v.s
from (values
  ('00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-0000000000c2', current_date + 5, 'new'),
  ('00000000-0000-0000-0000-00000000e002', '00000000-0000-0000-0000-0000000000c2', current_date - 1, 'new'),
  ('00000000-0000-0000-0000-00000000e003', null, current_date + 5, 'new')
) as v(id, uid, d, s);

create function pg_temp.as_user(uid text, sid text, aal text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'session_id', sid, 'aal', aal, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin
  if ok is not true then raise exception 'FAILED: %', what; end if;
  raise notice 'ok - %', what;
end $$;

-- Another client cannot cancel someone else's request
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-0000000005c3', 'aal1');
set local role authenticated;
do $$ begin
  perform public.cancel_my_keg_request('00000000-0000-0000-0000-00000000e001');
  raise exception 'FAILED: a client cancelled another client''s keg request';
exception when sqlstate 'P0002' then raise notice 'ok - foreign keg request cannot be cancelled';
end $$;
reset role;

-- The owner cannot cancel a request whose date has passed, but can cancel an upcoming one
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000005c2', 'aal1');
set local role authenticated;
do $$ begin
  perform public.cancel_my_keg_request('00000000-0000-0000-0000-00000000e002');
  raise exception 'FAILED: a past keg request was cancelled';
exception when sqlstate 'P0002' then raise notice 'ok - past keg request cannot be cancelled';
end $$;
select public.cancel_my_keg_request('00000000-0000-0000-0000-00000000e001');
reset role;
select pg_temp.check((select status from public.keg_requests where id = '00000000-0000-0000-0000-00000000e001') = 'cancelled', 'owner cancelled their keg request');

-- Cancelling twice fails: the request is closed
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000005c2', 'aal1');
set local role authenticated;
do $$ begin
  perform public.cancel_my_keg_request('00000000-0000-0000-0000-00000000e001');
  raise exception 'FAILED: a cancelled keg request was cancelled again';
exception when sqlstate 'P0002' then raise notice 'ok - cancelled request stays closed for the client';
end $$;
reset role;

-- Staff can deliver an open request, and then nobody can change it
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000005a2', 'aal2');
set local role authenticated;
select public.session_status(true);
select pg_temp.check(public.is_staff(), 'staff session is live');
update public.keg_requests set status = 'delivered' where id = '00000000-0000-0000-0000-00000000e003';
do $$ begin
  update public.keg_requests set status = 'confirmed' where id = '00000000-0000-0000-0000-00000000e003';
  raise exception 'FAILED: staff changed a delivered keg request';
exception when check_violation then raise notice 'ok - delivered request cannot be changed by staff';
end $$;
do $$ begin
  update public.keg_requests set status = 'new' where id = '00000000-0000-0000-0000-00000000e001';
  raise exception 'FAILED: staff reopened a cancelled keg request';
exception when check_violation then raise notice 'ok - cancelled request cannot be reopened by staff';
end $$;
reset role;
select pg_temp.check((select status from public.keg_requests where id = '00000000-0000-0000-0000-00000000e003') = 'delivered', 'delivered request kept its status');

rollback;
