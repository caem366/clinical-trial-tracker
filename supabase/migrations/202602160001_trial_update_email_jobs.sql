-- Trial update tracking + notification preferences
create table if not exists public.user_notification_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  email_updates_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.saved_trials (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  nct_id text not null,
  title text not null default '',
  status text not null default '',
  phase text not null default '',
  sponsor text not null default '',
  summary text not null default '',
  location text not null default '',
  link text not null default '',
  last_updated text not null default '',
  has_update boolean not null default false,
  update_reason text not null default '',
  last_checked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, nct_id)
);

create index if not exists saved_trials_user_id_idx on public.saved_trials (user_id);
create index if not exists saved_trials_has_update_idx on public.saved_trials (has_update);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_user_notification_settings_updated_at on public.user_notification_settings;
create trigger trg_user_notification_settings_updated_at
before update on public.user_notification_settings
for each row execute function public.set_updated_at();

drop trigger if exists trg_saved_trials_updated_at on public.saved_trials;
create trigger trg_saved_trials_updated_at
before update on public.saved_trials
for each row execute function public.set_updated_at();

alter table public.user_notification_settings enable row level security;
alter table public.saved_trials enable row level security;

drop policy if exists "users_manage_own_notification_settings" on public.user_notification_settings;
create policy "users_manage_own_notification_settings"
on public.user_notification_settings
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "users_manage_own_saved_trials" on public.saved_trials;
create policy "users_manage_own_saved_trials"
on public.saved_trials
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);
