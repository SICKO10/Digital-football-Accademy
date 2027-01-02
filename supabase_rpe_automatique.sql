-- =====================================================================
-- RPE automatique (lot 1) · PLAN-rpe-automatique.md · 2027-01-02
--
-- Ce que fait ce fichier :
--   1. Réglage par équipe « Demander le RPE automatiquement » dans
--      charge_travail_reglages (rpe_auto + date d'activation posée par la
--      base, jamais par le téléphone).
--   2. Demandes de RPE : colonnes auto (créée par la base) et
--      cibles_source (appel, equipe, feuille) ; une seule demande
--      automatique par séance ; une demande automatique ne peut viser
--      qu'une séance de l'éducateur qui la crée.
--   3. Absences déclarées : motif A, B ou M (aucun autre détail de santé).
--   4. Sondage (disponibilites) : source 'sondage' ou 'rpe' (déclaré par
--      le joueur dans la fenêtre RPE).
--   5. Nouvelle table educateur_contact_joueurs : le numéro « pour mes
--      joueurs », lisible seulement par la fonction telephone_coach.
--   6. Fonctions : heure d'envoi, création des demandes à la lecture (pas
--      de tâche planifiée), demandes en attente du joueur, déclaration
--      P/A/B/M, numéro du coach, suivi de l'éducateur.
--
-- Ne touche pas : les demandes, réponses, absences et réponses au sondage
-- existantes (seulement des colonnes ajoutées avec une valeur par
-- défaut), l'appel de l'éducateur (presences_entrainement, jamais écrit
-- ici), les règles d'accès existantes, les fonctions charge_travail_equipe
-- et ressenti_collectif_equipe.
--
-- Tout le fichier s'exécute en une seule fois : en cas d'erreur, rien
-- n'est appliqué. Il peut être relancé sans dégât.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 0. Contrôles avant de commencer (ARRÊT si la base n'est pas celle
--    attendue)
-- ---------------------------------------------------------------------
do $$
declare
  v_manque text;
begin
  select string_agg(t, ', ') into v_manque
  from unnest(array['seances_notes_demandes','seances_notes_joueurs','seances_notes_absences',
    'charge_travail_reglages','disponibilites','presences_entrainement','entrainements',
    'matchs_equipe','stats_match','equipe_joueurs','affiliations','club_categories',
    'profiles','parents_acces']) t
  where to_regclass('public.' || t) is null;
  if v_manque is not null then
    raise exception 'ARRÊT : table(s) absente(s) : %. Rien n''a été modifié.', v_manque;
  end if;

  select string_agg(c, ', ') into v_manque
  from unnest(array[
    'entrainements.date','entrainements.heure','entrainements.educateur_id','entrainements.club_categorie_id',
    'matchs_equipe.date','matchs_equipe.heure','matchs_equipe.adversaire','matchs_equipe.educateur_id','matchs_equipe.club_categorie_id',
    'seances_notes_demandes.match_id','seances_notes_demandes.entrainement_id','seances_notes_demandes.joueurs_cibles','seances_notes_demandes.statut',
    'seances_notes_absences.demande_id','seances_notes_absences.joueur_id',
    'seances_notes_joueurs.demande_id','seances_notes_joueurs.joueur_id',
    'charge_travail_reglages.educateur_id','charge_travail_reglages.club_categorie_id',
    'presences_entrainement.statut','presences_entrainement.present','presences_entrainement.joueur_id','presences_entrainement.entrainement_id',
    'disponibilites.seance_id','disponibilites.match_id','disponibilites.statut','disponibilites.joueur_id','disponibilites.updated_at',
    'stats_match.minutes','stats_match.a_participe','stats_match.joueur_id','stats_match.match_id',
    'equipe_joueurs.joueur_id','equipe_joueurs.educateur_id','equipe_joueurs.club_categorie_id',
    'affiliations.equipe_joueur_id','affiliations.educateur_id','affiliations.joueur_id','affiliations.statut',
    'club_categories.nom','club_categories.equipe',
    'profiles.plan','profiles.modele_outils','profiles.prenom','profiles.nom',
    'parents_acces.parent_id','parents_acces.joueur_id','parents_acces.statut']) c
  where not exists (select 1 from information_schema.columns
                    where table_schema = 'public'
                      and table_name = split_part(c, '.', 1) and column_name = split_part(c, '.', 2));
  if v_manque is not null then
    raise exception 'ARRÊT : colonne(s) absente(s) : %. Rien n''a été modifié.', v_manque;
  end if;

  if to_regprocedure('public.a_outil(uuid, text)') is null then
    raise exception 'ARRÊT : fonction a_outil absente. Rien n''a été modifié.';
  end if;

  -- Les index uniques sur lesquels s'appuient les « on conflict ».
  if not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'disponibilites_joueur_id_seance_id_key')
     or not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'disponibilites_joueur_id_match_id_key')
     or not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'seances_notes_absences_demande_id_joueur_id_key')
     or not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'seances_notes_demandes_un_par_match') then
    raise exception 'ARRÊT : un index unique attendu est absent. Rien n''a été modifié.';
  end if;

  -- Une colonne déjà là (fichier relancé) doit avoir le bon type.
  if exists (select 1 from information_schema.columns
             where table_schema = 'public'
               and ((table_name = 'seances_notes_demandes' and column_name = 'auto' and data_type <> 'boolean')
                 or (table_name = 'charge_travail_reglages' and column_name = 'rpe_auto' and data_type <> 'boolean')
                 or (table_name = 'disponibilites' and column_name = 'source' and data_type <> 'text')
                 or (table_name = 'seances_notes_absences' and column_name = 'motif' and data_type <> 'text'))) then
    raise exception 'ARRÊT : une colonne existe déjà avec un autre type. Rien n''a été modifié.';
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 1. Colonnes ajoutées (aucune supprimée ni renommée)
-- ---------------------------------------------------------------------
alter table public.charge_travail_reglages
  add column if not exists rpe_auto boolean not null default false,
  add column if not exists rpe_auto_depuis timestamptz;

