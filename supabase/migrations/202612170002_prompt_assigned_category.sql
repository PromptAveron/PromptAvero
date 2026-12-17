alter table public.prompts
  add column if not exists assigned_category_id uuid references public.categories(id) on delete set null;

create index if not exists prompts_assigned_category_id_idx
  on public.prompts(assigned_category_id);
