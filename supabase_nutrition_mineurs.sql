-- ============================================================================
-- Nutrition : protection des joueurs mineurs
-- Lot 6a de PLAN-dashboard-joueur.md, 2026-12-29 (règle confirmée par Kevin)
-- ----------------------------------------------------------------------------
-- Un joueur de moins de 18 ans ne voit plus les chiffres de calories ni le
-- suivi du poids dans sa Nutrition, sauf si son éducateur ou son club les
-- réactive. Ce fichier ne prépare que la règle et les droits : l'écran vient
-- au lot 6b. Aucune donnée existante n'est modifiée ni supprimée.
--
-- Règle de l'âge (point 5 du plan) :
--   * sources : l'âge saisi par le joueur dans sa Nutrition
--     (nutrition_profil.age) et la date de naissance des fiches d'effectif
--     de l'éducateur liées au joueur (equipe_joueurs.date_naissance, fiche
--     au nom du joueur ou affiliation acceptée ou archivée) ;
--   * un âge hors de 3 à 99 ans, ou une date dans le futur, est ignoré ;
--   * si plusieurs âges existent, on garde le plus jeune ;
--   * moins de 18 ans : mineur ; aucun âge connu : inconnu.
--   La date de naissance donnée pour les Avantages n'est PAS utilisée : elle a
--   été recueillie pour un autre usage.
--
-- Contenu :
--   1. Table nutrition_reglages_joueur : un réglage par joueur, « chiffres
--      autorisés » oui ou non, qui l'a décidé, quand. Aucun motif, aucun
--      champ libre : aucune donnée de santé n'est stockée.
--      Lecture : le joueur concerné, son éducateur affilié, son club.
--      Écriture : seulement par la fonction nutrition_regler_chiffres.
--   2. joueur_est_mineur(joueur) : rend 'oui', 'non' ou 'inconnu', jamais la
--      date ni l'âge. Interne : personne ne peut l'appeler directement.
--   3. nutrition_peut_regler(joueur) : vrai pour son éducateur affilié
--      (affiliation acceptée), le compte de son club ou le président du club
--      (club où cet éducateur est accepté). Jamais pour le joueur lui-même.
--   4. nutrition_etat_chiffres(joueur) : ce que l'app lit. Rend
--      { mineur, reactive, visibles }. Appelable par le joueur pour lui-même,
--      et par son éducateur ou son club.
--   5. nutrition_regler_chiffres(joueur, autorise) : l'éducateur ou le club
--      active ou coupe les chiffres. Rend le nouvel état.
--
-- Aucune table, règle ou fonction existante n'est modifiée.
-- Le fichier peut être relancé sans risque.
--
-- Avant d'exécuter : sauvegarde ~/Sauvegardes-DigitalFootball/sauvegarder.sh.
-- Tout est dans une seule transaction : en cas d'erreur, rien n'est appliqué.
-- Après : lancer supabase_nutrition_mineurs_verification.sql (tout à true),
-- puis supabase_nutrition_mineurs_tests.sql (TOTAL à true).
-- ============================================================================

begin;

-- Garde-fou : ce dont ce fichier a besoin doit exister.
do $$
begin
  if to_regclass('public.nutrition_profil') is null
     or to_regclass('public.equipe_joueurs') is null
     or to_regclass('public.affiliations') is null
     or to_regclass('public.club_educateurs') is null
     or to_regprocedure('public.secu_club_ou_president(uuid)') is null
     or not exists (select 1 from information_schema.columns
                     where table_schema = 'public' and table_name = 'nutrition_profil' and column_name = 'age')
     or not exists (select 1 from information_schema.columns
                     where table_schema = 'public' and table_name = 'equipe_joueurs' and column_name = 'date_naissance')
     or not exists (select 1 from information_schema.columns
                     where table_schema = 'public' and table_name = 'equipe_joueurs' and column_name = 'joueur_id') then
    raise exception 'Table, colonne ou fonction attendue absente : rien n''a été changé. Envoie ce message à Claude.';
  end if;
end $$;

-- ── 1. Table du réglage ─────────────────────────────────────────────────────
create table if not exists public.nutrition_reglages_joueur (
  joueur_id          uuid primary key references public.profiles(id) on delete cascade,
  chiffres_autorises boolean not null default false,
  decide_par         uuid references public.profiles(id) on delete set null,
  decide_le          timestamptz not null default now()
);

comment on table public.nutrition_reglages_joueur is
  'Nutrition : réactivation des chiffres (calories, poids) pour un joueur mineur, décidée par son éducateur ou son club. Aucun motif stocké. Écriture seulement par nutrition_regler_chiffres.';

alter table public.nutrition_reglages_joueur enable row level security;

revoke all on table public.nutrition_reglages_joueur from public, anon, authenticated;
grant select on table public.nutrition_reglages_joueur to authenticated;

