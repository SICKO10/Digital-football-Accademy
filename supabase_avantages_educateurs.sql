-- Avantages partenaires : ouvrir la carte adhérent aux éducateurs rattachés à un club.
--
-- PRÉREQUIS : sauvegarde Supabase faite juste avant
--   (~/Sauvegardes-DigitalFootball/sauvegarder.sh).
-- Décision de Kevin (2026-12-17) : option A. L'éducateur déclare sa date de
-- naissance, obligatoire pour obtenir la carte.
--
-- Effets :
--   A. Nouvelle table avantages_dates_naissance : la date déclarée par un
--      éducateur pour ses avantages. Verrouillée une fois saisie : personne ne
--      peut la modifier depuis l'appli (ni lui, ni son club). Une erreur de
--      saisie se corrige par Kevin en SQL. Lecture : sa propre ligne seulement.
--      Pourquoi pas profiles.date_naissance : cette colonne est modifiable
--      librement par l'utilisateur et par son club ; un éducateur de 17 ans
--      pourrait se vieillir pour débloquer les offres réservées aux majeurs.
--   B. Nouvelle fonction appli declarer_date_naissance_avantages(date) :
--      fonction ouverte, éducateur rattaché à un club (lien accepté), âge
--      pas déjà connu par une fiche joueur, date plausible, une seule fois.
--   C. avantages_clubs_de(user) : ajoute les clubs où l'utilisateur est
--      éducateur (club_educateurs accepté). Les clubs des joueurs : inchangés.
--   D. avantages_tranche_age(user) : la fiche joueur reste prioritaire. Si elle
--      ne donne rien, et seulement pour un éducateur rattaché, la date déclarée
--      en A est utilisée. Rien ne change pour les joueurs.
--   Conséquence : mes_avantages, activer_avantages, jeton_carte, la caisse du
--   sponsor et mes_economies reconnaissent l'éducateur sans autre changement.
--   L'interrupteur n'est pas touché : la fonction reste fermée (sauf testeurs).
--
-- Garde-fous : une seule transaction. Si un contrôle d'entrée ou de sortie
-- échoue, rien n'est modifié (message « ARRÊT : … »).
--
-- NE PAS EXÉCUTER SANS VALIDATION EXPLICITE.

begin;

set local check_function_bodies = on;

-- ─────────────────────────────────────────────────────────────────────────
-- 0. Contrôles d'entrée.
-- ─────────────────────────────────────────────────────────────────────────
do $$
begin
  if to_regclass('public.avantages_dates_naissance') is not null then
    raise exception 'ARRÊT : la table avantages_dates_naissance existe déjà (script déjà lancé ?). Rien n''a été modifié.';
  end if;
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.proname = 'declarer_date_naissance_avantages') then
    raise exception 'ARRÊT : declarer_date_naissance_avantages existe déjà (script déjà lancé ?). Rien n''a été modifié.';
  end if;
  if to_regprocedure('public.avantages_clubs_de(uuid)') is null
     or to_regprocedure('public.avantages_tranche_age(uuid)') is null
     or to_regprocedure('public.avantages_ouverts_pour(uuid)') is null
     or to_regprocedure('public.avantages_aujourdhui()') is null then
    raise exception 'ARRÊT : une fonction interne des avantages est absente (espace sponsor étape 2 non appliqué ?). Rien n''a été modifié.';
  end if;
  if (select prosrc from pg_proc where oid = 'public.avantages_clubs_de(uuid)'::regprocedure) not like '%public.affiliations a%'
     or (select prosrc from pg_proc where oid = 'public.avantages_tranche_age(uuid)'::regprocedure) not like '%public.equipe_joueurs ej%' then
    raise exception 'ARRÊT : avantages_clubs_de ou avantages_tranche_age ne ressemble pas à la version attendue. Rien n''a été modifié.';
  end if;
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'club_educateurs' and column_name = 'educateur_id') then
    raise exception 'ARRÊT : club_educateurs.educateur_id absente. Rien n''a été modifié.';
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────
-- A. Table des dates déclarées (éducateurs).
-- ─────────────────────────────────────────────────────────────────────────
create table public.avantages_dates_naissance (
  user_id        uuid primary key references public.profiles(id) on delete cascade,
  date_naissance date not null,
  declaree_le    timestamptz not null default now()
);
comment on table public.avantages_dates_naissance is
  'digital-football:avantages-educateurs : date de naissance déclarée par un éducateur pour ses avantages partenaires. Écriture uniquement par declarer_date_naissance_avantages (une fois). Correction : Kevin en SQL.';

