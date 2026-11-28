-- App Sport : schéma initial
-- Règle : RLS activé sur chaque table, chacun ne voit que ses lignes.
-- (select auth.uid()) plutôt que auth.uid() : évalué une fois par requête (performance RLS).

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  sex text check (sex in ('male', 'female')),
  birth_year int check (birth_year between 1920 and 2020),
  height_cm numeric(5,1) check (height_cm between 100 and 250),
  level text check (level in ('beginner', 'intermediate', 'advanced')) default 'beginner',
  silhouette_now smallint check (silhouette_now between 0 and 4),
  silhouette_goal smallint check (silhouette_goal between 0 and 4),
  priority_zones text[] not null default '{}' check (cardinality(priority_zones) <= 3),
  availability jsonb not null default '{}'::jsonb, -- jours, durée, moment
  equipment text[] not null default '{}',
  limitations text,
  health_screening jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  measured_on date not null default current_date,
  weight_kg numeric(5,1),
  waist_cm numeric(5,1),
  hips_cm numeric(5,1),
  chest_cm numeric(5,1),
  arm_cm numeric(4,1),
  thigh_cm numeric(4,1),
  created_at timestamptz not null default now()
);
create index measurements_user_date on public.measurements (user_id, measured_on desc);

create table public.exercises (
  id text primary key,                       -- slug : 'pompes-declinees'
  name text not null,
  primary_zones text[] not null,
  secondary_zones text[] not null default '{}',
  progression_group text not null,           -- 'push-horizontal'
  progression_level smallint not null,       -- 1 = plus facile
  mode text not null check (mode in ('reps', 'time')),
  rep_range int4range,
  animation_key text not null,
  cues text[] not null default '{}',
  contraindications text[] not null default '{}',
  equipment text[] not null default '{}'
);

create table public.programs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  starts_on date not null,
  weeks smallint not null default 4,
  params jsonb not null,                     -- paramètres du moteur au moment de la génération
  plan jsonb not null,                       -- séances prévues
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  program_id uuid references public.programs (id) on delete set null,
  kind text not null check (kind in ('strength', 'run', 'activity')),
  title text not null,
  planned_on date,
  started_at timestamptz,
  completed_at timestamptz,
  duration_s int check (duration_s >= 0),
  rpe smallint check (rpe between 1 and 10),
  activity_type text,                        -- pour kind = 'activity' : 'velo', 'foot'…
  notes text,
  created_at timestamptz not null default now()
);
create index sessions_user_date on public.sessions (user_id, planned_on desc);

create table public.set_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  session_id uuid not null references public.sessions (id) on delete cascade,
  exercise_id text not null references public.exercises (id),
  set_index smallint not null,
  reps smallint,
  seconds smallint,
  rir smallint check (rir between 0 and 5),
  created_at timestamptz not null default now()
);
create index set_logs_session on public.set_logs (session_id);
create index set_logs_user_exercise on public.set_logs (user_id, exercise_id, created_at desc);

create table public.runs (
  session_id uuid primary key references public.sessions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  distance_m int not null check (distance_m >= 0),
  moving_time_s int not null check (moving_time_s >= 0),
  avg_pace_s_per_km int,
  route jsonb,                               -- GeoJSON LineString simplifié
  splits jsonb not null default '[]'::jsonb  -- temps par km
);

-- updated_at automatique
create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- RLS
alter table public.profiles     enable row level security;
alter table public.measurements enable row level security;
alter table public.exercises    enable row level security;
alter table public.programs     enable row level security;
alter table public.sessions     enable row level security;
alter table public.set_logs     enable row level security;
alter table public.runs         enable row level security;

create policy "profiles: own rows" on public.profiles
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "measurements: own rows" on public.measurements
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "programs: own rows" on public.programs
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "sessions: own rows" on public.sessions
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "set_logs: own rows" on public.set_logs
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "runs: own rows" on public.runs
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Catalogue : lecture seule pour les utilisateurs connectés, écriture par migrations uniquement
create policy "exercises: read" on public.exercises
  for select to authenticated using (true);
