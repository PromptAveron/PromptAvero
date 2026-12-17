alter table public.prompts
  add column if not exists faqs jsonb not null default '[]'::jsonb;

alter table public.prompts
  drop constraint if exists prompts_faqs_array_check;

alter table public.prompts
  add constraint prompts_faqs_array_check
  check (jsonb_typeof(faqs) = 'array');
