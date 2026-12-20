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
