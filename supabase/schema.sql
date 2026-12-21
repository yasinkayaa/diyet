-- FitPlan 15 — Supabase PostgreSQL Schema & Row Level Security (RLS)
-- Supabase Dashboard > SQL Editor bölümünde çalıştırın.

-- 1. Otomatik updated_at tetikleyici fonksiyonu
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 2. Kullanıcı profili ve kalori/adım hedefleri
create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  active_plan text not null default 'male_2000'
    check (active_plan in ('male_2000', 'standard_1400')),
  selected_day integer not null default 1
    check (selected_day between 1 and 15),
  daily_step_goal integer not null default 10000
    check (daily_step_goal between 1000 and 50000),
  age integer not null default 34
    check (age between 15 and 100),
  gender text not null default 'male'
    check (gender in ('male', 'female')),
  height_cm integer not null default 180
    check (height_cm between 120 and 230),
  weight_kg numeric(5, 1) not null default 97.0
    check (weight_kg between 35 and 250),
  activity_level text not null default 'moderate'
    check (activity_level in ('sedentary', 'light', 'moderate', 'active')),
  calorie_deficit integer not null default 650
    check (calorie_deficit between 0 and 1000),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_user_profiles_updated_at on public.user_profiles;
create trigger trg_user_profiles_updated_at
  before update on public.user_profiles
  for each row execute function public.set_updated_at();

-- 3. Günlük beslenme, su, adım ve antrenman kayıtları
create table if not exists public.daily_logs (
  user_id uuid not null references auth.users(id) on delete cascade,
  date_key text not null
    check (date_key ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  plan_day integer not null default 1
    check (plan_day between 1 and 15),
  plan_id text not null default 'male_2000'
    check (plan_id in ('male_2000', 'standard_1400')),
  completed_meals text[] not null default '{}',
  water_liters numeric(4, 2) not null default 0
    check (water_liters between 0 and 10),
  steps integer not null default 0
    check (steps between 0 and 100000),
  step_source text not null default 'manual'
    check (step_source in ('manual', 'sensor', 'ios_health', 'android_health', 'file_import')),
  extra_calories integer not null default 0
    check (extra_calories between 0 and 5000),
  workout_completed boolean not null default false,
  workout_code text not null default ''
    check (workout_code in ('', 'A', 'B', 'C', 'cardio', 'rest')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, date_key)
);

drop trigger if exists trg_daily_logs_updated_at on public.daily_logs;
create trigger trg_daily_logs_updated_at
  before update on public.daily_logs
  for each row execute function public.set_updated_at();

create index if not exists idx_daily_logs_user_date
  on public.daily_logs (user_id, date_key desc);

-- 4. Market alışveriş listesi ve semt raf fiyatı güncellemeleri
create table if not exists public.pantry_checks (
  user_id uuid not null references auth.users(id) on delete cascade,
  ingredient_id text not null
    check (char_length(ingredient_id) between 1 and 64 and ingredient_id ~ '^[a-zA-Z0-9_\-]+$'),
  checked boolean not null default false,
  custom_price_bim numeric(8, 2) not null default -1
    check (custom_price_bim between -1 and 10000),
  custom_price_a101 numeric(8, 2) not null default -1
    check (custom_price_a101 between -1 and 10000),
  custom_price_sok numeric(8, 2) not null default -1
    check (custom_price_sok between -1 and 10000),
  custom_price_migros numeric(8, 2) not null default -1
    check (custom_price_migros between -1 and 10000),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, ingredient_id)
);

drop trigger if exists trg_pantry_checks_updated_at on public.pantry_checks;
create trigger trg_pantry_checks_updated_at
  before update on public.pantry_checks
  for each row execute function public.set_updated_at();

-- 5. Row Level Security (RLS) — Yalnızca hesap sahibi kendi kayıtlarına erişebilir
alter table public.user_profiles enable row level security;
alter table public.daily_logs enable row level security;
alter table public.pantry_checks enable row level security;

-- user_profiles policies
drop policy if exists "user_profiles_select_own" on public.user_profiles;
create policy "user_profiles_select_own"
  on public.user_profiles for select
  using (auth.uid() = user_id);

