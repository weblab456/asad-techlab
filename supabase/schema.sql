-- asad.techlab Supabase Schema, Storage Policies & RLS (Upgraded v2)

create extension if not exists "pgcrypto";

-- Helper: check if current authenticated user is admin
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users au
    where au.user_id = auth.uid()
  );
$$;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  created_at timestamptz not null default now()
);

create table if not exists public.site_settings (
  id text primary key default 'main',
  backgrounds jsonb not null default '{}'::jsonb,
  home jsonb not null default '{}'::jsonb,
  about jsonb not null default '{}'::jsonb,
  categories jsonb not null default '{"services":[],"projects":[],"downloads":[]}'::jsonb,
  socials jsonb not null default '{}'::jsonb,
  custom_socials jsonb not null default '[]'::jsonb,
  fab_items jsonb not null default '[]'::jsonb,
  automation jsonb not null default '{}'::jsonb,
  intro_videos jsonb not null default '{
    "en": {"enabled": false, "url": "", "poster": ""},
    "ur": {"enabled": false, "url": "", "poster": ""}
  }'::jsonb,
  reviews_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.site_settings
  add column if not exists reviews_enabled boolean not null default true,
  add column if not exists fab_items jsonb not null default '[]'::jsonb;

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  category text not null default 'AI Automation',
  title text not null,
  description text not null default '',
  price text not null default '',
  website_url text not null default '',
  image_url text not null default '',
  gallery jsonb not null default '[]'::jsonb,
  fiverr_url text not null default '',
  upwork_url text not null default '',
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

alter table public.services
  add column if not exists price text not null default '',
  add column if not exists website_url text not null default '',
  add column if not exists gallery jsonb not null default '[]'::jsonb;

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  category text not null default 'AI Agents',
  title text not null,
  description text not null default '',
  problem text not null default '',
  solution text not null default '',
  budget text not null default '',
  website_url text not null default '',
  fiverr_url text not null default '',
  image_url text not null default '',
  video_url text not null default '',
  gallery jsonb not null default '[]'::jsonb,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

alter table public.projects
  add column if not exists budget text not null default '',
  add column if not exists website_url text not null default '',
  add column if not exists fiverr_url text not null default '',
  add column if not exists gallery jsonb not null default '[]'::jsonb;

create table if not exists public.downloads (
  id uuid primary key default gen_random_uuid(),
  category text not null default 'Tools',
  title text not null,
  description text not null default '',
  version text not null default '1.0',
  website_url text not null default '',
  image_url text not null default '',
  external_url text not null default '',
  file_path text not null default '',
  file_name text not null default '',
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

alter table public.downloads
  add column if not exists website_url text not null default '';

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  client_name text not null,
  role_or_company text not null default '',
  rating int not null default 5 check (rating between 1 and 5),
  comment text not null,
  avatar_url text not null default '',
  target_type text not null default 'general' check (target_type in ('general', 'download')),
  download_id text not null default '',
  is_approved boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.faqs (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  answer text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  country text not null default '',
  phone text not null default '',
  service text not null default '',
  budget text not null default '',
  source_type text not null default 'general',
  source_title text not null default '',
  source_url text not null default '',
  message text not null,
  created_at timestamptz not null default now()
);

alter table public.leads
  add column if not exists source_type text not null default 'general',
  add column if not exists source_title text not null default '',
  add column if not exists source_url text not null default '';

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  action text not null,
  actor_email text not null default '',
  created_at timestamptz not null default now()
);

