create table if not exists public.admin_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null,
  role text not null default 'admin' check (role in ('admin', 'editor', 'reviewer')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.admin_profiles
  add column if not exists email text,
  add column if not exists display_name text not null default '',
  add column if not exists role text not null default 'admin',
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

update public.admin_profiles as profile
set email = coalesce(profile.email, auth_user.email, '')
from auth.users as auth_user
where profile.user_id = auth_user.id and profile.email is null;

alter table public.admin_profiles
  alter column email set not null;

create or replace function public.is_promptavero_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin'
    or exists (
      select 1 from public.admin_profiles
      where user_id = auth.uid() and role in ('admin', 'editor', 'reviewer')
    );
$$;

create table if not exists public.text_prompts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  primary_category_id uuid references public.categories(id) on delete restrict,
  additional_category_ids uuid[] not null default '{}',
  body text not null,
  tags text[] not null default '{}',
  status text not null default 'draft' check (status in ('draft', 'published')),
  seo_title text,
  meta_description text,
  views integer not null default 0,
  likes integer not null default 0,
  created_by uuid references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);

create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  status text not null default 'draft' check (status in ('draft', 'published')),
  category_id uuid references public.categories(id) on delete restrict,
  author_id uuid references auth.users(id) on delete set null,
  publish_date timestamptz,
  reading_time_override integer,
  excerpt text,
  content jsonb not null default 'null'::jsonb,
  featured_image_url text,
  featured_image_alt text,
  featured_imagekit_file_id text,
  tags text[] not null default '{}',
  meta_description text,
  seo_title text,
  views integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.collections (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  description text not null default '',
  cover_image_url text,
  cover_alt text,
  cover_imagekit_file_id text,
  status text not null default 'draft' check (status in ('draft', 'published')),
  featured boolean not null default false,
  seo_title text,
  meta_description text,
  prompt_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  prompt_id uuid references public.prompts(id) on delete set null,
  display_name text not null,
  rating integer not null check (rating between 1 and 5),
  comment text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  source text not null default 'page' check (source in ('copy_gate', 'page', 'site')),
  social_url text,
  photo_url text,
  photo_imagekit_file_id text,
  user_agent text,
  created_at timestamptz not null default now()
);

create table if not exists public.media_assets (
  id uuid primary key default gen_random_uuid(),
  imagekit_file_id text not null unique,
  imagekit_file_path text,
  url text not null,
  alt_text text not null default '',
  filename text,
  size integer,
  mime_type text,
  width integer,
  height integer,
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  author_name text not null,
  role text not null default '',
  body text not null,
  seen_by text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists text_prompts_status_updated_idx on public.text_prompts(status, updated_at desc);
create index if not exists blog_posts_status_publish_idx on public.blog_posts(status, publish_date desc);
create index if not exists collections_status_updated_idx on public.collections(status, updated_at desc);
create index if not exists reviews_status_created_idx on public.reviews(status, created_at desc);
create index if not exists media_assets_created_idx on public.media_assets(created_at desc);
create index if not exists messages_created_idx on public.messages(created_at desc);

alter table public.admin_profiles enable row level security;
alter table public.text_prompts enable row level security;
alter table public.blog_posts enable row level security;
alter table public.collections enable row level security;
alter table public.reviews enable row level security;
alter table public.media_assets enable row level security;
alter table public.messages enable row level security;

drop policy if exists "Admins manage profiles" on public.admin_profiles;
create policy "Admins manage profiles" on public.admin_profiles
  for all to authenticated using (public.is_promptavero_admin()) with check (public.is_promptavero_admin());

drop policy if exists "Public read published text prompts" on public.text_prompts;
create policy "Public read published text prompts" on public.text_prompts
  for select to anon, authenticated using (status = 'published' or public.is_promptavero_admin());
drop policy if exists "Admins manage text prompts" on public.text_prompts;
create policy "Admins manage text prompts" on public.text_prompts for all to authenticated
  using (public.is_promptavero_admin()) with check (public.is_promptavero_admin());

drop policy if exists "Public read published blog posts" on public.blog_posts;
create policy "Public read published blog posts" on public.blog_posts
  for select to anon, authenticated using (
    (status = 'published' and (publish_date is null or publish_date <= now())) or public.is_promptavero_admin()
  );
drop policy if exists "Admins manage blog posts" on public.blog_posts;
create policy "Admins manage blog posts" on public.blog_posts for all to authenticated
  using (public.is_promptavero_admin()) with check (public.is_promptavero_admin());

drop policy if exists "Public read published collections" on public.collections;
create policy "Public read published collections" on public.collections
  for select to anon, authenticated using (status = 'published' or public.is_promptavero_admin());
drop policy if exists "Admins manage collections" on public.collections;
create policy "Admins manage collections" on public.collections for all to authenticated
  using (public.is_promptavero_admin()) with check (public.is_promptavero_admin());

drop policy if exists "Public read approved reviews" on public.reviews;
create policy "Public read approved reviews" on public.reviews
  for select to anon, authenticated using (status = 'approved' or public.is_promptavero_admin());
drop policy if exists "Admins manage reviews" on public.reviews;
create policy "Admins manage reviews" on public.reviews for all to authenticated
  using (public.is_promptavero_admin()) with check (public.is_promptavero_admin());
drop policy if exists "Public submit reviews" on public.reviews;
create policy "Public submit reviews" on public.reviews for insert to anon, authenticated
  with check (status = 'pending');

drop policy if exists "Public read media" on public.media_assets;
create policy "Public read media" on public.media_assets
  for select to anon, authenticated using (true);
drop policy if exists "Admins manage media" on public.media_assets;
create policy "Admins manage media" on public.media_assets for all to authenticated
  using (public.is_promptavero_admin()) with check (public.is_promptavero_admin());

drop policy if exists "Admins manage messages" on public.messages;
create policy "Admins manage messages" on public.messages for all to authenticated
  using (public.is_promptavero_admin()) with check (public.is_promptavero_admin());
