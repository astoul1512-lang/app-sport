-- Le lecteur de mangas prend la place d'App Sport sur ce projet Supabase.

-- 1) App Sport est mise de côté, pas effacée : ses tables partent dans un schéma que
--    l'API n'expose pas. Pour tout supprimer un jour : drop schema archive_sport cascade;
create schema archive_sport;
revoke all on schema archive_sport from public, anon, authenticated;

drop trigger on_auth_user_created on auth.users;
alter table public.profiles     set schema archive_sport;
alter table public.measurements set schema archive_sport;
alter table public.exercises    set schema archive_sport;
alter table public.programs     set schema archive_sport;
alter table public.sessions     set schema archive_sport;
alter table public.set_logs     set schema archive_sport;
alter table public.runs         set schema archive_sport;
alter function public.set_updated_at()  set schema archive_sport;
alter function public.handle_new_user() set schema archive_sport;
alter function public.delete_account()  set schema archive_sport;

-- 2) Qui a le droit d'utiliser la bibliothèque. Le projet accepte les inscriptions :
--    sans cette liste, n'importe qui pourrait remplir l'espace de stockage.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table private.manga_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table private.manga_members enable row level security;
insert into private.manga_members (user_id) select id from auth.users;

-- security definer : la liste n'est lisible par personne, seule la réponse oui/non l'est.
create function private.is_manga_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.manga_members where user_id = (select auth.uid()));
$$;
revoke execute on function private.is_manga_member() from public, anon;
grant execute on function private.is_manga_member() to authenticated;

-- 3) Synchronisation : la modification la plus récente gagne, et server_at sert de
--    repère aux appareils pour ne demander que ce qui a changé.
create function private.manga_sync_row() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- Un appareil dont l'horloge avance ne doit pas bloquer les autres.
  new.updated_at := least(new.updated_at, now() + interval '1 minute');
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null;
  end if;
  new.server_at := clock_timestamp();
  return new;
end;
$$;
grant execute on function private.manga_sync_row() to authenticated;

create table public.manga_series (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  title text not null,
  author text not null default '',
  description text not null default '',
  tags text[] not null default '{}',
  direction text not null default 'rtl' check (direction in ('rtl', 'ltr', 'webtoon')),
  favorite boolean not null default false,
  cover_volume_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  server_at timestamptz not null default now(),
  deleted boolean not null default false,
  primary key (user_id, id)
);

create table public.manga_volumes (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  series_id uuid not null,
  title text not null default '',
  kind text not null default 'volume' check (kind in ('volume', 'chapter', 'other')),
  number numeric,
  page_count int not null check (page_count >= 0),
  pages jsonb not null default '[]'::jsonb,   -- [largeur, hauteur, marges g/h/d/b] par page
  bytes bigint not null default 0,
  ext text not null default 'webp',
  source_hash text not null default '',
  shift_spreads boolean not null default false,
  in_cloud boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  server_at timestamptz not null default now(),
  deleted boolean not null default false,
  primary key (user_id, id)
);

create table public.manga_progress (          -- id = celui du tome
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  page int not null default 0 check (page >= 0),
  finished boolean not null default false,
  times_read int not null default 0,
  last_read_at timestamptz,
  updated_at timestamptz not null default now(),
  server_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.manga_bookmarks (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  volume_id uuid not null,
  page int not null check (page >= 0),
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  server_at timestamptz not null default now(),
  deleted boolean not null default false,
  primary key (user_id, id)
);

create table public.manga_days (              -- id = « jour:appareil »
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  day date not null,
  seconds int not null default 0 check (seconds >= 0),
  pages int not null default 0 check (pages >= 0),
  updated_at timestamptz not null default now(),
  server_at timestamptz not null default now(),
  primary key (user_id, id)
);

do $$
declare t text;
begin
  foreach t in array array['manga_series', 'manga_volumes', 'manga_progress', 'manga_bookmarks', 'manga_days']
  loop
    execute format('create index %I on public.%I (user_id, server_at)', t || '_sync', t);
    execute format('create trigger sync_row before insert or update on public.%I
                    for each row execute function private.manga_sync_row()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "lignes du membre" on public.%I for all to authenticated
                    using ((select auth.uid()) = user_id and (select private.is_manga_member()))
                    with check ((select auth.uid()) = user_id and (select private.is_manga_member()))', t);
  end loop;
end;
$$;

-- 4) Les pages : un espace privé, un dossier par membre (<utilisateur>/<tome>/<page>).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('manga', 'manga', false, 20971520,
        array['image/webp', 'image/jpeg', 'application/octet-stream']);

create policy "manga: lire" on storage.objects for select to authenticated
  using (bucket_id = 'manga' and (storage.foldername(name))[1] = (select auth.uid())::text
         and (select private.is_manga_member()));
create policy "manga: ajouter" on storage.objects for insert to authenticated
  with check (bucket_id = 'manga' and (storage.foldername(name))[1] = (select auth.uid())::text
              and (select private.is_manga_member()));
create policy "manga: remplacer" on storage.objects for update to authenticated
  using (bucket_id = 'manga' and (storage.foldername(name))[1] = (select auth.uid())::text
         and (select private.is_manga_member()))
  with check (bucket_id = 'manga' and (storage.foldername(name))[1] = (select auth.uid())::text
              and (select private.is_manga_member()));
create policy "manga: supprimer" on storage.objects for delete to authenticated
  using (bucket_id = 'manga' and (storage.foldername(name))[1] = (select auth.uid())::text
         and (select private.is_manga_member()));