drop policy if exists "user_profiles_insert_own" on public.user_profiles;
create policy "user_profiles_insert_own"
  on public.user_profiles for insert
  with check (auth.uid() = user_id);

drop policy if exists "user_profiles_update_own" on public.user_profiles;
create policy "user_profiles_update_own"
  on public.user_profiles for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "user_profiles_delete_own" on public.user_profiles;
create policy "user_profiles_delete_own"
  on public.user_profiles for delete
  using (auth.uid() = user_id);

-- daily_logs policies
drop policy if exists "daily_logs_select_own" on public.daily_logs;
create policy "daily_logs_select_own"
  on public.daily_logs for select
  using (auth.uid() = user_id);

drop policy if exists "daily_logs_insert_own" on public.daily_logs;
create policy "daily_logs_insert_own"
  on public.daily_logs for insert
  with check (auth.uid() = user_id);

drop policy if exists "daily_logs_update_own" on public.daily_logs;
create policy "daily_logs_update_own"
  on public.daily_logs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "daily_logs_delete_own" on public.daily_logs;
create policy "daily_logs_delete_own"
  on public.daily_logs for delete
  using (auth.uid() = user_id);

-- pantry_checks policies
drop policy if exists "pantry_checks_select_own" on public.pantry_checks;
create policy "pantry_checks_select_own"
  on public.pantry_checks for select
  using (auth.uid() = user_id);

drop policy if exists "pantry_checks_insert_own" on public.pantry_checks;
create policy "pantry_checks_insert_own"
  on public.pantry_checks for insert
  with check (auth.uid() = user_id);

drop policy if exists "pantry_checks_update_own" on public.pantry_checks;
create policy "pantry_checks_update_own"
  on public.pantry_checks for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "pantry_checks_delete_own" on public.pantry_checks;
create policy "pantry_checks_delete_own"
  on public.pantry_checks for delete
  using (auth.uid() = user_id);

-- 6. Arka plan Web Push bildirim abonelikleri (uygulama kapalıyken bildirim için)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null
    check (char_length(endpoint) between 20 and 2048 and endpoint ~ '^https://'),
  p256dh text not null
    check (char_length(p256dh) between 20 and 512),
  auth text not null
    check (char_length(auth) between 10 and 256),
  timezone text not null default 'Europe/Istanbul'
    check (char_length(timezone) between 3 and 64),
  reminder_settings jsonb not null default '{}'::jsonb,
  sent_log jsonb not null default '{}'::jsonb,
  enabled boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, endpoint)
);

drop trigger if exists trg_push_subscriptions_updated_at on public.push_subscriptions;
create trigger trg_push_subscriptions_updated_at
  before update on public.push_subscriptions
  for each row execute function public.set_updated_at();

create index if not exists idx_push_subscriptions_enabled
  on public.push_subscriptions (enabled)
  where enabled = true;

alter table public.push_subscriptions enable row level security;

drop policy if exists "push_subscriptions_select_own" on public.push_subscriptions;
create policy "push_subscriptions_select_own"
  on public.push_subscriptions for select
  using (auth.uid() = user_id);

drop policy if exists "push_subscriptions_insert_own" on public.push_subscriptions;
create policy "push_subscriptions_insert_own"
  on public.push_subscriptions for insert
  with check (auth.uid() = user_id);

drop policy if exists "push_subscriptions_update_own" on public.push_subscriptions;
create policy "push_subscriptions_update_own"
  on public.push_subscriptions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "push_subscriptions_delete_own" on public.push_subscriptions;
create policy "push_subscriptions_delete_own"
  on public.push_subscriptions for delete
  using (auth.uid() = user_id);

-- 7. Oturum açan kullanıcılar için tablo yetkileri ve PostgREST şema yenileme
grant usage on schema public to authenticated;
grant select, insert, update, delete on table
  public.user_profiles,
  public.daily_logs,
  public.pantry_checks,
  public.push_subscriptions
to authenticated;
notify pgrst, 'reload schema';
