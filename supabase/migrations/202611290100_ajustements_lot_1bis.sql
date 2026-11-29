-- Lot 1 bis : objectifs, curseurs de silhouette et séances ajoutées
-- (docs/SPEC-AJUSTEMENTS-1.md §4). Rien d'existant n'est modifié.

-- 1) Objectif principal/secondaire et niveaux gras/muscle (curseurs 0 à 4).
alter table public.profiles
  add column goal_main text,
  add column goal_secondary text,
  add column fat_level_now smallint check (fat_level_now between 0 and 4),
  add column muscle_level_now smallint check (muscle_level_now between 0 and 4),
  add column fat_level_goal smallint check (fat_level_goal between 0 and 4),
  add column muscle_level_goal smallint check (muscle_level_goal between 0 and 4);

-- Reprise des anciennes vignettes (0 mince … 4 forte) : le gras suit l'échelle,
-- le muscle démarre moyen (2), comme levelsFromLegacySilhouette côté app.
-- silhouette_now et silhouette_goal ne sont plus utilisés (suppression dans un lot ultérieur).
update public.profiles
set
  fat_level_now = least(4, greatest(0, silhouette_now)),
  muscle_level_now = 2
where silhouette_now is not null;

update public.profiles
set
  fat_level_goal = least(4, greatest(0, silhouette_goal)),
  muscle_level_goal = 2
where silhouette_goal is not null;

-- 2) Séances : prévue au planning ou ajoutée en plus, ciblage choisi,
-- et séance « passée » (sans culpabiliser : la suite s'adapte).
alter table public.sessions
  add column origin text check (origin in ('planned', 'extra')),
  add column focus text,
  add column skipped_at timestamptz;

-- Un jour « au choix le jour même » se décide au moment de la séance :
-- la contrainte sur kind accepte la nouvelle valeur 'any'.
alter table public.sessions
  drop constraint sessions_kind_check;

alter table public.sessions
  add constraint sessions_kind_check check (kind in ('strength', 'run', 'activity', 'any'));
