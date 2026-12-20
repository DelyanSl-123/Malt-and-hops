-- Account security (web-auth-security checklist):
--   1. Two-factor sign-in (TOTP, Supabase Auth MFA) is required for staff and admins: is_staff() and
--      is_admin() are true only for a session that passed the code (JWT claim aal = aal2) and has not
--      timed out. A stolen password alone no longer reads or changes anything in the admin panel.
--   2. Recovery codes (hashed) for a lost phone.
--   3. Sessions end after 30 minutes without activity and 8 hours after sign-in.
--   4. Append-only audit log with a hash chain: every sign-in step the app reports, and every
--      change to the bar's data (triggers), with personal data masked.

-- ---------------------------------------------------------------------------
-- 3. Session activity (one row per Supabase Auth session)
-- ---------------------------------------------------------------------------
create table if not exists public.session_activity (
  session_id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index if not exists session_activity_user_idx on public.session_activity (user_id);
alter table public.session_activity enable row level security;
-- No policies: only the security definer functions below read or write it.

create or replace function public.session_idle_limit() returns interval
language sql immutable set search_path = '' as $$ select interval '30 minutes' $$;
create or replace function public.session_max_age() returns interval
language sql immutable set search_path = '' as $$ select interval '8 hours' $$;

/** True while the caller's session is within both limits (no write). */
create or replace function public.session_active()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.session_activity s
    join auth.sessions a on a.id = s.session_id
    where s.session_id = nullif((select auth.jwt()) ->> 'session_id', '')::uuid
      and s.user_id = (select auth.uid())
      and s.last_seen_at > now() - public.session_idle_limit()
      and a.created_at > now() - public.session_max_age()
  );
$$;

/**
 * Called by the site: touch = true on real activity (at most once a minute), false for the
 * status check. Starts tracking a new session. An expired session is ended in Supabase Auth
 * (its refresh token stops working) and reported as expired.
 * Returns state: active | idle_expired | absolute_expired | none, and the remaining milliseconds.
 */
create or replace function public.session_status(touch boolean default false)
returns table (state text, remaining_ms bigint)
language plpgsql volatile security definer set search_path = ''
as $$
declare
  sid uuid := nullif((select auth.jwt()) ->> 'session_id', '')::uuid;
  uid uuid := (select auth.uid());
  started timestamptz;
  seen timestamptz;
begin
  if sid is null or uid is null then
    return query select 'none'::text, 0::bigint;
    return;
  end if;
  select a.created_at into started from auth.sessions a where a.id = sid and a.user_id = uid;
  if started is null then
    return query select 'none'::text, 0::bigint;
    return;
  end if;
  insert into public.session_activity (session_id, user_id, created_at, last_seen_at)
  values (sid, uid, started, now())
  on conflict (session_id) do nothing;
  select s.last_seen_at into seen from public.session_activity s where s.session_id = sid;

  if started <= now() - public.session_max_age() or seen <= now() - public.session_idle_limit() then
    delete from public.session_activity where session_id = sid;
    delete from auth.sessions where id = sid;
    insert into public.audit_log (actor_type, actor_id, action, result, reason)
    values ('user', uid, 'auth.session.expired', 'success',
            case when started <= now() - public.session_max_age() then 'absolute' else 'idle' end);
    return query select
      case when started <= now() - public.session_max_age() then 'absolute_expired' else 'idle_expired' end,
      0::bigint;
    return;
  end if;

  if touch and seen < now() - interval '1 minute' then
    update public.session_activity set last_seen_at = now() where session_id = sid;
    seen := now();
  end if;
  return query select 'active'::text,
    (extract(epoch from least(seen + public.session_idle_limit(), started + public.session_max_age()) - now()) * 1000)::bigint;
end;
$$;

/** Sign-out: forget the session (Supabase Auth revokes it itself). */
create or replace function public.session_end()
returns void
language sql volatile security definer set search_path = ''
as $$
  delete from public.session_activity
  where session_id = nullif((select auth.jwt()) ->> 'session_id', '')::uuid
    and user_id = (select auth.uid());
$$;

-- ---------------------------------------------------------------------------
-- 1. Staff and admins: second factor + live session required
-- ---------------------------------------------------------------------------
create or replace function public.is_staff()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
    and exists (select 1 from public.profiles where id = (select auth.uid()) and role in ('admin', 'staff'))
    and public.session_active();
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
    and exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin')
    and public.session_active();
