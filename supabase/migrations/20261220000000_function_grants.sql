-- Postgres lets everyone (PUBLIC) run new functions. Narrow that down to who actually needs each one.
-- The functions already check roles inside, so this is defence in depth (Supabase security advisor 0028/0029).

-- Trigger only: nobody calls it through the API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Signed-in users only.
revoke execute on function public.my_role(), public.set_user_role(uuid, public.user_role),
  public.admin_list_users(), public.cancel_my_reservation(uuid) from public, anon;
grant execute on function public.my_role(), public.set_user_role(uuid, public.user_role),
  public.admin_list_users(), public.cancel_my_reservation(uuid) to authenticated;

-- is_staff() and is_admin() stay callable by guests: the public read policies use them.
revoke execute on function public.is_staff(), public.is_admin() from public;
grant execute on function public.is_staff(), public.is_admin() to anon, authenticated;
