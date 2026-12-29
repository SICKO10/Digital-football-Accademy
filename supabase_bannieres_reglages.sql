-- ============================================================================
-- Identité du club et filtre des bannières, réglables depuis /coach
-- Bloc 4 de PLAN-bannieres-club.md, 2026-12-29
-- ----------------------------------------------------------------------------
-- Service Digital Football : depuis l'onglet admin « Bannières clubs »,
-- Kevin peut (1) poser les couleurs principale et secondaire d'un club,
-- (2) régler le voile posé sur les bannières du dashboard club (couleur,
-- intensité, ou pas de voile du tout).
--
-- 1. Fonction admin_identite_club(club, principale, secondaire)
--    Réservée aux comptes admin Digital Football (est_admin_coach), seulement
--    pour un vrai compte club (plan = 'club'), couleurs au format #rrggbb.
--    Elle ne modifie QUE couleur_principale et couleur_secondaire : la table
--    profiles n'est pas ouverte davantage. Le club garde son écran
--    Mon club › Identité et peut toujours changer ces couleurs lui-même.
--
-- 2. Table bannieres_clubs_reglages (réglage du voile)
--    Une ligne = un club + une rubrique. Rubrique « * » = réglage par défaut
--    du club ; une rubrique nommée (mêmes noms que les photos, sauf mon-club
--    qui reste une photo seule, sans voile) = réglage de cette rubrique, qui
--    prime sur « * ».
--      mode       standard     : le voile actuel (couleur du club, intensité normale)
--                 personnalise : couleur choisie (vide = couleur principale du
--                                club) et intensité de 0 à 100 (100 = le voile
--                                actuel, 30 = un voile à 30 %)
--                 aucun        : pas de voile du tout
--    Lecture : admins, et pour son propre club le compte club, son président
--    et son staff (comme les photos). Écriture : admins seulement.
--    Aucune ligne = comportement d'aujourd'hui, inchangé pour tous les clubs.
--
-- Aucune table, règle ou fonction existante n'est modifiée.
-- Le fichier peut être relancé sans risque (rien n'est créé deux fois).
--
-- Avant d'exécuter : sauvegarde ~/Sauvegardes-DigitalFootball/sauvegarder.sh.
-- Tout est dans une seule transaction : en cas d'erreur, rien n'est appliqué.
-- ============================================================================

begin;

-- Garde-fou : ce dont ce fichier a besoin doit exister.
do $$
begin
  if to_regprocedure('public.est_admin_coach()') is null
     or to_regprocedure('public.secu_club_ou_staff(uuid)') is null
     or to_regclass('public.profiles') is null
     or not exists (select 1 from information_schema.columns
                     where table_schema = 'public' and table_name = 'profiles'
                       and column_name in ('couleur_principale', 'couleur_secondaire')
                    having count(*) = 2) then
    raise exception 'Fonction, table ou colonne attendue absente : rien n''a été changé. Envoie ce message à Claude.';
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 1. Couleurs du club posées par Digital Football
-- ----------------------------------------------------------------------------
create or replace function public.admin_identite_club(
  p_club_id uuid,
  p_principale text,
  p_secondaire text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_p text := lower(trim(coalesce(p_principale, '')));
  v_s text := lower(trim(coalesce(p_secondaire, '')));
begin
  if not public.est_admin_coach() then
    raise exception 'Réservé à Digital Football.' using errcode = '42501';
  end if;
  if v_p !~ '^#[0-9a-f]{6}$' or v_s !~ '^#[0-9a-f]{6}$' then
    raise exception 'Couleur invalide : format #rrggbb attendu.' using errcode = '22023';
  end if;

  update public.profiles
     set couleur_principale = v_p,
         couleur_secondaire = v_s
   where id = p_club_id
     and plan = 'club';

  if not found then
    raise exception 'Ce compte n''est pas un club.' using errcode = '22023';
  end if;

  return jsonb_build_object('couleur_principale', v_p, 'couleur_secondaire', v_s);
end;
$$;

revoke all on function public.admin_identite_club(uuid, text, text) from public, anon;
grant execute on function public.admin_identite_club(uuid, text, text) to authenticated;

comment on function public.admin_identite_club(uuid, text, text) is
  'Bannières clubs (/coach) : couleurs principale et secondaire d''un club, posées par un admin Digital Football. Ne touche que ces 2 colonnes.';

-- ----------------------------------------------------------------------------
-- 2. Réglage du voile des bannières
-- ----------------------------------------------------------------------------
create table if not exists public.bannieres_clubs_reglages (
  club_id     uuid        not null references public.profiles(id) on delete cascade,
  rubrique    text        not null,
  mode        text        not null default 'standard',
  couleur     text,
  intensite   smallint,
  modifie_le  timestamptz not null default now(),
  primary key (club_id, rubrique),
  constraint bannieres_clubs_reglages_rubrique check (rubrique in (
    '*', 'bibliotheque', 'categories', 'configuration', 'deplacements', 'discipline',
    'educateurs', 'evenements', 'finance', 'newsletter', 'planning', 'profil',
    'projet-sportif', 'stats-equipe', 'taches')),
  constraint bannieres_clubs_reglages_mode check (mode in ('standard', 'personnalise', 'aucun')),
  constraint bannieres_clubs_reglages_couleur check (couleur is null or couleur ~ '^#[0-9a-f]{6}$'),
  constraint bannieres_clubs_reglages_intensite check (intensite is null or intensite between 0 and 100),
  -- personnalisé : une intensité ; standard et aucun : ni couleur ni intensité.
  constraint bannieres_clubs_reglages_coherence check (
    (mode = 'personnalise' and intensite is not null)
    or (mode in ('standard', 'aucun') and couleur is null and intensite is null))
);

comment on table public.bannieres_clubs_reglages is
  'Bannières clubs : voile des photos d''en-tête du dashboard club, réglé par Digital Football. Rubrique * = défaut du club. Aucune ligne = voile standard.';

-- Date de modification tenue par le serveur.
create or replace function public.bannieres_clubs_reglages_date()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.modifie_le := now();
  return new;
end;
$$;

revoke all on function public.bannieres_clubs_reglages_date() from public, anon, authenticated;

drop trigger if exists bannieres_clubs_reglages_date on public.bannieres_clubs_reglages;
create trigger bannieres_clubs_reglages_date
  before insert or update on public.bannieres_clubs_reglages
  for each row execute function public.bannieres_clubs_reglages_date();

-- Droits : rien pour les visiteurs ; lecture et écriture pour les comptes
-- connectés, filtrées ligne par ligne par les règles ci-dessous.
alter table public.bannieres_clubs_reglages enable row level security;
revoke all on table public.bannieres_clubs_reglages from public, anon, authenticated;
grant select, insert, update, delete on table public.bannieres_clubs_reglages to authenticated;

drop policy if exists bannieres_clubs_reglages_lecture on public.bannieres_clubs_reglages;
create policy bannieres_clubs_reglages_lecture on public.bannieres_clubs_reglages
  for select to authenticated
  using (public.est_admin_coach() or public.secu_club_ou_staff(club_id));

drop policy if exists bannieres_clubs_reglages_ajout on public.bannieres_clubs_reglages;
create policy bannieres_clubs_reglages_ajout on public.bannieres_clubs_reglages
  for insert to authenticated
  with check (
    public.est_admin_coach()
    and exists (select 1 from public.profiles p where p.id = club_id and p.plan = 'club'));

drop policy if exists bannieres_clubs_reglages_modif on public.bannieres_clubs_reglages;
create policy bannieres_clubs_reglages_modif on public.bannieres_clubs_reglages
  for update to authenticated
  using (public.est_admin_coach())
  with check (
    public.est_admin_coach()
    and exists (select 1 from public.profiles p where p.id = club_id and p.plan = 'club'));

drop policy if exists bannieres_clubs_reglages_retrait on public.bannieres_clubs_reglages;
create policy bannieres_clubs_reglages_retrait on public.bannieres_clubs_reglages
  for delete to authenticated
  using (public.est_admin_coach());

commit;
