-- =====================================================================
-- RPE après un match + outil « Charge de travail » (bloc 0)
-- PLAN-charge-de-travail.md · 2026-12-27
--
-- Ce que fait ce fichier :
--   1. Droits de lecture resserrés sur les trois tables du ressenti de
--      séance : l'éducateur lit ses demandes et leurs réponses, le joueur
--      lit les demandes qui le visent et sa propre réponse. Les visiteurs
--      non connectés n'ont plus aucun accès.
--   2. Une demande de ressenti peut viser un match (match_id) au lieu
--      d'une séance : séance OU match, jamais les deux, jamais aucun ;
--      une seule demande par match ; le match doit appartenir à
--      l'éducateur qui envoie la demande.
--   3. Nouvelle table charge_travail_reglages (par éducateur et équipe) :
--      outil actif ou non, envoi automatique après un match, durée
--      habituelle d'une séance.
--   4. Fonction de lecture charge_travail_equipe(équipe, depuis) pour
--      l'éducateur connecté : une ligne par joueur et par demande, avec la
--      durée de l'activité. Les calculs de charge restent dans le code.
--
-- Ne touche pas : les 5 demandes, 60 réponses et 5 absences existantes,
-- la règle d'écriture des réponses (joueur_ecrit_sa_reponse), la
-- déclaration d'absence, la fonction ressenti_collectif_equipe (club).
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
begin
  if to_regclass('public.seances_notes_demandes') is null
     or to_regclass('public.seances_notes_joueurs') is null
     or to_regclass('public.seances_notes_absences') is null
     or to_regclass('public.matchs_equipe') is null
     or to_regclass('public.stats_match') is null
     or to_regclass('public.equipe_joueurs') is null
     or to_regclass('public.entrainements') is null
     or to_regclass('public.club_categories') is null then
    raise exception 'ARRÊT : une table attendue est absente. Rien n''a été modifié.';
  end if;

  if (select count(*) from information_schema.columns
       where table_schema = 'public' and table_name = 'seances_notes_demandes'
         and column_name in ('id','entrainement_id','educateur_id','club_categorie_id','titre','date_seance','statut','joueurs_cibles')) <> 8 then
    raise exception 'ARRÊT : colonnes inattendues sur seances_notes_demandes. Rien n''a été modifié.';
  end if;

  if (select count(*) from information_schema.columns
       where table_schema = 'public' and table_name = 'seances_notes_joueurs'
         and column_name in ('demande_id','joueur_id','rpe','charge_travail','mots_cles')) <> 5 then
    raise exception 'ARRÊT : colonnes inattendues sur seances_notes_joueurs. Rien n''a été modifié.';
  end if;

  if (select count(*) from information_schema.columns
       where table_schema = 'public' and table_name = 'entrainements'
         and column_name in ('heure_debut','heure_fin','plan_detaille','date')) <> 4
     or (select count(*) from information_schema.columns
       where table_schema = 'public' and table_name = 'stats_match'
         and column_name in ('match_id','joueur_id','minutes','a_participe')) <> 4 then
    raise exception 'ARRÊT : colonnes inattendues sur entrainements ou stats_match. Rien n''a été modifié.';
  end if;

  if exists (select 1 from public.seances_notes_demandes where entrainement_id is null)
     and not exists (select 1 from information_schema.columns
       where table_schema = 'public' and table_name = 'seances_notes_demandes' and column_name = 'match_id') then
    raise exception 'ARRÊT : des demandes sans séance existent déjà. Rien n''a été modifié.';
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 1. Droits de lecture resserrés
-- ---------------------------------------------------------------------
drop policy if exists snd_read  on public.seances_notes_demandes;
drop policy if exists snj_read  on public.seances_notes_joueurs;
drop policy if exists snj_write on public.seances_notes_joueurs;

drop policy if exists joueur_lit_sa_reponse on public.seances_notes_joueurs;
create policy joueur_lit_sa_reponse on public.seances_notes_joueurs
  for select to authenticated
  using (joueur_id = auth.uid());

drop policy if exists educateur_lit_reponses on public.seances_notes_joueurs;
create policy educateur_lit_reponses on public.seances_notes_joueurs
  for select to authenticated
  using (exists (
    select 1 from public.seances_notes_demandes d
    where d.id = seances_notes_joueurs.demande_id
      and d.educateur_id = auth.uid()
  ));

-- Visiteurs non connectés : plus aucun droit. Comptes connectés : lire,
-- ajouter, modifier, supprimer, toujours filtrés par les règles.
revoke all on public.seances_notes_demandes from anon;
revoke all on public.seances_notes_joueurs  from anon;
revoke all on public.seances_notes_absences from anon;
revoke truncate, references, trigger on public.seances_notes_demandes from authenticated;
revoke truncate, references, trigger on public.seances_notes_joueurs  from authenticated;
revoke truncate, references, trigger on public.seances_notes_absences from authenticated;
grant select, insert, update, delete on public.seances_notes_demandes to authenticated;
grant select, insert, update, delete on public.seances_notes_joueurs  to authenticated;
grant select, insert, update, delete on public.seances_notes_absences to authenticated;