alter table public.seances_notes_demandes
  add column if not exists auto boolean not null default false,
  add column if not exists cibles_source text;

alter table public.seances_notes_demandes
  drop constraint if exists seances_notes_demandes_cibles_source_check;
alter table public.seances_notes_demandes
  add constraint seances_notes_demandes_cibles_source_check
  check (cibles_source in ('appel', 'equipe', 'feuille'));

create unique index if not exists seances_notes_demandes_auto_un_par_seance
  on public.seances_notes_demandes (entrainement_id)
  where auto and entrainement_id is not null;

alter table public.seances_notes_absences
  add column if not exists motif text;
alter table public.seances_notes_absences
  drop constraint if exists seances_notes_absences_motif_check;
alter table public.seances_notes_absences
  add constraint seances_notes_absences_motif_check check (motif in ('A', 'B', 'M'));

alter table public.disponibilites
  add column if not exists source text not null default 'sondage';
alter table public.disponibilites
  drop constraint if exists disponibilites_source_check;
alter table public.disponibilites
  add constraint disponibilites_source_check check (source in ('sondage', 'rpe'));

-- Une demande automatique ne peut viser qu'une séance de l'éducateur qui
-- la crée (sinon un autre compte pourrait occuper la place unique d'une
-- séance et empêcher l'envoi). Règle « restrictive » : elle s'ajoute aux
-- règles existantes sans les élargir. Les demandes manuelles ne sont pas
-- concernées (auto = false).
drop policy if exists demande_auto_du_meme_educateur_ajout on public.seances_notes_demandes;
create policy demande_auto_du_meme_educateur_ajout on public.seances_notes_demandes
  as restrictive for insert to authenticated
  with check (
    not auto or entrainement_id is null
    or exists (select 1 from public.entrainements e
               where e.id = seances_notes_demandes.entrainement_id and e.educateur_id = auth.uid())
  );
drop policy if exists demande_auto_du_meme_educateur_modif on public.seances_notes_demandes;
create policy demande_auto_du_meme_educateur_modif on public.seances_notes_demandes
  as restrictive for update to authenticated
  with check (
    not auto or entrainement_id is null
    or exists (select 1 from public.entrainements e
               where e.id = seances_notes_demandes.entrainement_id and e.educateur_id = auth.uid())
  );

-- ---------------------------------------------------------------------
-- 2. Date d'activation posée par la base
-- ---------------------------------------------------------------------
create or replace function public.charge_travail_reglages_rpe_auto_depuis()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.rpe_auto_depuis := case when new.rpe_auto then now() else null end;
  elsif new.rpe_auto and not coalesce(old.rpe_auto, false) then
    new.rpe_auto_depuis := now();
  else
    -- Extinction ou rien de changé : on garde la date d'origine, quelle
    -- que soit la valeur envoyée par le téléphone.
    new.rpe_auto_depuis := old.rpe_auto_depuis;
  end if;
  return new;
end;
$$;
revoke all on function public.charge_travail_reglages_rpe_auto_depuis() from public, anon, authenticated;

drop trigger if exists charge_travail_reglages_rpe_auto_depuis on public.charge_travail_reglages;
create trigger charge_travail_reglages_rpe_auto_depuis
  before insert or update on public.charge_travail_reglages
  for each row execute function public.charge_travail_reglages_rpe_auto_depuis();

-- ---------------------------------------------------------------------
-- 3. Numéro « pour mes joueurs »
-- ---------------------------------------------------------------------
create table if not exists public.educateur_contact_joueurs (
  educateur_id uuid primary key references auth.users(id) on delete cascade,
  telephone text check (telephone ~ '^\+[1-9][0-9]{7,14}$'),
  visible_joueurs boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.educateur_contact_joueurs enable row level security;

drop policy if exists educateur_gere_son_contact on public.educateur_contact_joueurs;
create policy educateur_gere_son_contact on public.educateur_contact_joueurs
  for all to authenticated
  using (educateur_id = auth.uid())
  with check (educateur_id = auth.uid());

revoke all on public.educateur_contact_joueurs from public, anon, authenticated;
grant select, insert, update, delete on public.educateur_contact_joueurs to authenticated;

-- ---------------------------------------------------------------------
-- 4. Heure d'envoi : 2 heures réelles après le début (heure de Paris),
--    sinon le lendemain à 00:00 heure de Paris. Même calcul dans
--    src/lib/rpeAuto.js (tests/rpeAuto.test.js).
-- ---------------------------------------------------------------------
create or replace function public.rpe_heure_envoi(p_date date, p_heure text)
returns timestamptz
language plpgsql
immutable
set search_path = ''
as $$
declare
  m text[];
  h int;
  mi int;
begin
  if p_date is null then
    return null;
  end if;
  m := regexp_match(coalesce(p_heure, ''), '^\s*([0-9]{1,2})\s*[:hH]\s*([0-9]{2})?\s*$');
  if m is not null then
    h := m[1]::int;
    mi := coalesce(m[2], '0')::int;
    if h between 0 and 23 and mi between 0 and 59 then
      return ((p_date + make_time(h, mi, 0)) at time zone 'Europe/Paris') + interval '2 hours';
    end if;
  end if;
  return ((p_date + 1)::timestamp) at time zone 'Europe/Paris';
end;
$$;
revoke all on function public.rpe_heure_envoi(date, text) from public, anon;
grant execute on function public.rpe_heure_envoi(date, text) to authenticated;

-- Date en toutes lettres, comme les titres des demandes manuelles
-- (« lundi 4 janvier 2027 »), sans dépendre de la langue du serveur.
create or replace function public.rpe_date_fr(p_date date)
returns text
language sql
immutable
set search_path = ''
as $$
  select (array['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'])[extract(dow from p_date)::int + 1]
    || ' ' || extract(day from p_date)::int
    || ' ' || (array['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'])[extract(month from p_date)::int]
    || ' ' || extract(year from p_date)::int
$$;
revoke all on function public.rpe_date_fr(date) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 5. Création des demandes automatiques d'une équipe (interne)
--
-- Appelée par rpe_mes_demandes (joueur) et rpe_suivi_equipe (éducateur),
-- jamais directement. Crée les demandes dont l'heure d'envoi est passée
-- et postérieure à l'activation, avec la liste des joueurs visés figée à
-- cet instant.
-- ---------------------------------------------------------------------
create or replace function public.rpe_auto_creer(p_educateur uuid, p_club_categorie uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_depuis timestamptz;
  v_jour_paris date := (now() at time zone 'Europe/Paris')::date;
  r record;
  v_appel_fait boolean;
  v_cibles uuid[];
begin
  if p_educateur is null then
    return;
  end if;

  select rg.rpe_auto_depuis into v_depuis
  from public.charge_travail_reglages rg
  where rg.educateur_id = p_educateur
    and rg.club_categorie_id is not distinct from p_club_categorie
    and rg.rpe_auto
    and rg.rpe_auto_depuis is not null;
  if v_depuis is null then
    return;
  end if;

  -- Outil « Suivi des joueurs » : même règle que outil_ferme, appliquée à
  -- l'éducateur de l'équipe (pas à la personne qui ouvre l'app).
  if exists (select 1 from public.profiles p
             where p.id = p_educateur and p.modele_outils is true and p.plan = 'educateur'
               and not public.a_outil(p.id, 'suivi_joueurs')) then
    return;
  end if;

  -- Entraînements
  for r in
    select e.id, e.date, e.heure, e.club_categorie_id
    from public.entrainements e
    where e.educateur_id = p_educateur
      and e.club_categorie_id is not distinct from p_club_categorie
      and e.date >= (v_depuis at time zone 'Europe/Paris')::date - 1
      and e.date <= v_jour_paris
      and public.rpe_heure_envoi(e.date, e.heure) <= now()
      and public.rpe_heure_envoi(e.date, e.heure) >= v_depuis
      and not exists (select 1 from public.seances_notes_demandes d
                      where d.entrainement_id = e.id and d.educateur_id = p_educateur)
  loop
    v_appel_fait := exists (
      select 1 from public.presences_entrainement pe
      where pe.entrainement_id = r.id
        and ((pe.statut is not null and pe.statut <> 'non_saisi') or (pe.statut is null and pe.present is true)));

    -- Joueurs de l'équipe : fiche de l'équipe reliée à une affiliation
    -- acceptée du joueur chez cet éducateur.
    select coalesce(array_agg(distinct ej.joueur_id), '{}') into v_cibles
    from public.equipe_joueurs ej
    join public.affiliations a
      on a.equipe_joueur_id = ej.id and a.joueur_id = ej.joueur_id
     and a.educateur_id = p_educateur and a.statut = 'accepte'
    left join public.presences_entrainement pe
      on pe.entrainement_id = r.id and pe.joueur_id = ej.id
     and ((pe.statut is not null and pe.statut <> 'non_saisi') or (pe.statut is null and pe.present is true))
    left join public.disponibilites dp
      on dp.seance_id = r.id and dp.joueur_id = ej.joueur_id
    where ej.educateur_id = p_educateur
      and ej.club_categorie_id is not distinct from p_club_categorie
      and ej.joueur_id is not null
      and case
            -- Appel fait : les présents (l'appel prime, sinon le sondage),
            -- même règle que la demande manuelle (statutPresenceEffectif).
            when v_appel_fait then
              coalesce(pe.statut, case when pe.present then 'present' end, dp.statut) = 'present'
            -- Appel pas fait : toute l'équipe, sauf ceux qui ont répondu
            -- absent, blessé, malade ou convoqué au sondage (décision D2).
            else coalesce(dp.statut, 'present') = 'present'
          end;

    insert into public.seances_notes_demandes
      (entrainement_id, educateur_id, club_categorie_id, titre, date_seance, statut, joueurs_cibles, auto, cibles_source)
    values
      (r.id, p_educateur, r.club_categorie_id, 'Séance du ' || public.rpe_date_fr(r.date), r.date, 'ouverte',
       v_cibles, true, case when v_appel_fait then 'appel' else 'equipe' end)
    on conflict (entrainement_id) where auto and entrainement_id is not null do nothing;
  end loop;

  -- Matchs : seulement quand la feuille de match est remplie, et
  -- seulement les joueurs qui ont joué (décision D3). Match des 7 derniers
  -- jours au plus, comme l'envoi automatique au score.
  for r in
    select m.id, m.date, m.heure, m.adversaire, m.club_categorie_id
    from public.matchs_equipe m
    where m.educateur_id = p_educateur
      and m.club_categorie_id is not distinct from p_club_categorie
      and m.date >= greatest((v_depuis at time zone 'Europe/Paris')::date - 1, v_jour_paris - 7)
      and m.date <= v_jour_paris
      and public.rpe_heure_envoi(m.date, m.heure) <= now()
      and public.rpe_heure_envoi(m.date, m.heure) >= v_depuis
      and exists (select 1 from public.stats_match sm where sm.match_id = m.id)
      and not exists (select 1 from public.seances_notes_demandes d where d.match_id = m.id)
  loop
    select coalesce(array_agg(distinct ej.joueur_id), '{}') into v_cibles
    from public.equipe_joueurs ej
    join public.affiliations a
      on a.equipe_joueur_id = ej.id and a.joueur_id = ej.joueur_id
     and a.educateur_id = p_educateur and a.statut = 'accepte'
    join public.stats_match sm
      on sm.match_id = r.id and sm.joueur_id = ej.id
     and (coalesce(sm.minutes, 0) > 0 or sm.a_participe is true)
    where ej.educateur_id = p_educateur
      and ej.club_categorie_id is not distinct from p_club_categorie
      and ej.joueur_id is not null;

    insert into public.seances_notes_demandes
      (match_id, educateur_id, club_categorie_id, titre, date_seance, statut, joueurs_cibles, auto, cibles_source)
    values
      (r.id, p_educateur, r.club_categorie_id,
       case when coalesce(btrim(r.adversaire), '') = '' then 'Match du ' || public.rpe_date_fr(r.date)
            else 'Match contre ' || btrim(r.adversaire) || ', ' || public.rpe_date_fr(r.date) end,
       r.date, 'ouverte', v_cibles, true, 'feuille')
    on conflict (match_id) where match_id is not null do nothing;
  end loop;
end;
$$;
revoke all on function public.rpe_auto_creer(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 6. Demandes en attente du joueur connecté
-- ---------------------------------------------------------------------
-- Vrai si la demande doit encore bloquer ce joueur. Une seule règle,
-- partagée par rpe_mes_demandes et rpe_declarer.
create or replace function public.rpe_demande_en_attente(p_demande uuid, p_joueur uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.seances_notes_demandes d
    left join public.entrainements e on e.id = d.entrainement_id
    left join public.matchs_equipe m on m.id = d.match_id
    where d.id = p_demande
      and d.statut = 'ouverte'
      -- séance ou match toujours là
      and (e.id is not null or m.id is not null)
      and (d.joueurs_cibles is null or p_joueur = any (d.joueurs_cibles))
      and not exists (select 1 from public.seances_notes_joueurs r where r.demande_id = d.id and r.joueur_id = p_joueur)
      and not exists (select 1 from public.seances_notes_absences ab where ab.demande_id = d.id and ab.joueur_id = p_joueur)
      and (
        -- Demande manuelle : règle d'aujourd'hui (affiliation acceptée chez l'éducateur).
        (not d.auto and exists (select 1 from public.affiliations a
                                where a.joueur_id = p_joueur and a.educateur_id = d.educateur_id and a.statut = 'accepte'))
        or
        -- Demande automatique : toujours dans l'équipe, heure d'envoi
        -- (recalculée depuis la séance ou le match) passée, et ni l'appel ni
        -- la feuille de match ne disent qu'il n'était pas là.
        (d.auto
         and public.rpe_heure_envoi(coalesce(e.date, m.date), coalesce(e.heure, m.heure)) <= now()
         and exists (
           select 1
           from public.affiliations a
           join public.equipe_joueurs ej on ej.id = a.equipe_joueur_id
           where a.joueur_id = p_joueur and a.educateur_id = d.educateur_id and a.statut = 'accepte'
             and ej.club_categorie_id is not distinct from d.club_categorie_id
             and (
               (e.id is not null and not exists (
                  select 1 from public.presences_entrainement pe
                  where pe.entrainement_id = e.id and pe.joueur_id = ej.id
                    and pe.statut is not null and pe.statut not in ('non_saisi', 'present')))
               or
               (m.id is not null and exists (
                  select 1 from public.stats_match sm
                  where sm.match_id = m.id and sm.joueur_id = ej.id
                    and (coalesce(sm.minutes, 0) > 0 or sm.a_participe is true)))
             )))
      )
  );
$$;
revoke all on function public.rpe_demande_en_attente(uuid, uuid) from public, anon, authenticated;

create or replace function public.rpe_mes_demandes()
returns table (
  demande_id uuid,
  type text,
  entrainement_id uuid,
  match_id uuid,
  educateur_id uuid,
  club_categorie_id uuid,
  equipe_nom text,
  titre text,
  date_evenement date,
  heure text,
  envoi_a timestamptz,
  auto boolean,
  question_presence boolean
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_moi uuid := auth.uid();
  t record;
begin
  if v_moi is null then
    return;
  end if;

  -- Crée d'abord ce qui manque dans chacune de mes équipes.
  for t in
    select distinct a.educateur_id, ej.club_categorie_id
    from public.affiliations a
    join public.equipe_joueurs ej on ej.id = a.equipe_joueur_id
    where a.joueur_id = v_moi and a.statut = 'accepte'
  loop
    perform public.rpe_auto_creer(t.educateur_id, t.club_categorie_id);
  end loop;

  return query
  select d.id,
         case when d.match_id is not null then 'match' else 'seance' end,
         d.entrainement_id,
         d.match_id,
         d.educateur_id,
         d.club_categorie_id,
         nullif(concat_ws(' ', cc.nom, nullif(cc.equipe, '')), ''),
         d.titre,
         coalesce(e.date, m.date),
         coalesce(e.heure, m.heure),
         case when d.auto then public.rpe_heure_envoi(coalesce(e.date, m.date), coalesce(e.heure, m.heure))
              else d.created_at end,
         d.auto,
         (d.auto and d.cibles_source = 'equipe')
  from public.seances_notes_demandes d
  left join public.entrainements e on e.id = d.entrainement_id
  left join public.matchs_equipe m on m.id = d.match_id
  left join public.club_categories cc on cc.id = d.club_categorie_id
  where d.statut = 'ouverte'
    and (d.joueurs_cibles is null or v_moi = any (d.joueurs_cibles))
    and public.rpe_demande_en_attente(d.id, v_moi)
  order by 11 asc nulls first, d.id;
end;
$$;
revoke all on function public.rpe_mes_demandes() from public, anon;
grant execute on function public.rpe_mes_demandes() to authenticated;

-- ---------------------------------------------------------------------
-- 7. Déclaration P / A / B / M par le joueur
--
-- P : appelée juste après l'envoi du formulaire RPE (la réponse existe) ;
--     met le sondage du joueur à « présent ».
-- A, B, M : la demande doit encore être en attente ; enregistre l'absence
--     avec son motif et met le sondage à absent / blessé / malade.
-- L'appel de l'éducateur (presences_entrainement) n'est jamais modifié :
-- il reste prioritaire partout.
-- ---------------------------------------------------------------------
create or replace function public.rpe_declarer(p_demande uuid, p_code text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_moi uuid := auth.uid();
  v_statut text;
  d record;
begin
  if v_moi is null then
    raise exception 'Connexion requise' using errcode = '42501';
  end if;
  if p_code is null or p_code not in ('P', 'A', 'B', 'M') then
    raise exception 'Code inconnu' using errcode = '22023';
  end if;

  select sd.id, sd.entrainement_id, sd.match_id into d
  from public.seances_notes_demandes sd where sd.id = p_demande;
  if d.id is null then
    raise exception 'Demande introuvable' using errcode = '42501';
  end if;

  if p_code = 'P' then
    if not exists (select 1 from public.seances_notes_joueurs r where r.demande_id = d.id and r.joueur_id = v_moi) then
      raise exception 'Réponse introuvable' using errcode = '42501';
    end if;
    v_statut := 'present';
  else
    if not public.rpe_demande_en_attente(d.id, v_moi) then
      raise exception 'Demande déjà traitée ou non disponible' using errcode = '42501';
    end if;
    v_statut := case p_code when 'A' then 'absent' when 'B' then 'blesse' else 'malade' end;
    insert into public.seances_notes_absences (demande_id, joueur_id, motif)
    values (d.id, v_moi, p_code)
    on conflict (demande_id, joueur_id) do update set motif = excluded.motif;
  end if;

  if d.entrainement_id is not null then
    insert into public.disponibilites (joueur_id, seance_id, statut, source, updated_at)
    values (v_moi, d.entrainement_id, v_statut, 'rpe', now())
    on conflict (joueur_id, seance_id)
    do update set statut = excluded.statut, source = 'rpe', updated_at = now();
  else
    insert into public.disponibilites (joueur_id, match_id, statut, source, updated_at)
    values (v_moi, d.match_id, v_statut, 'rpe', now())
    on conflict (joueur_id, match_id)
    do update set statut = excluded.statut, source = 'rpe', updated_at = now();
  end if;
end;
$$;
revoke all on function public.rpe_declarer(uuid, text) from public, anon;
grant execute on function public.rpe_declarer(uuid, text) to authenticated;

-- ---------------------------------------------------------------------
-- 8. Numéro du coach : seulement si la case est cochée, et seulement pour
--    ses joueurs affiliés (acceptés) et leurs parents (acceptés).
-- ---------------------------------------------------------------------
create or replace function public.telephone_coach(p_educateur uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select c.telephone
  from public.educateur_contact_joueurs c
  where c.educateur_id = p_educateur
    and c.visible_joueurs
    and c.telephone is not null
    and auth.uid() is not null
    and (
      exists (select 1 from public.affiliations a
              where a.educateur_id = p_educateur and a.joueur_id = auth.uid() and a.statut = 'accepte')
      or exists (select 1 from public.parents_acces pa
                 join public.affiliations a on a.joueur_id = pa.joueur_id
                 where pa.parent_id = auth.uid() and pa.statut = 'accepte'
                   and a.educateur_id = p_educateur and a.statut = 'accepte')
    );
$$;
revoke all on function public.telephone_coach(uuid) from public, anon;
grant execute on function public.telephone_coach(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 9. Suivi de l'éducateur connecté, pour une équipe : une ligne par
--    demande et par joueur visé.
-- ---------------------------------------------------------------------
create or replace function public.rpe_suivi_equipe(p_club_categorie uuid, p_depuis date)
returns table (
  demande_id uuid,
  type text,
  auto boolean,
  statut_demande text,
  titre text,
  date_evenement date,
  heure text,
  envoi_a timestamptz,
  joueur_id uuid,
  prenom text,
  nom text,
  a_repondu boolean,
  motif text,
  appel text,
  ecarte boolean,
  discordance boolean
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_moi uuid := auth.uid();
begin
  if v_moi is null then
    return;
  end if;

  perform public.rpe_auto_creer(v_moi, p_club_categorie);

  return query
  with dem as (
    select d.*, e.date as e_date, e.heure as e_heure, m.date as m_date, m.heure as m_heure
    from public.seances_notes_demandes d
    left join public.entrainements e on e.id = d.entrainement_id
    left join public.matchs_equipe m on m.id = d.match_id
    where d.educateur_id = v_moi
      and d.club_categorie_id is not distinct from p_club_categorie
      and d.date_seance >= coalesce(p_depuis, '-infinity'::date)
      and (e.id is not null or m.id is not null)
  ),
  lignes as (
    select dem.*, j.jid
    from dem
    cross join lateral unnest(coalesce(dem.joueurs_cibles, '{}')) as j(jid)
  ),
  detail as (
    select l.*,
      ej.id as ej_id,
      r.id is not null as repondu,
      case when ab.id is null then null else coalesce(ab.motif, 'A') end as le_motif,
      case
        when l.entrainement_id is not null then (
          select coalesce(pe.statut, case when pe.present then 'present' end)
          from public.presences_entrainement pe
          where pe.entrainement_id = l.entrainement_id and pe.joueur_id = ej.id
            and ((pe.statut is not null and pe.statut <> 'non_saisi') or (pe.statut is null and pe.present is true))
          limit 1)
        else (
          select case when bool_or(coalesce(sm.minutes, 0) > 0 or sm.a_participe is true) then 'a_joue' else 'pas_joue' end
          from public.stats_match sm
          where sm.match_id = l.match_id and sm.joueur_id = ej.id)
      end as l_appel
    from lignes l
    left join lateral (
      select ej2.id from public.equipe_joueurs ej2
      where ej2.joueur_id = l.jid and ej2.educateur_id = v_moi
        and ej2.club_categorie_id is not distinct from l.club_categorie_id
      order by ej2.created_at desc nulls last
      limit 1) ej on true
    left join public.seances_notes_joueurs r on r.demande_id = l.id and r.joueur_id = l.jid
    left join public.seances_notes_absences ab on ab.demande_id = l.id and ab.joueur_id = l.jid
  )
  select x.id,
         case when x.match_id is not null then 'match' else 'seance' end,
         x.auto,
         x.statut,
         x.titre,
         coalesce(x.e_date, x.m_date),
         coalesce(x.e_heure, x.m_heure),
         case when x.auto then public.rpe_heure_envoi(coalesce(x.e_date, x.m_date), coalesce(x.e_heure, x.m_heure))
              else x.created_at end,
         x.jid,
         p.prenom,
         p.nom,
         x.repondu,
         x.le_motif,
         x.l_appel,
         -- écarté : demande automatique que l'appel ou la feuille de match
         -- ont retirée à ce joueur (il n'est plus bloqué)
         (x.auto and not x.repondu and x.le_motif is null and (
            (x.entrainement_id is not null and x.l_appel is not null and x.l_appel <> 'present')
            or (x.match_id is not null and coalesce(x.l_appel, 'pas_joue') = 'pas_joue'))),
         -- discordance : l'appel (ou la feuille) et la déclaration du joueur
         -- ne disent pas la même chose ; l'appel fait foi
         ((x.le_motif is not null and x.l_appel in ('present', 'a_joue'))
          or (x.repondu and x.l_appel in ('absent', 'blesse', 'malade', 'convoque', 'pas_joue')))
  from detail x
  left join public.profiles p on p.id = x.jid
  order by coalesce(x.e_date, x.m_date), x.id, p.nom, p.prenom;
end;
$$;
revoke all on function public.rpe_suivi_equipe(uuid, date) from public, anon;
grant execute on function public.rpe_suivi_equipe(uuid, date) to authenticated;

-- ---------------------------------------------------------------------
-- 10. Contrôle final
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from public.seances_notes_demandes where num_nonnulls(entrainement_id, match_id) <> 1) then
    raise exception 'ARRÊT : demande sans séance ni match. Rien n''a été appliqué.';
  end if;
  if public.rpe_heure_envoi('2027-01-05', '20:00') <> '2027-01-05 21:00:00+00'::timestamptz
     or public.rpe_heure_envoi('2027-01-05', null) <> '2027-01-05 23:00:00+00'::timestamptz then
    raise exception 'ARRÊT : calcul de l''heure d''envoi incorrect (fuseau). Rien n''a été appliqué.';
  end if;
  if has_function_privilege('anon', 'public.rpe_mes_demandes()', 'execute')
     or has_function_privilege('authenticated', 'public.rpe_auto_creer(uuid, uuid)', 'execute') then
    raise exception 'ARRÊT : droits d''exécution inattendus. Rien n''a été appliqué.';
  end if;
end $$;

commit;
