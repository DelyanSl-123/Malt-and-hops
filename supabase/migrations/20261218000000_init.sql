-- Малц & Хмел – initial schema
-- Roles: admin (everything), staff (daily operations), client (own reservations and keg requests).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Users and roles
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('admin', 'staff', 'client');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 80),
  phone text not null default '' check (char_length(phone) <= 20),
  role public.user_role not null default 'client',
  created_at timestamptz not null default now()
);

create or replace function public.my_role()
returns public.user_role
language sql stable security definer set search_path = ''
as $$ select role from public.profiles where id = auth.uid() $$;

create or replace function public.is_staff()
returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce((select role in ('admin', 'staff') from public.profiles where id = auth.uid()), false) $$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false) $$;

-- Every new sign-up becomes a client. Admins promote staff from the admin panel.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 80),
    left(coalesce(new.raw_user_meta_data ->> 'phone', ''), 20)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Only admins change roles, and an admin cannot demote themselves (avoids locking everyone out).
create or replace function public.set_user_role(target uuid, new_role public.user_role)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can change roles' using errcode = '42501';
  end if;
  if target = auth.uid() and new_role <> 'admin' then
    raise exception 'Admins cannot remove their own admin role' using errcode = '42501';
  end if;
  update public.profiles set role = new_role where id = target;
end;
$$;