-- Seed default settings row
insert into public.site_settings (
  id, backgrounds, home, about, categories, socials, custom_socials, fab_items, automation, intro_videos, reviews_enabled
) values (
  'main',
  '{
    "home": "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1600&q=85",
    "services": "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1600&q=80",
    "projects": "https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=1600&q=80",
    "downloads": "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=1600&q=80",
    "reviews": "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1600&q=85",
    "about": "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1600&q=85",
    "contact": "https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=1600&q=80"
  }'::jsonb,
  '{
    "pill": "AI Automation & Systems Studio",
    "title": "Autonomous workflows, engineered for real scale.",
    "desc": "Production AI agents, webhook pipelines, and responsive web applications built for fast operations and clean handoffs.",
    "deckImage": "https://images.unsplash.com/photo-1555949963-aa79dcee981c?auto=format&fit=crop&w=1000&q=85",
    "deckVideo": ""
  }'::jsonb,
  '{
    "name": "asad.techlab",
    "role": "AI Automation & Web Engineering",
    "photo": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=900&q=80",
    "bio": "Studio focused on workflow automation, AI agents, API orchestration, and modern web applications.",
    "skills": [
      {"title": "AI Automation", "desc": "Make.com, webhooks, CRM & sheet sync"},
      {"title": "AI Agents", "desc": "Routing, enrichment & triage flows"},
      {"title": "Web Systems", "desc": "Responsive UI, portals & dashboards"},
      {"title": "Integrations", "desc": "Supabase, REST APIs & storage"}
    ]
  }'::jsonb,
  '{
    "services": ["AI Automation", "AI Agents", "Workflows", "Web Development"],
    "projects": ["AI Agents", "Automation", "Web Apps"],
    "downloads": ["Tools", "Templates", "Software"]
  }'::jsonb,
  '{
    "email": {"enabled": true, "label": "Email", "url": "asad.techlab7@gmail.com", "icon": "fa-solid fa-envelope"},
    "whatsapp": {"enabled": true, "label": "WhatsApp", "url": "", "icon": "fa-brands fa-whatsapp"},
    "fiverr": {"enabled": true, "label": "Fiverr", "url": "https://www.fiverr.com", "icon": "fa-solid fa-briefcase"},
    "upwork": {"enabled": false, "label": "Upwork", "url": "https://www.upwork.com", "icon": "fa-solid fa-globe"},
    "linkedin": {"enabled": true, "label": "LinkedIn", "url": "https://www.linkedin.com", "icon": "fa-brands fa-linkedin-in"},
    "github": {"enabled": true, "label": "GitHub", "url": "https://github.com", "icon": "fa-brands fa-github"},
    "instagram": {"enabled": false, "label": "Instagram", "url": "https://www.instagram.com", "icon": "fa-brands fa-instagram"},
    "facebook": {"enabled": false, "label": "Facebook", "url": "https://www.facebook.com", "icon": "fa-brands fa-facebook-f"},
    "tiktok": {"enabled": false, "label": "TikTok", "url": "https://www.tiktok.com", "icon": "fa-brands fa-tiktok"},
    "youtube": {"enabled": false, "label": "YouTube", "url": "https://www.youtube.com", "icon": "fa-brands fa-youtube"},
    "x": {"enabled": false, "label": "X", "url": "https://x.com", "icon": "fa-brands fa-x-twitter"},
    "telegram": {"enabled": false, "label": "Telegram", "url": "https://t.me", "icon": "fa-brands fa-telegram"},
    "discord": {"enabled": false, "label": "Discord", "url": "https://discord.com", "icon": "fa-brands fa-discord"}
  }'::jsonb,
  '[]'::jsonb,
  '[]'::jsonb,
  '{"makeWebhook":"","sheetWebhook":"","customFormUrl":"","openMailDraft":true,"leadDelivery":"inbox"}'::jsonb,
  '{"en":{"enabled":false,"url":"","poster":""},"ur":{"enabled":false,"url":"","poster":""}}'::jsonb,
  true
)
on conflict (id) do nothing;

-- Explicit grants for PostgREST roles
grant usage on schema public to anon, authenticated;
grant select on public.site_settings, public.services, public.projects, public.downloads, public.faqs to anon, authenticated;
grant select, insert on public.reviews to anon, authenticated;
grant insert on public.leads to anon, authenticated;
grant select, insert, update, delete on public.site_settings, public.services, public.projects, public.downloads, public.faqs, public.reviews to authenticated;
grant select, delete on public.leads to authenticated;
grant select on public.admin_users to authenticated;
grant select, insert, delete on public.activity_logs to authenticated;

