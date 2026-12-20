-- Demo accounts for a test database: one per role, password demo1234.
--   admin@demo.bg  -> admin
--   staff@demo.bg  -> staff
--   client@demo.bg -> client
-- Run after the migration (SQL Editor). Safe to run again: existing e-mails are skipped.
-- Do NOT run this on the client's live database, or delete these users before going live:
-- the password is public in this repository.

create extension if not exists pgcrypto;

with demo (email, full_name, phone, role) as (
  values
    ('admin@demo.bg', 'Демо Админ', '+359880000001', 'admin'::public.user_role),
    ('staff@demo.bg', 'Демо Служител', '+359880000002', 'staff'::public.user_role),
    ('client@demo.bg', 'Демо Клиент', '+359880000003', 'client'::public.user_role)
),
new_users as (
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  )
  select
    '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
    d.email, extensions.crypt('demo1234', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', d.full_name, 'phone', d.phone),
    now(), now(), '', '', '', ''
  from demo d
  where not exists (select 1 from auth.users u where u.email = d.email)
  returning id, email
)
insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), n.id, n.id::text,
       jsonb_build_object('sub', n.id::text, 'email', n.email, 'email_verified', true),
       'email', now(), now(), now()
from new_users n;

-- The sign-up trigger made everyone a client; give the demo accounts their roles.
update public.profiles p
   set role = d.role
  from auth.users u
  join (values ('admin@demo.bg', 'admin'::public.user_role),
               ('staff@demo.bg', 'staff'::public.user_role),
               ('client@demo.bg', 'client'::public.user_role)) as d(email, role)
    on d.email = u.email
 where p.id = u.id;