-- ── 2. Âge : oui, non ou inconnu (interne) ──────────────────────────────────
create or replace function public.joueur_est_mineur(p_joueur_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  with ages as (
    select np.age as age
      from public.nutrition_profil np
     where np.joueur_id = p_joueur_id
       and np.age is not null
    union all
    select extract(year from age(current_date, ej.date_naissance))::int
      from public.equipe_joueurs ej
     where ej.date_naissance is not null
       and ej.date_naissance <= current_date
       and (
             ej.joueur_id = p_joueur_id
             or exists (
               select 1 from public.affiliations a
                where a.equipe_joueur_id = ej.id
                  and a.joueur_id = p_joueur_id
                  and a.statut in ('accepte', 'archive')
             )
           )
  ),
  valides as (
    select age from ages where age between 3 and 99
  )
  select case
           when p_joueur_id is null then 'inconnu'
           when not exists (select 1 from valides) then 'inconnu'
           when (select min(age) from valides) < 18 then 'oui'
           else 'non'
         end
$$;

revoke all on function public.joueur_est_mineur(uuid) from public, anon, authenticated;

comment on function public.joueur_est_mineur(uuid) is
  'Interne. oui / non / inconnu selon l''âge saisi en Nutrition et les dates des fiches d''effectif liées au joueur (le plus jeune retenu). Ne rend jamais la date ni l''âge.';

-- ── 3. Qui peut régler les chiffres d'un joueur ─────────────────────────────
create or replace function public.nutrition_peut_regler(p_joueur_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
    and p_joueur_id is not null
    and p_joueur_id <> auth.uid()
    and exists (
      select 1
        from public.affiliations a
       where a.joueur_id = p_joueur_id
         and a.statut = 'accepte'
         and (
               a.educateur_id = auth.uid()
               or exists (
                 select 1 from public.club_educateurs ce
                  where ce.educateur_id = a.educateur_id
                    and ce.statut = 'accepte'
                    and public.secu_club_ou_president(ce.club_id)
               )
             )
    )
$$;

revoke all on function public.nutrition_peut_regler(uuid) from public, anon;
grant execute on function public.nutrition_peut_regler(uuid) to authenticated;

comment on function public.nutrition_peut_regler(uuid) is
  'Nutrition : vrai pour l''éducateur affilié (acceptée) du joueur, ou le compte ou le président d''un club où cet éducateur est accepté. Jamais pour le joueur lui-même.';

-- Lecture de la table : le joueur concerné, ou qui peut régler.
drop policy if exists nutrition_reglages_lecture on public.nutrition_reglages_joueur;
create policy nutrition_reglages_lecture on public.nutrition_reglages_joueur
  for select to authenticated
  using (joueur_id = auth.uid() or public.nutrition_peut_regler(joueur_id));

-- ── 4. État lu par l'app ─────────────────────────────────────────────────────
create or replace function public.nutrition_etat_chiffres(p_joueur_id uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_joueur  uuid := coalesce(p_joueur_id, auth.uid());
  v_mineur  text;
  v_reactive boolean;
begin
  if auth.uid() is null or v_joueur is null then
    raise exception 'Connexion requise.' using errcode = '42501';
  end if;
  if v_joueur <> auth.uid() and not public.nutrition_peut_regler(v_joueur) then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;

  v_mineur := public.joueur_est_mineur(v_joueur);
  select r.chiffres_autorises into v_reactive
    from public.nutrition_reglages_joueur r
   where r.joueur_id = v_joueur;
  v_reactive := coalesce(v_reactive, false);

  return jsonb_build_object(
    'mineur', v_mineur,
    'reactive', v_reactive,
    'visibles', v_mineur = 'non' or v_reactive
  );
end;
$$;

revoke all on function public.nutrition_etat_chiffres(uuid) from public, anon;
grant execute on function public.nutrition_etat_chiffres(uuid) to authenticated;

comment on function public.nutrition_etat_chiffres(uuid) is
  'Nutrition : { mineur: oui|non|inconnu, reactive, visibles }. Le joueur pour lui-même, ou son éducateur ou son club. visibles = majeur, ou chiffres réactivés.';

-- ── 5. Réglage par l'éducateur ou le club ───────────────────────────────────
create or replace function public.nutrition_regler_chiffres(p_joueur_id uuid, p_autorise boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_joueur_id is null or p_autorise is null then
    raise exception 'Joueur ou choix manquant.' using errcode = '22023';
  end if;
  if not public.nutrition_peut_regler(p_joueur_id) then
    raise exception 'Réservé à l''éducateur ou au club du joueur.' using errcode = '42501';
  end if;

  insert into public.nutrition_reglages_joueur as r (joueur_id, chiffres_autorises, decide_par, decide_le)
  values (p_joueur_id, p_autorise, auth.uid(), now())
  on conflict (joueur_id) do update
    set chiffres_autorises = excluded.chiffres_autorises,
        decide_par         = excluded.decide_par,
        decide_le          = excluded.decide_le;

  return public.nutrition_etat_chiffres(p_joueur_id);
end;
$$;

revoke all on function public.nutrition_regler_chiffres(uuid, boolean) from public, anon;
grant execute on function public.nutrition_regler_chiffres(uuid, boolean) to authenticated;

comment on function public.nutrition_regler_chiffres(uuid, boolean) is
  'Nutrition : l''éducateur affilié ou le club du joueur active (true) ou coupe (false) les chiffres de calories et de poids. Rend le nouvel état.';

commit;
