-- Guest reviews shown on the home page ("Какво казват гостите").
-- Staff and admins manage them in the admin panel (/admin/reviews); the public
-- sees only published ones. Seeded with the bar's real Facebook recommendations
-- (text verbatim), inserted only while the table is still empty.

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  author text not null check (char_length(author) between 1 and 80),
  body text not null check (char_length(body) between 1 and 1000),
  tags text[] not null default '{}',
  source text not null default 'facebook' check (source in ('facebook', 'google', 'other')),
  review_date date,
  published boolean not null default true,
  sort integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists reviews_published_sort_idx on public.reviews (published, sort, review_date desc);

alter table public.reviews enable row level security;

drop policy if exists "reviews: public read published" on public.reviews;
create policy "reviews: public read published" on public.reviews for select
  using (published or public.is_staff());
drop policy if exists "reviews: staff write" on public.reviews;
create policy "reviews: staff write" on public.reviews for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

grant select on public.reviews to anon, authenticated;
grant insert, update, delete on public.reviews to authenticated;

insert into public.reviews (author, body, tags, source, review_date, sort)
select v.author, v.body, v.tags, 'facebook', v.review_date::date, v.sort
from (values
  ('Невена Стоянова', 'Най-добрите, перфектно обслужване и прекрасна атмосфера.', array['Friendly bartenders', 'Live music', 'Free Wi-Fi', 'Craft beer'], '2026-12-15', 10),
  ('Vladislav Kostov', 'дочакахме!!! Успех на новата локация! нямам търпение!', array[]::text[], '2026-12-15', 20),
  ('Simona Kirova', E'Това е най-якото заведение,където съм била в последно време!\nАко искате да избягате от чалгата,която ни заобикаля-там е мястото.\nПерсонал,обслужване,обстановка,бира,всичко е 10 от 10!', array[]::text[], '2024-12-29', 30),
  ('Emil Pavlov', 'за хората които ценят крафт бирата', array[]::text[], '2024-10-26', 40),
  ('Galina Stoichkova', 'Много приятно  място с хубава бира,музика  и  много приветлив персонал!', array[]::text[], '2024-10-11', 50),
  ('Lyubomir Bv', 'Готино място, пълно с готини хора 😎', array[]::text[], '2024-05-23', 60),
  ('Мирена Калинова', 'Уникална обстановка и среща с добри приятели', array[]::text[], '2023-02-12', 70),
  ('Hari Agopyan', 'Уникално местенце с хубава крафт бира и един голям Дечко зад бара 😍🤣', array[]::text[], '2022-09-03', 80),
  ('Diyan Dzhambazov', 'Nice location with a large selection of craft beers and interesting people to talk to.', array['Great selection', 'Organic products', 'Convenient location'], '2022-07-21', 90),
  ('Димитър Венелинов', 'Beer beer beer beer beer beer', array[]::text[], '2021-07-31', 100)
) as v(author, body, tags, review_date, sort)
where not exists (select 1 from public.reviews);