$$;

comment on function public.is_staff() is
  'Staff or admin, signed in with the second factor (aal2), session not timed out.';
comment on function public.is_admin() is
  'Admin, signed in with the second factor (aal2), session not timed out.';

-- ---------------------------------------------------------------------------
-- 2. Recovery codes
-- ---------------------------------------------------------------------------
create table if not exists public.mfa_recovery_codes (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  code_hash text not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists mfa_recovery_codes_user_idx on public.mfa_recovery_codes (user_id);
alter table public.mfa_recovery_codes enable row level security;
-- No policies: the hashes are never sent to the browser.

/** How many unused recovery codes the caller has. */
create or replace function public.recovery_codes_left()
returns int
language sql stable security definer set search_path = ''
as $$
  select count(*)::int from public.mfa_recovery_codes
  where user_id = (select auth.uid()) and used_at is null;
$$;

/** Replaces the caller's recovery codes (SHA-256 hex hashes). Needs a session that passed the code. */
create or replace function public.set_recovery_codes(hashes text[])
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null or coalesce((select auth.jwt()) ->> 'aal', '') <> 'aal2' then
    raise exception 'Second factor required' using errcode = '42501';
  end if;
  if array_length(hashes, 1) is distinct from 10
     or exists (select 1 from unnest(hashes) h where h !~ '^[0-9a-f]{64}$') then
    raise exception 'Invalid recovery codes' using errcode = '22023';
  end if;
  delete from public.mfa_recovery_codes where user_id = uid;
  insert into public.mfa_recovery_codes (user_id, code_hash) select uid, h from unnest(hashes) h;
end;
$$;

/**
 * Lost phone: an unused recovery code (its SHA-256 hex hash) switches the caller's two-factor
 * sign-in off, so they can sign in and set up the new phone. The code is used up.
 * The caller must have passed the password (signed in, aal1). Returns false for a wrong code.
 */
create or replace function public.redeem_recovery_code(code_hash text)
returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  hit bigint;
begin
  if uid is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  update public.mfa_recovery_codes c set used_at = now()
  where c.id = (
    select r.id from public.mfa_recovery_codes r
    where r.user_id = uid and r.used_at is null and r.code_hash = redeem_recovery_code.code_hash
    limit 1
  )
  returning c.id into hit;
  if hit is null then
    insert into public.audit_log (actor_type, actor_id, action, result)
    values ('user', uid, 'auth.recovery_code.wrong', 'failure');
    return false;
  end if;
  delete from auth.mfa_factors where user_id = uid;
  insert into public.audit_log (actor_type, actor_id, action, result, reason)
  values ('user', uid, 'auth.recovery_code.used', 'success', '2fa reset, set up again');
  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Audit log
-- ---------------------------------------------------------------------------
create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  request_id text check (request_id is null or char_length(request_id) <= 64),
  actor_type text not null default 'user' check (actor_type in ('user', 'guest', 'system', 'bot')),
  actor_id uuid,
  session_ref text,
  ip text check (ip is null or char_length(ip) <= 64),
  user_agent text check (user_agent is null or char_length(user_agent) <= 200),
  action text not null check (action ~ '^[a-z_]+(\.[a-z0-9_]+){1,3}$'),
  target_type text,
  target_id text,
  result text not null default 'success' check (result in ('success', 'failure', 'blocked')),
  reason text check (reason is null or char_length(reason) <= 200),
  data jsonb not null default '{}'::jsonb,
  prev_hash text,
  hash text
);
create index if not exists audit_log_at_idx on public.audit_log (at desc);
create index if not exists audit_log_actor_idx on public.audit_log (actor_id);
create index if not exists audit_log_action_idx on public.audit_log (action);
create index if not exists audit_log_target_idx on public.audit_log (target_type, target_id);
alter table public.audit_log enable row level security;

create policy "audit: admin read" on public.audit_log for select to authenticated
  using (public.is_admin());
create policy "audit: own security events" on public.audit_log for select to authenticated
  using (actor_id = (select auth.uid()) and action like 'auth.%');
-- No insert/update/delete policies and no table privileges: rows come only from the functions and
-- triggers below, and nobody (not even an admin through the API) can change or delete them.
revoke insert, update, delete, truncate on public.audit_log from anon, authenticated;