-- ---------------------------------------------------------------------
-- 2. Demande liée à un match
-- ---------------------------------------------------------------------
alter table public.seances_notes_demandes
  add column if not exists match_id uuid references public.matchs_equipe(id) on delete cascade;

alter table public.seances_notes_demandes
  alter column entrainement_id drop not null;

alter table public.seances_notes_demandes
  drop constraint if exists seances_notes_demandes_seance_ou_match,
  add constraint seances_notes_demandes_seance_ou_match
    check (num_nonnulls(entrainement_id, match_id) = 1);

create unique index if not exists seances_notes_demandes_un_par_match
  on public.seances_notes_demandes (match_id)
  where match_id is not null;

-- Le match visé doit appartenir à l'éducateur qui envoie la demande.
-- Règles « restrictives » : elles s'ajoutent à snd_write sans l'élargir.
-- Une demande de séance (match_id vide) passe sans changement.
drop policy if exists demande_match_du_meme_educateur_ajout on public.seances_notes_demandes;
create policy demande_match_du_meme_educateur_ajout on public.seances_notes_demandes
  as restrictive for insert to authenticated
  with check (
    match_id is null
    or exists (select 1 from public.matchs_equipe m
               where m.id = seances_notes_demandes.match_id
                 and m.educateur_id = auth.uid())
  );

drop policy if exists demande_match_du_meme_educateur_modif on public.seances_notes_demandes;
create policy demande_match_du_meme_educateur_modif on public.seances_notes_demandes
  as restrictive for update to authenticated
  with check (
    match_id is null
    or exists (select 1 from public.matchs_equipe m
               where m.id = seances_notes_demandes.match_id
                 and m.educateur_id = auth.uid())
  );

-- ---------------------------------------------------------------------
-- 3. Réglages par équipe
-- ---------------------------------------------------------------------
create table if not exists public.charge_travail_reglages (
  id                   uuid primary key default gen_random_uuid(),
  educateur_id         uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  club_categorie_id    uuid references public.club_categories(id) on delete cascade,
  -- vide = décision par la catégorie (actif à partir des U13, calcul dans le code)
  actif                boolean,
  envoi_auto_match     boolean not null default true,
  -- vide = 90 minutes
  duree_seance_defaut  smallint check (duree_seance_defaut between 30 and 180),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint charge_travail_reglages_un_par_equipe
    unique nulls not distinct (educateur_id, club_categorie_id)
);

alter table public.charge_travail_reglages enable row level security;

drop policy if exists educateur_gere_ses_reglages on public.charge_travail_reglages;
create policy educateur_gere_ses_reglages on public.charge_travail_reglages
  for all to authenticated
  using (educateur_id = auth.uid())
  with check (educateur_id = auth.uid());

revoke all on public.charge_travail_reglages from anon, public;
revoke truncate, references, trigger on public.charge_travail_reglages from authenticated;
grant select, insert, update, delete on public.charge_travail_reglages to authenticated;