alter table public.avantages_dates_naissance enable row level security;
revoke all on table public.avantages_dates_naissance from public, anon, authenticated;
grant select on table public.avantages_dates_naissance to authenticated;
create policy avantages_dates_naissance_select_soi
  on public.avantages_dates_naissance
  for select to authenticated
  using (user_id = auth.uid());

-- ─────────────────────────────────────────────────────────────────────────
-- C. Clubs de l'utilisateur : joueur (inchangé) + éducateur rattaché.
-- ─────────────────────────────────────────────────────────────────────────
create or replace function public.avantages_clubs_de(p_user uuid)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select distinct x.club_id
  from (
    select ce.club_id
    from public.affiliations a
    join public.club_educateurs ce on ce.educateur_id = a.educateur_id
    where p_user is not null
      and a.joueur_id = p_user
      and a.statut = 'accepte'
      and ce.statut = 'accepte'
      and ce.club_id is not null
    union
    select ce.club_id
    from public.club_educateurs ce
    where p_user is not null
      and ce.educateur_id = p_user
      and ce.statut = 'accepte'
      and ce.club_id is not null
  ) x
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- D. Tranche d'âge : fiche joueur d'abord, sinon date déclarée (éducateur).
-- ─────────────────────────────────────────────────────────────────────────
create or replace function public.avantages_tranche_age(p_user uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  with dn_joueur as (
    select ej.date_naissance as d
    from public.equipe_joueurs ej
    where p_user is not null
      and ej.joueur_id = p_user
      and ej.date_naissance is not null
      and ej.date_naissance <= public.avantages_aujourdhui()
      and ej.date_naissance > (public.avantages_aujourdhui() - interval '100 years')::date
    order by ej.created_at desc nulls last, ej.id desc
    limit 1
  ),
  dn as (
    select d from dn_joueur
    union all
    select x.date_naissance
    from public.avantages_dates_naissance x
    where p_user is not null
      and x.user_id = p_user
      and not exists (select 1 from dn_joueur)
      and exists (select 1 from public.club_educateurs ce
                  where ce.educateur_id = p_user and ce.statut = 'accepte' and ce.club_id is not null)
      and x.date_naissance <= public.avantages_aujourdhui()
      and x.date_naissance > (public.avantages_aujourdhui() - interval '100 years')::date
  )
  select case
    when not exists (select 1 from dn) then 'inconnu'
    when (select d from dn limit 1) > (public.avantages_aujourdhui() - interval '15 years')::date then 'moins_15'
    when (select d from dn limit 1) > (public.avantages_aujourdhui() - interval '18 years')::date then '15_17'
    else 'majeur'
  end
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- B. Éducateur : déclarer sa date de naissance (une seule fois).
-- ─────────────────────────────────────────────────────────────────────────
create function public.declarer_date_naissance_avantages(p_date date)
returns table (date_naissance date, declaree_le timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_auj date;
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;
  if not public.avantages_ouverts_pour(v_uid) then
    raise exception using message = 'FONCTION_FERMEE', detail = 'Les avantages partenaires ne sont pas encore ouverts.';
  end if;
  if not exists (select 1 from public.club_educateurs ce
                 where ce.educateur_id = v_uid and ce.statut = 'accepte' and ce.club_id is not null) then
    raise exception using message = 'PAS_DE_CLUB', detail = 'Vous devez être rattaché à un club.';
  end if;
  if exists (select 1 from public.avantages_dates_naissance x where x.user_id = v_uid) then
    raise exception using message = 'DATE_DEJA_DECLAREE',
      detail = 'Votre date de naissance est déjà enregistrée. Pour la corriger, contactez le support.';
  end if;
  if public.avantages_tranche_age(v_uid) <> 'inconnu' then
    raise exception using message = 'DATE_DEJA_CONNUE', detail = 'Votre âge est déjà connu par votre fiche joueur.';
  end if;
  v_auj := public.avantages_aujourdhui();
  if p_date is null
     or p_date > (v_auj - interval '10 years')::date
     or p_date <= (v_auj - interval '100 years')::date then
    raise exception using message = 'DATE_INVALIDE', detail = 'Cette date de naissance n''est pas valable.';
  end if;
  return query
  insert into public.avantages_dates_naissance as x (user_id, date_naissance)
  values (v_uid, p_date)
  returning x.date_naissance, x.declaree_le;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- Droits et marqueurs.
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_f text;
begin
  foreach v_f in array array['public.avantages_clubs_de(uuid)', 'public.avantages_tranche_age(uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated', v_f);
    execute format('comment on function %s is %L', v_f, 'digital-football:espace-sponsor-etape2 (interne) + avantages-educateurs');
  end loop;
  revoke all on function public.declarer_date_naissance_avantages(date) from public, anon;
  grant execute on function public.declarer_date_naissance_avantages(date) to authenticated;
  comment on function public.declarer_date_naissance_avantages(date) is 'digital-football:avantages-educateurs';
end $$;

-- ─────────────────────────────────────────────────────────────────────────
-- Contrôles finaux (tout est annulé si l'un échoue).
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_f text;
  v_r text;
begin
  -- Internes : aucun rôle de l'appli ne peut les exécuter.
  foreach v_f in array array['public.avantages_clubs_de(uuid)', 'public.avantages_tranche_age(uuid)'] loop
    foreach v_r in array array['anon', 'authenticated'] loop
      if has_function_privilege(v_r, v_f, 'execute') then
        raise exception 'ARRÊT : % peut exécuter %. Rien n''a été modifié.', v_r, v_f;
      end if;
    end loop;
    if not (select prosecdef from pg_proc where oid = v_f::regprocedure) then
      raise exception 'ARRÊT : % n''est plus security definer. Rien n''a été modifié.', v_f;
    end if;
  end loop;

  -- Déclaration : authenticated oui, anon non.
  if has_function_privilege('anon', 'public.declarer_date_naissance_avantages(date)', 'execute')
     or not has_function_privilege('authenticated', 'public.declarer_date_naissance_avantages(date)', 'execute') then
    raise exception 'ARRÊT : droits de declarer_date_naissance_avantages incorrects. Rien n''a été modifié.';
  end if;

  -- Table : RLS active, lecture seule pour authenticated, rien pour anon.
  if not (select relrowsecurity from pg_class where oid = 'public.avantages_dates_naissance'::regclass) then
    raise exception 'ARRÊT : RLS inactive sur avantages_dates_naissance. Rien n''a été modifié.';
  end if;
  if has_table_privilege('anon', 'public.avantages_dates_naissance', 'select')
     or has_table_privilege('authenticated', 'public.avantages_dates_naissance', 'insert')
     or has_table_privilege('authenticated', 'public.avantages_dates_naissance', 'update')
     or has_table_privilege('authenticated', 'public.avantages_dates_naissance', 'delete')
     or not has_table_privilege('authenticated', 'public.avantages_dates_naissance', 'select') then
    raise exception 'ARRÊT : droits de la table avantages_dates_naissance incorrects. Rien n''a été modifié.';
  end if;

  -- Joueurs inchangés : la tranche d'âge d'un joueur ne dépend pas de la nouvelle table (vide ici).
  if exists (select 1 from public.avantages_dates_naissance) then
    raise exception 'ARRÊT : la table devrait être vide. Rien n''a été modifié.';
  end if;

  -- L'interrupteur n'a pas bougé.
  if (select avantages_actifs from public.sponsor_reglages) is distinct from false then
    raise exception 'ARRÊT : l''interrupteur des avantages n''est plus éteint. Rien n''a été modifié.';
  end if;

  raise notice 'Avantages éducateurs : tous les contrôles sont OK (1 table, 1 fonction appli, 2 fonctions internes mises à jour).';
end $$;

commit;
