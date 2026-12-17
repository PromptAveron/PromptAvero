alter table public.prompts
  add column if not exists camera_shot_type text;