/** The text that is hashed for a row: stable field order. */
create or replace function public.audit_row_text(r public.audit_log)
returns text
language sql immutable set search_path = ''
as $$
  select concat_ws('|', r.at::text, coalesce(r.actor_type, ''), coalesce(r.actor_id::text, ''),
    coalesce(r.action, ''), coalesce(r.target_type, ''), coalesce(r.target_id, ''),
    coalesce(r.result, ''), coalesce(r.reason, ''), coalesce(r.data::text, '{}'));
$$;

/** Hash chain: each row's hash covers the previous row's hash, so an edited or removed row shows. */
create or replace function public.audit_chain()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('audit_log_chain'));
  select a.hash into new.prev_hash from public.audit_log a order by a.id desc limit 1;
  new.prev_hash := coalesce(new.prev_hash, 'genesis');
  new.at := now();
  new.hash := encode(sha256(convert_to(new.prev_hash || '|' || public.audit_row_text(new), 'UTF8')), 'hex');
  return new;
end;
$$;
drop trigger if exists audit_chain on public.audit_log;
create trigger audit_chain before insert on public.audit_log
  for each row execute function public.audit_chain();

/** First row whose hash does not match (null = the log is intact). Admins only. */
create or replace function public.audit_verify()
returns bigint
language plpgsql stable security definer set search_path = ''
as $$
declare
  r public.audit_log;
  prev text := null;
begin
  if not public.is_admin() then
    raise exception 'Only admins' using errcode = '42501';
  end if;
  for r in select * from public.audit_log order by id loop
    if r.prev_hash is distinct from coalesce(prev, r.prev_hash)
       or r.hash is distinct from encode(sha256(convert_to(r.prev_hash || '|' || public.audit_row_text(r), 'UTF8')), 'hex') then
      return r.id;
    end if;
    prev := r.hash;
  end loop;
  return null;
end;
$$;

/** Personal data and secrets never reach the log in clear text. */
create or replace function public.audit_redact(j jsonb)
returns jsonb
language plpgsql immutable set search_path = ''
as $$
declare
  k text;
  v jsonb;
  out jsonb := '{}'::jsonb;
  s text;
begin
  if j is null then return null; end if;
  for k, v in select * from jsonb_each(j) loop
    s := v #>> '{}';
    if k ~* '(password|token|secret|code_hash|captcha|cookie|otp)' then
      out := out || jsonb_build_object(k, '[redacted]');
    elsif s is null or s = '' then
      out := out || jsonb_build_object(k, v);
    elsif k = 'email' then
      out := out || jsonb_build_object(k, left(s, 1) || '***' || substr(s, position('@' in s)));
    elsif k = 'phone' then
      out := out || jsonb_build_object(k, '***' || right(regexp_replace(s, '\D', '', 'g'), 4));
    elsif k in ('name', 'full_name', 'address', 'note', 'message') then
      out := out || jsonb_build_object(k, left(s, 1) || '***');
    else
      out := out || jsonb_build_object(k, v);
    end if;
  end loop;
  return out;
end;
$$;

/** Changed fields only, old -> new, redacted. */
create or replace function public.audit_diff(old_row jsonb, new_row jsonb)
returns jsonb
language sql immutable set search_path = ''
as $$
  select coalesce(jsonb_object_agg(k, jsonb_build_object(
           'from', public.audit_redact(jsonb_build_object(k, old_row -> k)) -> k,
           'to', public.audit_redact(jsonb_build_object(k, new_row -> k)) -> k)), '{}'::jsonb)
  from (select distinct jsonb_object_keys(coalesce(old_row, '{}') || coalesce(new_row, '{}')) k) keys
  where (old_row -> k) is distinct from (new_row -> k) and k not in ('updated_at');
$$;

/** Trigger on the bar's tables: one log row per create, change and delete. */
create or replace function public.audit_table_change()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  row_id text;
  payload jsonb;
