-- Execute uma vez no SQL Editor do Supabase para habilitar a sincronização
-- entre o site e o aplicativo Android em um projeto já existente.
create table if not exists public.user_app_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_app_state enable row level security;

drop policy if exists "app state own row" on public.user_app_state;
create policy "app state own row" on public.user_app_state
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