-- ---------------------------------------------------------------------
-- 4. Lecture pour l'éducateur connecté
--
-- Une ligne par joueur et par demande de l'équipe, depuis la date donnée.
-- Joueurs : ceux visés par la demande, plus ceux qui ont répondu ou se
-- sont déclarés absents (les anciennes demandes n'ont pas de liste).
-- Durée d'une séance : heure de fin moins heure de début, sinon somme des
-- exercices du plan, sinon réglage de l'équipe, sinon 90 min.
-- Durée d'un match : minutes du joueur, sinon le plus grand temps de jeu
-- du match, sinon 90 min. Tout sauf la première source est « estimée ».
-- rpe_converti : ancienne réponse 1 à 5 multipliée par 2.
-- Ne renvoie rien si l'appelant n'est pas l'éducateur des demandes.
-- ---------------------------------------------------------------------
drop function if exists public.charge_travail_equipe(uuid, date);
create function public.charge_travail_equipe(p_club_categorie_id uuid, p_depuis date)
returns table (
  demande_id      uuid,
  date_activite   date,
  type_activite   text,
  titre           text,
  entrainement_id uuid,
  match_id        uuid,
  joueur_id       uuid,
  prenom          text,
  nom             text,
  duree_minutes   integer,
  duree_estimee   boolean,
  rpe             smallint,
  rpe_converti    boolean,
  mots_cles       text,
  statut          text
)
language sql
stable
security definer
set search_path = ''
as $$
  with dem as (
    select d.*
    from public.seances_notes_demandes d
    where d.educateur_id = auth.uid()
      and auth.uid() is not null
      and d.club_categorie_id = p_club_categorie_id
      and d.date_seance >= p_depuis
  ),
  reglage as (
    select r.duree_seance_defaut
    from public.charge_travail_reglages r
    where r.educateur_id = auth.uid()
      and r.club_categorie_id = p_club_categorie_id
  ),
  duree_seance as (
    select d.id as demande_id,
      case
        when e.heure_debut is not null and e.heure_fin is not null and e.heure_fin > e.heure_debut
          then (extract(epoch from (e.heure_fin - e.heure_debut)) / 60)::integer
      end as reelle,
      (select nullif(sum(case
                when jsonb_typeof(ex->'duree') = 'number' then (ex->>'duree')::numeric
                when jsonb_typeof(ex->'duree') = 'string' and (ex->>'duree') ~ '^\s*\d+(\.\d+)?\s*$' then trim(ex->>'duree')::numeric
              end), 0)::integer
         from jsonb_array_elements(
           case when jsonb_typeof(e.plan_detaille->'exercices') = 'array'
                then e.plan_detaille->'exercices' else '[]'::jsonb end) ex
      ) as plan
    from dem d
    left join public.entrainements e
      on e.id = d.entrainement_id and e.educateur_id = d.educateur_id
    where d.entrainement_id is not null
  ),
  joueurs as (
    select d.id as demande_id, c.joueur_id
    from dem d, unnest(coalesce(d.joueurs_cibles, '{}'::uuid[])) as c(joueur_id)
    union
    select r.demande_id, r.joueur_id
    from public.seances_notes_joueurs r join dem d on d.id = r.demande_id
    union
    select a.demande_id, a.joueur_id
    from public.seances_notes_absences a join dem d on d.id = a.demande_id
  ),
  minutes_match as (
    select d.id as demande_id, ej.joueur_id, max(nullif(s.minutes, 0)) as minutes
    from dem d
    join public.stats_match s on s.match_id = d.match_id
    join public.equipe_joueurs ej on ej.id = s.joueur_id
    where d.match_id is not null and ej.joueur_id is not null
    group by d.id, ej.joueur_id
  ),
  max_match as (
    select d.id as demande_id, max(nullif(s.minutes, 0)) as minutes
    from dem d
    join public.stats_match s on s.match_id = d.match_id
    where d.match_id is not null
    group by d.id
  )
  select
    d.id,
    d.date_seance,
    case when d.match_id is not null then 'match' else 'seance' end,
    d.titre,
    d.entrainement_id,
    d.match_id,
    j.joueur_id,
    p.prenom,
    p.nom,
    case when d.match_id is not null
      then coalesce(mm.minutes, mx.minutes, 90)
      else coalesce(ds.reelle, ds.plan, (select duree_seance_defaut from reglage), 90)
    end,
    case when d.match_id is not null
      then mm.minutes is null
      else ds.reelle is null
    end,
    coalesce(r.rpe, (r.charge_travail * 2)::smallint),
    (r.rpe is null and r.charge_travail is not null),
    r.mots_cles,
    case
      when r.id is not null then 'repondu'
      when a.id is not null then 'absent'
      else 'sans_reponse'
    end
  from dem d
  join joueurs j on j.demande_id = d.id
  left join public.profiles p on p.id = j.joueur_id
  left join duree_seance ds on ds.demande_id = d.id
  left join minutes_match mm on mm.demande_id = d.id and mm.joueur_id = j.joueur_id
  left join max_match mx on mx.demande_id = d.id
  left join public.seances_notes_joueurs r on r.demande_id = d.id and r.joueur_id = j.joueur_id
  left join public.seances_notes_absences a on a.demande_id = d.id and a.joueur_id = j.joueur_id
  order by d.date_seance, d.id, p.nom, p.prenom;
$$;

revoke all on function public.charge_travail_equipe(uuid, date) from public, anon;
grant execute on function public.charge_travail_equipe(uuid, date) to authenticated;

-- ---------------------------------------------------------------------
-- 5. Contrôle final : les données existantes n'ont pas bougé
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_policies
             where schemaname = 'public'
               and tablename in ('seances_notes_demandes','seances_notes_joueurs','seances_notes_absences','charge_travail_reglages')
               and cmd in ('SELECT','ALL') and qual = 'true') then
    raise exception 'ARRÊT : une règle de lecture ouverte à tous subsiste. Rien n''a été appliqué.';
  end if;
  if exists (select 1 from public.seances_notes_demandes where num_nonnulls(entrainement_id, match_id) <> 1) then
    raise exception 'ARRÊT : demande sans séance ni match. Rien n''a été appliqué.';
  end if;
end $$;

commit;
