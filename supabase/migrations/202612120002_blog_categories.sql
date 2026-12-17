alter table public.categories
  add column if not exists type text not null default 'image';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'categories_type_check'
      and conrelid = 'public.categories'::regclass
  ) then
    alter table public.categories
      add constraint categories_type_check check (type in ('image', 'text', 'blog'));
  end if;
end
$$;

create index if not exists categories_type_published_order_idx
  on public.categories(type, is_published, sort_order);

insert into public.categories (name, slug, type, sort_order, is_published)
values
  ('Prompt Guides', 'blog-prompt-guides', 'blog', 1, true),
  ('Portrait Prompts', 'blog-portrait-prompts', 'blog', 2, true),
  ('Creator Growth', 'blog-creator-growth', 'blog', 3, true),
  ('Photography', 'blog-photography', 'blog', 4, true),
  ('Photo Editing', 'blog-photo-editing', 'blog', 5, true),
  ('AI Tips', 'blog-ai-tips', 'blog', 6, true),
  ('AI Prompts', 'blog-ai-prompts', 'blog', 7, true),
  ('AI Fashion Prompts', 'blog-ai-fashion-prompts', 'blog', 8, true),
  ('Lifestyle', 'blog-lifestyle', 'blog', 9, true),
  ('Business', 'blog-business', 'blog', 10, true),
  ('Cinematic', 'blog-cinematic', 'blog', 11, true)
on conflict (slug) do update
set name = excluded.name,
    type = excluded.type,
    sort_order = excluded.sort_order,
    is_published = excluded.is_published,
    updated_at = now();
