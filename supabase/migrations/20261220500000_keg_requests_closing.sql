-- Keg requests: a client may cancel their own open request, and a closed request is final.

-- A signed-in client may cancel their own keg request while it is still open
-- (new or confirmed) and the party date has not passed. Staff handle every other status change.
create or replace function public.cancel_my_keg_request(target uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.keg_requests
     set status = 'cancelled'
   where id = target
     and user_id = (select auth.uid())
     and event_date >= current_date
     and status in ('new', 'confirmed');
  if not found then
    raise exception 'Keg request not found' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.cancel_my_keg_request(uuid) from public, anon;
grant execute on function public.cancel_my_keg_request(uuid) to authenticated;

-- A keg request that is delivered, returned or cancelled is closed: nobody can change it any
-- more, not staff and not the client. Admins may still delete it.
create or replace function public.keg_requests_closed_guard()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if old.status in ('delivered', 'returned', 'cancelled') then
    raise exception 'Keg request is closed' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke execute on function public.keg_requests_closed_guard() from public, anon, authenticated;

drop trigger if exists keg_requests_closed_guard on public.keg_requests;
create trigger keg_requests_closed_guard
  before update on public.keg_requests
  for each row execute function public.keg_requests_closed_guard();
