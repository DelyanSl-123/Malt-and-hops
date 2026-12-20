-- Site audit: optional phone in contact messages, machine-readable opening
-- hours for Google, and Facebook / Google Maps profile links in settings.
-- Additive only: existing rows and policies are unchanged.

alter table public.contact_messages
  add column if not exists phone text check (phone is null or char_length(phone) between 7 and 20);

alter table public.settings
  add column if not exists opening_hours text not null default 'Tu-Su 16:00-01:00',
  add column if not exists facebook_url text not null default '',
  add column if not exists google_maps_url text not null default '';