-- Admin user list with e-mails (auth.users is not exposed through the API).
create or replace function public.admin_list_users()
returns table (id uuid, email text, full_name text, phone text, role public.user_role, created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can list users' using errcode = '42501';
  end if;
  return query
    select p.id, u.email::text, p.full_name, p.phone, p.role, p.created_at
    from public.profiles p join auth.users u on u.id = p.id
    order by p.created_at desc;
end;
$$;

-- ---------------------------------------------------------------------------
-- Content
-- ---------------------------------------------------------------------------
create table public.breweries (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  city text not null default '',
  description text not null default '',
  image_url text not null default '',
  website text,
  founded int check (founded between 1800 and 2100),
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table public.beers (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  brewery_id uuid not null references public.breweries (id) on delete restrict,
  style text not null,
  flavors text[] not null default '{}',
  abv numeric(4, 1) not null check (abv >= 0 and abv <= 70),
  ibu int not null default 0 check (ibu between 0 and 150),
  price_eur numeric(8, 2) not null check (price_eur >= 0),
  volume_ml int not null default 400 check (volume_ml > 0),
  description text not null default '',
  image_url text not null default '',
  on_tap boolean not null default true,
  available boolean not null default true,
  featured boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index beers_brewery_idx on public.beers (brewery_id);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  title text not null,
  starts_at timestamptz not null,
  description text not null default '',
  image_url text not null default '',
  price_note text not null default '',
  capacity int check (capacity > 0),
  seats_left int check (seats_left >= 0),
  published boolean not null default true,
  created_at timestamptz not null default now()
);
create index events_starts_idx on public.events (starts_at);

create table public.keg_packages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  volume_l int not null check (volume_l > 0),
  price_eur numeric(8, 2) not null check (price_eur >= 0),
  deposit_eur numeric(8, 2) not null default 0 check (deposit_eur >= 0),
  servings int not null default 0,
  description text not null default '',
  includes text[] not null default '{}',
  image_url text not null default '',
  sort int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.gallery_items (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'photo' check (kind in ('photo', 'video')),
  url text not null,
  poster_url text,
  alt text not null default '',
  category text not null default 'bar' check (category in ('events', 'bar', 'beers')),
  sort int not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.settings (
  id int primary key default 1 check (id = 1),
  name text not null default 'Малц & Хмел',
  tagline text not null default '',
  address text not null default '',
  address_note text not null default '',
  city text not null default 'София',
  phone text not null default '',
  email text not null default '',
  hours text not null default '',
  hours_note text not null default '',
  instagram text not null default '',
  map_query text not null default '',
  hero_video_url text,
  about text not null default '',
  founded int not null default 2019,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Requests from visitors
-- ---------------------------------------------------------------------------
create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  name text not null check (char_length(name) between 2 and 80),
  phone text not null check (char_length(phone) between 7 and 20),
  email text check (email is null or char_length(email) <= 120),
  date date not null,
  time text not null check (time ~ '^\d{2}:\d{2}$'),
  guests int not null check (guests between 1 and 50),
  note text check (note is null or char_length(note) <= 500),
  event_id uuid references public.events (id) on delete set null,
  status text not null default 'new' check (status in ('new', 'confirmed', 'cancelled')),
  created_at timestamptz not null default now()
);
create index reservations_date_idx on public.reservations (date);
create index reservations_user_idx on public.reservations (user_id);

create table public.keg_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  name text not null check (char_length(name) between 2 and 80),
  phone text not null check (char_length(phone) between 7 and 20),
  email text check (email is null or char_length(email) <= 120),
  event_date date not null,
  package_id uuid not null references public.keg_packages (id) on delete restrict,
  quantity int not null default 1 check (quantity between 1 and 20),
  beer_preference text check (beer_preference is null or char_length(beer_preference) <= 120),
  delivery boolean not null default false,
  address text check (address is null or char_length(address) <= 200),
  note text check (note is null or char_length(note) <= 500),
  status text not null default 'new' check (status in ('new', 'confirmed', 'delivered', 'returned', 'cancelled')),
  created_at timestamptz not null default now()
);
create index keg_requests_user_idx on public.keg_requests (user_id);

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  email text not null check (char_length(email) <= 120),
  message text not null check (char_length(message) between 1 and 2000),
  handled boolean not null default false,
  created_at timestamptz not null default now()
);

-- A signed-in client may cancel their own upcoming reservation.
create or replace function public.cancel_my_reservation(target uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.reservations
     set status = 'cancelled'
   where id = target and user_id = auth.uid() and date >= current_date and status <> 'cancelled';
  if not found then
    raise exception 'Reservation not found' using errcode = 'P0002';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.breweries enable row level security;
alter table public.beers enable row level security;
alter table public.events enable row level security;
alter table public.keg_packages enable row level security;
alter table public.gallery_items enable row level security;
alter table public.settings enable row level security;
alter table public.reservations enable row level security;
alter table public.keg_requests enable row level security;
alter table public.contact_messages enable row level security;

-- profiles: read own (staff read all); users edit their own name and phone only.
create policy "profiles: read own or staff" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_staff());
create policy "profiles: update own" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from authenticated, anon;
grant update (full_name, phone) on public.profiles to authenticated;

-- Public catalogue
create policy "breweries: public read" on public.breweries for select using (true);
create policy "breweries: admin write" on public.breweries for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "beers: public read available" on public.beers for select using (available or public.is_staff());
create policy "beers: staff write" on public.beers for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

create policy "events: public read published" on public.events for select using (published or public.is_staff());
create policy "events: staff write" on public.events for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

create policy "keg_packages: public read active" on public.keg_packages for select using (active or public.is_staff());
create policy "keg_packages: admin write" on public.keg_packages for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "gallery: public read published" on public.gallery_items for select using (published or public.is_staff());
create policy "gallery: staff write" on public.gallery_items for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

create policy "settings: public read" on public.settings for select using (true);
create policy "settings: admin write" on public.settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Reservations: anyone may create (as themselves or anonymously); clients see their own; staff manage.
create policy "reservations: create" on public.reservations for insert to anon, authenticated
  with check (status = 'new' and (user_id is null or user_id = auth.uid()));
create policy "reservations: read own or staff" on public.reservations for select to authenticated
  using (user_id = auth.uid() or public.is_staff());
create policy "reservations: staff update" on public.reservations for update to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy "reservations: admin delete" on public.reservations for delete to authenticated
  using (public.is_admin());

create policy "keg_requests: create" on public.keg_requests for insert to anon, authenticated
  with check (status = 'new' and (user_id is null or user_id = auth.uid()));
create policy "keg_requests: read own or staff" on public.keg_requests for select to authenticated
  using (user_id = auth.uid() or public.is_staff());
create policy "keg_requests: staff update" on public.keg_requests for update to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy "keg_requests: admin delete" on public.keg_requests for delete to authenticated
  using (public.is_admin());

create policy "messages: create" on public.contact_messages for insert to anon, authenticated
  with check (handled = false);
create policy "messages: staff read" on public.contact_messages for select to authenticated
  using (public.is_staff());
create policy "messages: staff update" on public.contact_messages for update to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy "messages: admin delete" on public.contact_messages for delete to authenticated
  using (public.is_admin());

grant usage on schema public to anon, authenticated;
grant select on public.breweries, public.beers, public.events, public.keg_packages, public.gallery_items, public.settings to anon, authenticated;
grant insert, update, delete on public.breweries, public.beers, public.events, public.keg_packages, public.gallery_items to authenticated;
grant update on public.settings to authenticated;
grant insert on public.reservations, public.keg_requests, public.contact_messages to anon, authenticated;
grant select, update, delete on public.reservations, public.keg_requests, public.contact_messages to authenticated;
grant select on public.profiles to authenticated;
grant execute on function public.my_role, public.is_staff, public.is_admin, public.set_user_role, public.admin_list_users, public.cancel_my_reservation to authenticated;
grant execute on function public.is_staff, public.is_admin to anon;

-- ---------------------------------------------------------------------------
-- Storage: public "media" bucket for photos and videos, staff upload.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 52428800, array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'video/mp4', 'video/webm'])
on conflict (id) do nothing;

create policy "media: public read" on storage.objects for select using (bucket_id = 'media');
create policy "media: staff upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.is_staff());
create policy "media: staff update" on storage.objects for update to authenticated
  using (bucket_id = 'media' and public.is_staff());
create policy "media: staff delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and public.is_staff());
