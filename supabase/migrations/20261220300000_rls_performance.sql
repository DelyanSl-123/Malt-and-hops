-- Performance fixes from the Supabase database advisor. Same rules, faster plans:
-- 1. auth.uid() inside (select ...) is evaluated once per query instead of once per row
--    (lint 0003 auth_rls_initplan). Who can read or write what does not change.
-- 2. Indexes for the two foreign keys that had none (lint 0001 unindexed_foreign_keys).

alter policy "profiles: read own or staff" on public.profiles
  using (id = (select auth.uid()) or public.is_staff());
alter policy "profiles: update own" on public.profiles
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

alter policy "reservations: create" on public.reservations
  with check (status = 'new' and (user_id is null or user_id = (select auth.uid())));
alter policy "reservations: read own or staff" on public.reservations
  using (user_id = (select auth.uid()) or public.is_staff());

alter policy "keg_requests: create" on public.keg_requests
  with check (status = 'new' and (user_id is null or user_id = (select auth.uid())));
alter policy "keg_requests: read own or staff" on public.keg_requests
  using (user_id = (select auth.uid()) or public.is_staff());

create index if not exists reservations_event_idx on public.reservations (event_id);
create index if not exists keg_requests_package_idx on public.keg_requests (package_id);
