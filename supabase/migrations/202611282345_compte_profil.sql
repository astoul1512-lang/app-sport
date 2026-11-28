-- Lot 1 : compte, profil et identité.

-- 1) Réglages, consentement et fin d'onboarding sur le profil.
alter table public.profiles
  add column settings jsonb not null default '{}'::jsonb,
  add column consented_at timestamptz,
  add column onboarding_completed_at timestamptz;

-- 2) Fiche profil créée automatiquement à l'inscription.
-- security definer : le trigger s'exécute à l'insertion dans auth.users, sans
-- session utilisateur ; il doit pouvoir écrire dans public.profiles malgré la RLS.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id, consented_at)
  values (
    new.id,
    case when (new.raw_user_meta_data ->> 'consent') = 'true' then now() end
  );
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3) Suppression de compte en libre-service.
-- security definer : supprimer une ligne de auth.users exige un rôle élevé ;
-- la fonction ne supprime que l'utilisateur courant, jamais un autre.
-- La cascade (on delete cascade) efface toutes ses données applicatives.
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'delete_account: utilisateur non authentifié';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke execute on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