begin
  row_id := coalesce(to_jsonb(new) ->> 'id', to_jsonb(old) ->> 'id');
  payload := case tg_op
    when 'INSERT' then public.audit_redact(to_jsonb(new))
    when 'DELETE' then public.audit_redact(to_jsonb(old))
    else public.audit_diff(to_jsonb(old), to_jsonb(new)) end;
  if tg_op = 'UPDATE' and payload = '{}'::jsonb then
    return new;
  end if;
  insert into public.audit_log (actor_type, actor_id, session_ref, action, target_type, target_id, data)
  values (
    case when uid is null then 'guest' else 'user' end,
    uid,
    left((select auth.jwt()) ->> 'session_id', 12),
    'data.' || tg_table_name || '.' || lower(case tg_op when 'INSERT' then 'created' when 'UPDATE' then 'updated' else 'deleted' end),
    tg_table_name,
    row_id,
    payload
  );
  return coalesce(new, old);
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['profiles', 'breweries', 'beers', 'events', 'keg_packages', 'gallery_items',
                           'settings', 'reservations', 'keg_requests', 'contact_messages', 'reviews'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists audit_change on public.%I', t);
      execute format('create trigger audit_change after insert or update or delete on public.%I
                      for each row execute function public.audit_table_change()', t);
    end if;
  end loop;
end $$;

/**
 * Sign-in steps reported by the site (login, 2FA, sign-out, password change, blocked requests).
 * Anyone may call it, but only for known auth/security actions, and the actor is always the
 * caller's own session (never taken from the arguments). The data is redacted.
 */
create or replace function public.log_event(
  action text,
  result text default 'success',
  reason text default null,
  data jsonb default '{}'::jsonb,
  request_id text default null,
  ip text default null,
  user_agent text default null
)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare uid uuid := (select auth.uid());
begin
  if action !~ '^(auth|security)\.[a-z0-9_]+(\.[a-z0-9_]+)?$' then
    raise exception 'Unknown action' using errcode = '22023';
  end if;
  if result not in ('success', 'failure', 'blocked') then
    raise exception 'Unknown result' using errcode = '22023';
  end if;
  insert into public.audit_log (actor_type, actor_id, session_ref, action, result, reason, data, request_id, ip, user_agent)
  values (
    case when uid is null then 'guest' else 'user' end,
    uid,
    left((select auth.jwt()) ->> 'session_id', 12),
    action, result, left(reason, 200),
    public.audit_redact(coalesce(data, '{}'::jsonb) - array(select k from jsonb_object_keys(coalesce(data, '{}'::jsonb)) k offset 20)),
    left(request_id, 64), left(ip, 64), left(user_agent, 200)
  );
end;
$$;

/** Retention: deletes rows older than the given days (default 365). Admins or a scheduled job. */
create or replace function public.audit_purge(days int default 365)
returns int
language plpgsql volatile security definer set search_path = ''
as $$
declare n int;
begin
  if (select auth.uid()) is not null and not public.is_admin() then
    raise exception 'Only admins' using errcode = '42501';
  end if;
  -- The trigger forbids deletes; this function is the one exception.
  perform set_config('audit.purging', 'on', true);
  delete from public.audit_log where at < now() - make_interval(days => greatest(days, 30));
  get diagnostics n = row_count;
  insert into public.audit_log (actor_type, action, result, data)
  values ('system', 'system.audit.purged', 'success', jsonb_build_object('rows', n, 'older_than_days', greatest(days, 30)));
  return n;
end;
$$;

/** Rows are never changed, and only deleted by audit_purge() (retention). */
create or replace function public.audit_append_only()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and current_setting('audit.purging', true) = 'on' then
    return old;
  end if;
  raise exception 'The audit log is append-only' using errcode = '42501';
end;
$$;
drop trigger if exists audit_append_only on public.audit_log;
create trigger audit_append_only before update or delete on public.audit_log
  for each row execute function public.audit_append_only();

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
revoke all on function public.session_active(), public.session_status(boolean), public.session_end(),
  public.recovery_codes_left(), public.set_recovery_codes(text[]), public.redeem_recovery_code(text),
  public.audit_verify(), public.audit_purge(int), public.audit_row_text(public.audit_log),
  public.audit_chain(), public.audit_redact(jsonb), public.audit_diff(jsonb, jsonb),
  public.audit_table_change(), public.audit_append_only(),
  public.log_event(text, text, text, jsonb, text, text, text) from public, anon, authenticated;

grant execute on function public.session_active(), public.session_status(boolean), public.session_end(),
  public.recovery_codes_left(), public.set_recovery_codes(text[]), public.redeem_recovery_code(text),
  public.audit_verify(), public.audit_purge(int) to authenticated;
grant execute on function public.log_event(text, text, text, jsonb, text, text, text) to anon, authenticated;
-- is_staff()/is_admin() keep their grants (anon + authenticated): the public read policies use them.