-- Enable RLS
alter table public.admin_users enable row level security;
alter table public.site_settings enable row level security;
alter table public.services enable row level security;
alter table public.projects enable row level security;
alter table public.downloads enable row level security;
alter table public.reviews enable row level security;
alter table public.faqs enable row level security;
alter table public.leads enable row level security;
alter table public.activity_logs enable row level security;

-- admin_users: only user can read own row
drop policy if exists "admin_users_self_select" on public.admin_users;
create policy "admin_users_self_select" on public.admin_users
  for select to authenticated using (user_id = auth.uid());

-- Public read policies
drop policy if exists "settings_public_read" on public.site_settings;
create policy "settings_public_read" on public.site_settings for select using (true);

drop policy if exists "services_public_read" on public.services;
create policy "services_public_read" on public.services for select using (true);

drop policy if exists "projects_public_read" on public.projects;
create policy "projects_public_read" on public.projects for select using (true);

drop policy if exists "downloads_public_read" on public.downloads;
create policy "downloads_public_read" on public.downloads for select using (true);

drop policy if exists "faqs_public_read" on public.faqs;
create policy "faqs_public_read" on public.faqs for select using (true);

-- Reviews policies: public reads approved only; visitors submit unapproved; admin manages all
drop policy if exists "reviews_public_read_approved" on public.reviews;
create policy "reviews_public_read_approved" on public.reviews
  for select to anon, authenticated using (is_approved = true);

drop policy if exists "reviews_public_insert_pending" on public.reviews;
create policy "reviews_public_insert_pending" on public.reviews
  for insert to anon, authenticated with check (is_approved = false);

drop policy if exists "reviews_admin_all" on public.reviews;
create policy "reviews_admin_all" on public.reviews
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Admin write policies
drop policy if exists "settings_admin_write" on public.site_settings;
create policy "settings_admin_write" on public.site_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "services_admin_write" on public.services;
create policy "services_admin_write" on public.services
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "projects_admin_write" on public.projects;
create policy "projects_admin_write" on public.projects
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "downloads_admin_write" on public.downloads;
create policy "downloads_admin_write" on public.downloads
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "faqs_admin_write" on public.faqs;
create policy "faqs_admin_write" on public.faqs
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Leads: anyone can INSERT, only admin can SELECT/DELETE
drop policy if exists "leads_public_insert" on public.leads;
create policy "leads_public_insert" on public.leads
  for insert to anon, authenticated with check (true);

drop policy if exists "leads_admin_read" on public.leads;
create policy "leads_admin_read" on public.leads
  for select to authenticated using (public.is_admin());

drop policy if exists "leads_admin_delete" on public.leads;
create policy "leads_admin_delete" on public.leads
  for delete to authenticated using (public.is_admin());

-- Activity logs: only admin can read/insert
drop policy if exists "logs_admin_all" on public.activity_logs;
create policy "logs_admin_all" on public.activity_logs
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Storage buckets (media, downloads, intros)
insert into storage.buckets (id, name, public) values
  ('media', 'media', true),
  ('downloads', 'downloads', true),
  ('intros', 'intros', true)
on conflict (id) do update set public = true;

drop policy if exists "storage_public_read" on storage.objects;
create policy "storage_public_read" on storage.objects
  for select using (bucket_id in ('media', 'downloads', 'intros'));

drop policy if exists "storage_admin_insert" on storage.objects;
create policy "storage_admin_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id in ('media', 'downloads', 'intros') and public.is_admin());

drop policy if exists "storage_admin_update" on storage.objects;
create policy "storage_admin_update" on storage.objects
  for update to authenticated
  using (bucket_id in ('media', 'downloads', 'intros') and public.is_admin());

drop policy if exists "storage_admin_delete" on storage.objects;
create policy "storage_admin_delete" on storage.objects
  for delete to authenticated
  using (bucket_id in ('media', 'downloads', 'intros') and public.is_admin());