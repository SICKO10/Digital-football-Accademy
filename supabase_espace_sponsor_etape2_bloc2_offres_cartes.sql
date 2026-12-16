-- Espace sponsor, étape 2 — BLOC 2 : offres QR, publication, consentement, carte.
--
-- PRÉREQUIS : bloc 1 appliqué (supabase_espace_sponsor_etape2_bloc1_schema.sql)
-- et sauvegarde Supabase faite juste avant (sauvegarder.sh).
-- Source : PLAN-espace-sponsor-etape2.md, sections 1, 2 (E1 à E8, E15) et 6.
--
-- Effets :
--   A. Deux corrections du bloc 1 (les deux tables sont vides) :
--      - cartes_avantage.club_id et sponsor_passages.club_id pointaient vers la
--        table « clubs », une ancienne table qui ne contient aucun vrai club.
--        Les clubs de l'appli sont des profils (comme sponsors.club_id) : les
--        deux liens sont refaits vers profiles(id).
--      - sponsor_reglages gagne « testeurs » (liste vide) : les comptes listés
--        voient la fonction comme allumée, pour tester en production pendant
--        que l'interrupteur reste éteint pour tout le monde. Modifiable
--        seulement par Kevin en SQL.
--   B. 6 fonctions internes (aucun droit d'exécution pour l'appli) :
--        avantages_aujourdhui()           date du jour à Paris
--        avantages_ouverts_pour(user)     interrupteur allumé, ou user testeur
--        avantages_tranche_age(user)      inconnu / moins_15 / 15_17 / majeur (E4)
--        avantages_clubs_de(user)         clubs du joueur (affiliation acceptée)
--        offre_qr_en_vigueur(offre)       l'offre est visible et utilisable aujourd'hui
--        offre_qr_verifier_regles(offre)  refuse avec un code si une règle est violée
--   C. 12 fonctions pour l'appli (authenticated) :
--      Tous
--        avantages_actifs()                       la fonction est-elle ouverte pour moi ?
--      Sponsor (gérant seulement, E2)
--        accepter_cgu_sponsor()                   E15
--        offre_qr_de_fiche(fiche)                 l'offre de la fiche + ce que le formulaire doit savoir
--        sauver_offre_qr(fiche, …)                crée ou modifie (repasse en brouillon, E1)
--        soumettre_offre_qr(offre)                brouillon → soumise (le club relit)
--      Club (droits de l'écran Sponsors)
--        offres_qr_club(club)                     toutes les offres du club, un seul appel
--        publier_offre_qr(offre)                  soumise → publiée (droit d'édition + outil Finances)
--      Sponsor gérant ou club (droit d'édition)
--        retirer_offre_qr(offre)                  → retirée (toujours possible, sans verrou d'outil)
--      Joueur
--        activer_avantages()                      consentement (E5), 15 ans et plus
--        desactiver_avantages()                   retire le consentement, efface cartes et QR
--        mes_avantages()                          état + offres en vigueur de ses clubs
--        jeton_carte(club)                        nouveau QR 5 minutes + code court (E8)
--
-- Règle de l'interrupteur : tant qu'il est éteint (et hors testeurs), aucune
-- carte, aucun QR, aucune activation. Les offres (travail entre le sponsor et
-- le club, sans donnée d'adhérent) peuvent être préparées et publiées : elles
-- ne sont vues par aucun joueur tant que la fonction est fermée.
--
-- Erreurs : message = CODE stable lu par l'écran, explication en français
-- dans « detail ». Codes : NON_CONNECTE, ACCES_REFUSE, RESERVE_GERANT,
-- OUTIL_FERME, CGU_A_ACCEPTER, SECTEUR_JEUX_ARGENT, SECTEUR_REFUSE,
-- DECLARATION_ALCOOL_REQUISE, MAJEURS_OBLIGATOIRE, CONTRAT_TERMINE,
-- FICHE_NON_RATTACHEE, COMPTE_INACTIF, TYPE_REMISE_INVALIDE, VALEUR_INVALIDE,
-- CONDITIONS_TROP_LONGUES, DATES_INVALIDES, OFFRE_INCONNUE, OFFRE_RETIREE,
-- OFFRE_NON_SOUMISE, OFFRE_EXPIREE, FONCTION_FERMEE, DATE_NAISSANCE_INCONNUE,
-- AGE_INSUFFISANT, PAS_DE_CLUB, AVANTAGES_NON_ACTIVES, ERREUR_TECHNIQUE.
--
-- Aucune fonction ne renvoie : adherent_id, user_id, code_carte, date de
-- naissance, nom ou prénom d'un joueur, notes, acces_token, contacts, SIRET,
-- testeurs (contrôle en fin de script).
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
declare
  v_t text;
  v_f text;
begin
  -- Bloc 1 appliqué (7 tables marquées).
  foreach v_t in array array['sponsor_reglages','sponsor_offres_qr','avantages_consentements',
                             'cartes_avantage','jetons_carte','sponsor_passages','sponsor_invitations_vendeurs'] loop
    if to_regclass('public.' || v_t) is null
       or coalesce(obj_description(to_regclass('public.' || v_t), 'pg_class'), '') <> 'digital-football:espace-sponsor-etape2' then
      raise exception 'ARRÊT : la table % du bloc 1 est absente. Lancer d''abord le bloc 1. Rien n''a été modifié.', v_t;
    end if;
  end loop;
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'comptes_sponsors' and column_name = 'cgu_acceptees_le') then
    raise exception 'ARRÊT : comptes_sponsors.cgu_acceptees_le absente (bloc 1). Rien n''a été modifié.';
  end if;

  -- Bloc 2 pas encore lancé.
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'sponsor_reglages' and column_name = 'testeurs') then
    raise exception 'ARRÊT : sponsor_reglages.testeurs existe déjà (script déjà lancé ?). Rien n''a été modifié.';
  end if;
  for v_f in
    select p.oid::regprocedure::text
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('avantages_aujourdhui','avantages_ouverts_pour','avantages_tranche_age','avantages_clubs_de',
                        'offre_qr_en_vigueur','offre_qr_verifier_regles','avantages_actifs','accepter_cgu_sponsor',
                        'offre_qr_de_fiche','sauver_offre_qr','soumettre_offre_qr','offres_qr_club',
                        'publier_offre_qr','retirer_offre_qr','activer_avantages','desactiver_avantages',
                        'mes_avantages','jeton_carte')
  loop
    raise exception 'ARRÊT : la fonction % existe déjà (script déjà lancé ?). Rien n''a été modifié.', v_f;
  end loop;

  -- Interrupteur : une ligne, éteint.
  if (select count(*) from public.sponsor_reglages) <> 1
     or (select avantages_actifs from public.sponsor_reglages) is distinct from false then
    raise exception 'ARRÊT : l''interrupteur n''est pas une ligne unique à false. Rien n''a été modifié.';
  end if;

  -- Correction A : les deux tables sont vides et pointent encore vers « clubs ».
  if exists (select 1 from public.cartes_avantage) or exists (select 1 from public.sponsor_passages) then
    raise exception 'ARRÊT : cartes_avantage ou sponsor_passages contient déjà des lignes. Rien n''a été modifié.';
  end if;
  if (select confrelid from pg_constraint where conname = 'cartes_avantage_club_id_fkey'
        and conrelid = 'public.cartes_avantage'::regclass) is distinct from 'public.clubs'::regclass
     or (select confrelid from pg_constraint where conname = 'sponsor_passages_club_id_fkey'
           and conrelid = 'public.sponsor_passages'::regclass) is distinct from 'public.clubs'::regclass then
    raise exception 'ARRÊT : les liens club_id de cartes_avantage / sponsor_passages ont changé depuis le bloc 1. Rien n''a été modifié.';
  end if;
  if (select confrelid from pg_constraint where conrelid = 'public.sponsors'::regclass and contype = 'f'
        and conkey = array[(select attnum from pg_attribute where attrelid = 'public.sponsors'::regclass and attname = 'club_id')])
     is distinct from 'public.profiles'::regclass then
    raise exception 'ARRÊT : sponsors.club_id ne pointe pas vers profiles. Rien n''a été modifié.';
  end if;

  -- Fonctions réutilisées.
  foreach v_f in array array['public.sponsor_compte_actif_id()','public.sponsor_secteur_regle(text)',
                             'public.sponsors_peut_acceder(uuid,boolean)','public.outil_ferme(text[],text[])',
                             'extensions.gen_random_bytes(integer)'] loop
    if to_regprocedure(v_f) is null then
      raise exception 'ARRÊT : la fonction % est absente. Rien n''a été modifié.', v_f;
    end if;
  end loop;

  -- Colonnes lues.
  if (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'sponsors'
        and column_name in ('id','club_id','entreprise','logo_url','date_fin','compte_sponsor_id')) <> 6
     or (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'comptes_sponsors'
           and column_name in ('id','statut','secteur','cgu_acceptees_le')) <> 4
     or (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'sponsor_membres_compte'
           and column_name in ('compte_id','user_id','role')) <> 3
     or (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'profiles'
           and column_name in ('id','club','avatar_url')) <> 3
     or (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'affiliations'
           and column_name in ('joueur_id','educateur_id','statut')) <> 3
     or (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'club_educateurs'
           and column_name in ('club_id','educateur_id','statut')) <> 3
     or (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'equipe_joueurs'
           and column_name in ('id','joueur_id','date_naissance','created_at')) <> 4 then
    raise exception 'ARRÊT : une colonne attendue (sponsors, comptes_sponsors, profiles, affiliations, club_educateurs, equipe_joueurs) est absente. Rien n''a été modifié.';
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────
-- A. Corrections du bloc 1.
-- ─────────────────────────────────────────────────────────────────────────
alter table public.cartes_avantage drop constraint cartes_avantage_club_id_fkey;
alter table public.cartes_avantage
  add constraint cartes_avantage_club_id_fkey foreign key (club_id) references public.profiles(id) on delete cascade;

alter table public.sponsor_passages drop constraint sponsor_passages_club_id_fkey;
alter table public.sponsor_passages
  add constraint sponsor_passages_club_id_fkey foreign key (club_id) references public.profiles(id) on delete cascade;

alter table public.sponsor_reglages
  add column testeurs uuid[] not null default '{}'
  constraint sponsor_reglages_testeurs_check check (cardinality(testeurs) <= 20 and array_position(testeurs, null) is null);
comment on column public.sponsor_reglages.testeurs is 'digital-football:espace-sponsor-etape2';

-- ─────────────────────────────────────────────────────────────────────────
-- B. Fonctions internes (aucun droit d'exécution pour l'appli).
-- ─────────────────────────────────────────────────────────────────────────

-- Date du jour à Paris (les dates d'offre sont des dates françaises).
create function public.avantages_aujourdhui()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Europe/Paris')::date
$$;

-- Interrupteur allumé, ou utilisateur dans la liste des testeurs.
create function public.avantages_ouverts_pour(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user is not null
     and coalesce((select r.avantages_actifs or p_user = any (r.testeurs)
                   from public.sponsor_reglages r where r.id), false)
$$;

-- E4 : date de naissance la plus récente saisie dans un effectif
-- (equipe_joueurs). Absente, future ou de plus de 100 ans : inconnu.
create function public.avantages_tranche_age(p_user uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  with dn as (
    select ej.date_naissance as d
    from public.equipe_joueurs ej
    where p_user is not null
      and ej.joueur_id = p_user
      and ej.date_naissance is not null
      and ej.date_naissance <= public.avantages_aujourdhui()
      and ej.date_naissance > (public.avantages_aujourdhui() - interval '100 years')::date
    order by ej.created_at desc nulls last, ej.id desc
    limit 1
  )
  select case
    when not exists (select 1 from dn) then 'inconnu'
    when (select d from dn) > (public.avantages_aujourdhui() - interval '15 years')::date then 'moins_15'
    when (select d from dn) > (public.avantages_aujourdhui() - interval '18 years')::date then '15_17'
    else 'majeur'
  end
$$;

-- Clubs du joueur : affiliation acceptée chez un éducateur accepté dans le
-- club (même règle que secu_joueur_affilie).
create function public.avantages_clubs_de(p_user uuid)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select distinct ce.club_id
  from public.affiliations a
  join public.club_educateurs ce on ce.educateur_id = a.educateur_id
  where p_user is not null
    and a.joueur_id = p_user
    and a.statut = 'accepte'
    and ce.statut = 'accepte'
    and ce.club_id is not null
$$;

-- Offre visible et utilisable aujourd'hui : publiée, dans ses dates, contrat
-- non terminé, fiche rattachée à un compte actif qui a accepté les CGU,
-- secteur autorisé (E6), règle alcool respectée (E7).
create function public.offre_qr_en_vigueur(p_offre_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.sponsor_offres_qr o
    join public.sponsors s on s.id = o.sponsor_id
    join public.comptes_sponsors c on c.id = s.compte_sponsor_id
    where p_offre_id is not null
      and o.id = p_offre_id
      and o.statut = 'publiee'
      and o.date_debut <= public.avantages_aujourdhui()
      and (o.date_fin is null or o.date_fin >= public.avantages_aujourdhui())
      and (s.date_fin is null or s.date_fin >= public.avantages_aujourdhui())
      and c.statut = 'actif'
      and c.cgu_acceptees_le is not null
      and public.sponsor_secteur_regle(c.secteur) in ('ok','validation')
      and c.secteur <> 'jeux_argent'
      and (c.secteur <> 'alcool' or (o.declaration_non_alcool and o.reservee_majeurs))
  )
$$;

-- Règles d'une offre, vérifiées à la sauvegarde, à la soumission et à la
-- publication. Lève la première erreur trouvée.
create function public.offre_qr_verifier_regles(p_offre_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_o      public.sponsor_offres_qr%rowtype;
  v_fin    date;
  v_compte uuid;
  v_statut text;
  v_secteur text;
  v_cgu    timestamptz;
  v_auj    date := public.avantages_aujourdhui();
begin
  select * into v_o from public.sponsor_offres_qr o where o.id = p_offre_id;
  if not found then
    raise exception using message = 'OFFRE_INCONNUE', detail = 'Cette offre n''existe pas.';
  end if;
  select s.date_fin, s.compte_sponsor_id into v_fin, v_compte
  from public.sponsors s where s.id = v_o.sponsor_id;
  if v_compte is null then
    raise exception using message = 'FICHE_NON_RATTACHEE',
      detail = 'Ce contrat n''est plus rattaché à un compte sponsor.';
  end if;
  select c.statut, c.secteur, c.cgu_acceptees_le into v_statut, v_secteur, v_cgu
  from public.comptes_sponsors c where c.id = v_compte;
  if v_statut is distinct from 'actif' then
    raise exception using message = 'COMPTE_INACTIF', detail = 'Le compte du sponsor n''est pas actif.';
  end if;
  if v_cgu is null then
    raise exception using message = 'CGU_A_ACCEPTER',
      detail = 'Les conditions d''utilisation sponsor doivent être acceptées avant de proposer une offre.';
  end if;
  if v_secteur = 'jeux_argent' then
    raise exception using message = 'SECTEUR_JEUX_ARGENT',
      detail = 'Les offres en caisse ne sont pas possibles pour les jeux d''argent : le public des clubs compte de nombreux mineurs.';
  end if;
  if public.sponsor_secteur_regle(v_secteur) not in ('ok','validation') then
    raise exception using message = 'SECTEUR_REFUSE', detail = 'Ce secteur ne permet pas de proposer une offre.';
  end if;
  if v_secteur = 'alcool' and not v_o.declaration_non_alcool then
    raise exception using message = 'DECLARATION_ALCOOL_REQUISE',
      detail = 'Cochez la case « cette offre ne porte pas sur de l''alcool » : la remise ne peut pas concerner une boisson alcoolisée.';
  end if;
  if v_secteur = 'alcool' and not v_o.reservee_majeurs then
    raise exception using message = 'MAJEURS_OBLIGATOIRE',
      detail = 'Pour ce secteur, l''offre est obligatoirement réservée aux majeurs.';
  end if;
  if v_fin is not null and v_fin < v_auj then
    raise exception using message = 'CONTRAT_TERMINE', detail = 'Le contrat avec ce club est terminé.';
  end if;
  if v_o.date_fin is not null and v_o.date_fin < v_auj then
    raise exception using message = 'OFFRE_EXPIREE', detail = 'La date de fin de l''offre est déjà passée.';
  end if;
  if v_fin is not null and v_o.date_debut > v_fin then
    raise exception using message = 'DATES_INVALIDES', detail = 'L''offre commence après la fin du contrat.';
  end if;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- C1. La fonction est-elle ouverte pour moi ? (interrupteur ou testeur)
-- ─────────────────────────────────────────────────────────────────────────
create function public.avantages_actifs()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.avantages_ouverts_pour(auth.uid())
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- C2. Sponsor : accepter les CGU sponsor (E15). Gérant d'un compte actif.
--     La première date est gardée.
-- ─────────────────────────────────────────────────────────────────────────
create function public.accepter_cgu_sponsor()
returns timestamptz
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_compte uuid;
  v_date   timestamptz;
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;
  v_compte := public.sponsor_compte_actif_id();
  if v_compte is null then
    raise exception using message = 'ACCES_REFUSE', detail = 'Votre compte sponsor n''est pas actif.';
  end if;
  if not exists (select 1 from public.sponsor_membres_compte m
                 where m.user_id = v_uid and m.compte_id = v_compte and m.role = 'gerant') then
    raise exception using message = 'RESERVE_GERANT', detail = 'Seul le gérant du compte peut faire cela.';
  end if;

  update public.comptes_sponsors c
     set cgu_acceptees_le = coalesce(c.cgu_acceptees_le, now())
   where c.id = v_compte
  returning c.cgu_acceptees_le into v_date;
  return v_date;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- C3. Sponsor : l'offre d'une fiche et tout ce que le formulaire doit savoir.
--     Une ligne si la fiche est rattachée au compte actif de l'appelant et
--     qu'il en est le gérant ; sinon aucune ligne (sans dire pourquoi).
--     Offre : celle en cours (non retirée), sinon la dernière retirée ;
--     champs de l'offre vides s'il n'y en a jamais eu.
-- ─────────────────────────────────────────────────────────────────────────
create function public.offre_qr_de_fiche(p_sponsor_id uuid)
returns table (
  sponsor_id               uuid,
  offre_id                 uuid,
  type_remise              text,
  valeur                   numeric,
  conditions               text,
  date_debut               date,
  date_fin                 date,
  statut                   text,
  reservee_majeurs         boolean,
  declaration_non_alcool   boolean,
  soumise_le               timestamptz,
  publiee_le               timestamptz,
  retiree_le               timestamptz,
  en_vigueur               boolean,
  cgu_acceptees_le         timestamptz,
  secteur                  text,
  offre_possible           boolean,
  majeurs_obligatoire      boolean,
  declaration_alcool_requise boolean,
  contrat_termine          boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with
  moi as (
    select public.sponsor_compte_actif_id() as compte_id
  ),
  f as (
    select s.id, s.date_fin, c.secteur, c.cgu_acceptees_le
    from public.sponsors s
    cross join moi
    join public.comptes_sponsors c on c.id = moi.compte_id
    where p_sponsor_id is not null
      and moi.compte_id is not null
      and s.id = p_sponsor_id
      and s.compte_sponsor_id = moi.compte_id
      and exists (select 1 from public.sponsor_membres_compte m
                  where m.user_id = auth.uid() and m.compte_id = moi.compte_id and m.role = 'gerant')
  ),
  o as (
    select o.*
    from public.sponsor_offres_qr o
    join f on f.id = o.sponsor_id
    order by (o.statut <> 'retiree') desc, o.created_at desc, o.id
    limit 1
  )
  select
    f.id,
    o.id,
    o.type_remise,
    o.valeur,
    o.conditions,
    o.date_debut,
    o.date_fin,
    o.statut,
    o.reservee_majeurs,
    o.declaration_non_alcool,
    o.soumise_le,
    o.publiee_le,
    o.retiree_le,
    coalesce(public.offre_qr_en_vigueur(o.id), false),
    f.cgu_acceptees_le,
    f.secteur,
    (f.secteur <> 'jeux_argent' and public.sponsor_secteur_regle(f.secteur) in ('ok','validation')),
    (f.secteur = 'alcool'),
    (f.secteur = 'alcool'),
    (f.date_fin is not null and f.date_fin < public.avantages_aujourdhui())
  from f
  left join o on true
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- C4. Sponsor : créer ou modifier l'offre d'une fiche (gérant).
--     E1 : une seule offre non retirée par fiche ; toute modification la
--     repasse en brouillon (le club relira). Mêmes valeurs qu'avant : rien
--     ne change (une offre publiée le reste).
--     Secteur alcool : réservée aux majeurs d'office, déclaration exigée (E7).
-- ─────────────────────────────────────────────────────────────────────────
create function public.sauver_offre_qr(
  p_sponsor_id             uuid,
  p_type_remise            text,
  p_valeur                 numeric,
  p_conditions             text,
  p_date_debut             date,
  p_date_fin               date,
  p_reservee_majeurs       boolean,
  p_declaration_non_alcool boolean
)
returns table (offre_id uuid, statut text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_compte  uuid;
  v_secteur text;
  v_auj     date := public.avantages_aujourdhui();
  v_type    text := lower(btrim(coalesce(p_type_remise, '')));
  v_valeur  numeric(10,2);
  v_cond    text := nullif(btrim(coalesce(p_conditions, '')), '');
  v_debut   date := coalesce(p_date_debut, public.avantages_aujourdhui());
  v_fin     date := p_date_fin;
  v_majeurs boolean;
  v_decl    boolean;
  v_o       public.sponsor_offres_qr%rowtype;
  v_id      uuid;
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;
  v_compte := public.sponsor_compte_actif_id();
  perform 1 from public.sponsors s
   where v_compte is not null and s.id = p_sponsor_id and s.compte_sponsor_id = v_compte
   for update;
  if not found then
    raise exception using message = 'ACCES_REFUSE', detail = 'Ce contrat n''est pas rattaché à votre compte sponsor actif.';
  end if;
  if not exists (select 1 from public.sponsor_membres_compte m
                 where m.user_id = v_uid and m.compte_id = v_compte and m.role = 'gerant') then
    raise exception using message = 'RESERVE_GERANT', detail = 'Seul le gérant du compte peut gérer les offres.';
  end if;
  select c.secteur into v_secteur from public.comptes_sponsors c where c.id = v_compte;

  -- Saisie.
  if v_type not in ('aucune','pourcentage','montant') then
    raise exception using message = 'TYPE_REMISE_INVALIDE', detail = 'Choisissez : sans remise, pourcentage ou montant.';
  end if;
  if v_type = 'aucune' then
    v_valeur := null;
  elsif p_valeur is null or p_valeur <= 0
        or (v_type = 'pourcentage' and p_valeur > 100)
        or (v_type = 'montant' and p_valeur > 10000) then
    raise exception using message = 'VALEUR_INVALIDE',
      detail = 'La remise doit être supérieure à 0 (au plus 100 % ou 10 000 €).';
  else
    v_valeur := round(p_valeur, 2);
    if v_valeur <= 0 then
      raise exception using message = 'VALEUR_INVALIDE', detail = 'La remise doit être supérieure à 0.';
    end if;
  end if;
  if v_cond is not null and char_length(v_cond) > 500 then
    raise exception using message = 'CONDITIONS_TROP_LONGUES', detail = 'Les conditions font au plus 500 caractères.';
  end if;
  if v_fin is not null and v_fin < v_debut then
    raise exception using message = 'DATES_INVALIDES', detail = 'La date de fin est avant la date de début.';
  end if;
  if v_fin is not null and v_fin < v_auj then
    raise exception using message = 'DATES_INVALIDES', detail = 'La date de fin est déjà passée.';
  end if;
  if v_debut > v_auj + 365 then
    raise exception using message = 'DATES_INVALIDES', detail = 'L''offre doit commencer dans moins d''un an.';
  end if;
  v_majeurs := (v_secteur = 'alcool') or coalesce(p_reservee_majeurs, false);
  v_decl    := (v_secteur = 'alcool') and coalesce(p_declaration_non_alcool, false);

  -- Écriture.
  select * into v_o from public.sponsor_offres_qr o
   where o.sponsor_id = p_sponsor_id and o.statut <> 'retiree'
   for update;
  if found then
    if v_o.type_remise = v_type and v_o.valeur is not distinct from v_valeur
       and v_o.conditions is not distinct from v_cond and v_o.date_debut = v_debut
       and v_o.date_fin is not distinct from v_fin and v_o.reservee_majeurs = v_majeurs
       and v_o.declaration_non_alcool = v_decl then
      perform public.offre_qr_verifier_regles(v_o.id);
      return query select v_o.id, v_o.statut;
      return;
    end if;
    update public.sponsor_offres_qr o
       set type_remise = v_type, valeur = v_valeur, conditions = v_cond,
           date_debut = v_debut, date_fin = v_fin,
           reservee_majeurs = v_majeurs, declaration_non_alcool = v_decl,
           statut = 'brouillon', soumise_le = null, modifie_le = now()
     where o.id = v_o.id;
    v_id := v_o.id;
  else
    insert into public.sponsor_offres_qr
      (sponsor_id, type_remise, valeur, conditions, date_debut, date_fin,
       reservee_majeurs, declaration_non_alcool, cree_par)
    values
      (p_sponsor_id, v_type, v_valeur, v_cond, v_debut, v_fin, v_majeurs, v_decl, v_uid)
    returning id into v_id;
  end if;

  -- Règles (CGU, secteur, contrat) : en cas de refus, rien n'est écrit.
  perform public.offre_qr_verifier_regles(v_id);
  return query select v_id, 'brouillon'::text;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- C5. Sponsor : soumettre l'offre au club (brouillon → soumise). Gérant.
--     Déjà soumise ou publiée : sans effet.
-- ─────────────────────────────────────────────────────────────────────────
create function public.soumettre_offre_qr(p_offre_id uuid)
returns table (offre_id uuid, statut text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_compte uuid;
  v_fiche  uuid;
  v_statut text;
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;
  v_compte := public.sponsor_compte_actif_id();
  select o.sponsor_id into v_fiche from public.sponsor_offres_qr o where o.id = p_offre_id;
  perform 1 from public.sponsors s
   where v_compte is not null and v_fiche is not null and s.id = v_fiche and s.compte_sponsor_id = v_compte
   for update;
  if not found then
    raise exception using message = 'ACCES_REFUSE', detail = 'Cette offre n''est pas rattachée à votre compte sponsor actif.';
  end if;
  if not exists (select 1 from public.sponsor_membres_compte m
                 where m.user_id = v_uid and m.compte_id = v_compte and m.role = 'gerant') then
    raise exception using message = 'RESERVE_GERANT', detail = 'Seul le gérant du compte peut gérer les offres.';
  end if;

  select o.statut into v_statut from public.sponsor_offres_qr o where o.id = p_offre_id for update;
  if v_statut = 'retiree' then
    raise exception using message = 'OFFRE_RETIREE', detail = 'Cette offre a été retirée. Créez-en une nouvelle.';
  end if;
  if v_statut in ('soumise','publiee') then
    return query select p_offre_id, v_statut;
    return;
  end if;

  perform public.offre_qr_verifier_regles(p_offre_id);
  update public.sponsor_offres_qr o
     set statut = 'soumise', soumise_le = now(), modifie_le = now()
   where o.id = p_offre_id;
  return query select p_offre_id, 'soumise'::text;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- C6. Club : toutes les offres de ses fiches (un seul appel par écran).
--     Droit de lecture de l'écran Sponsors. Une ligne par fiche qui a une
--     offre : celle en cours, sinon la dernière retirée.
--     peut_publier : droit d'édition et outil Finances ouvert.
-- ─────────────────────────────────────────────────────────────────────────
create function public.offres_qr_club(p_club_id uuid)
returns table (
  sponsor_id             uuid,
  offre_id               uuid,
  type_remise            text,
  valeur                 numeric,
  conditions             text,
  date_debut             date,
  date_fin               date,
  statut                 text,
  reservee_majeurs       boolean,
  declaration_non_alcool boolean,
  soumise_le             timestamptz,
  publiee_le             timestamptz,
  retiree_le             timestamptz,
  en_vigueur             boolean,
  secteur                text,
  peut_publier           boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_publier boolean;
begin
  if auth.uid() is null or not public.sponsors_peut_acceder(p_club_id, false) then
    raise exception using message = 'ACCES_REFUSE', detail = 'Vous ne pouvez pas consulter les sponsors de ce club.';
  end if;
  v_publier := public.sponsors_peut_acceder(p_club_id, true)
               and not public.outil_ferme('{}'::text[], '{finances}'::text[]);

  return query
  select distinct on (s.id)
    s.id, o.id, o.type_remise, o.valeur, o.conditions, o.date_debut, o.date_fin, o.statut,
    o.reservee_majeurs, o.declaration_non_alcool, o.soumise_le, o.publiee_le, o.retiree_le,
    public.offre_qr_en_vigueur(o.id),
    c.secteur,
    v_publier
  from public.sponsors s
  join public.sponsor_offres_qr o on o.sponsor_id = s.id
  left join public.comptes_sponsors c on c.id = s.compte_sponsor_id
  where s.club_id = p_club_id
  order by s.id, (o.statut <> 'retiree') desc, o.created_at desc, o.id;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- C7. Club : publier une offre soumise. Droit d'édition sur les sponsors du
--     club et outil Finances ouvert (même verrou que l'étape 1). Toutes les
--     règles sont revérifiées. Déjà publiée : sans effet.
-- ─────────────────────────────────────────────────────────────────────────
create function public.publier_offre_qr(p_offre_id uuid)
returns table (offre_id uuid, statut text, publiee_le timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_fiche uuid;
  v_club  uuid;
  v_o     public.sponsor_offres_qr%rowtype;
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;
  select o.sponsor_id into v_fiche from public.sponsor_offres_qr o where o.id = p_offre_id;
  select s.club_id into v_club from public.sponsors s where v_fiche is not null and s.id = v_fiche for update;
  if v_club is null or not public.sponsors_peut_acceder(v_club, true) then
    raise exception using message = 'ACCES_REFUSE', detail = 'Vous ne pouvez pas publier les offres de ce sponsor.';
  end if;
  if public.outil_ferme('{}'::text[], '{finances}'::text[]) then
    raise exception using message = 'OUTIL_FERME', detail = 'L''outil Finances n''est pas inclus dans votre formule.';
  end if;

  select * into v_o from public.sponsor_offres_qr o where o.id = p_offre_id for update;
  if v_o.statut = 'publiee' then
    return query select v_o.id, v_o.statut, v_o.publiee_le;
    return;
  elsif v_o.statut = 'retiree' then
    raise exception using message = 'OFFRE_RETIREE', detail = 'Cette offre a été retirée.';
  elsif v_o.statut <> 'soumise' then
    raise exception using message = 'OFFRE_NON_SOUMISE',
      detail = 'Le sponsor n''a pas encore envoyé cette offre (ou l''a modifiée depuis) : elle n''est pas prête à publier.';
  end if;

  perform public.offre_qr_verifier_regles(p_offre_id);
  update public.sponsor_offres_qr o
     set statut = 'publiee', publiee_le = now(), publiee_par = v_uid, modifie_le = now()
   where o.id = p_offre_id;
  return query select p_offre_id, 'publiee'::text, now();
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- C8. Retirer une offre : le gérant du sponsor ou le club (droit
--     d'édition). Toujours possible (pas de verrou d'outil ni
--     d'interrupteur). Déjà retirée : sans effet.
-- ─────────────────────────────────────────────────────────────────────────
create function public.retirer_offre_qr(p_offre_id uuid)
returns table (offre_id uuid, statut text, retiree_le timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_fiche  uuid;
  v_club   uuid;
  v_cfiche uuid;
  v_compte uuid;
  v_o      public.sponsor_offres_qr%rowtype;
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;
  select o.sponsor_id into v_fiche from public.sponsor_offres_qr o where o.id = p_offre_id;
  select s.club_id, s.compte_sponsor_id into v_club, v_cfiche
  from public.sponsors s where v_fiche is not null and s.id = v_fiche for update;
  v_compte := public.sponsor_compte_actif_id();
  if v_club is null
     or not (
       public.sponsors_peut_acceder(v_club, true)
       or (v_compte is not null and v_cfiche = v_compte
           and exists (select 1 from public.sponsor_membres_compte m
                       where m.user_id = v_uid and m.compte_id = v_compte and m.role = 'gerant'))
     ) then
    raise exception using message = 'ACCES_REFUSE', detail = 'Vous ne pouvez pas retirer cette offre.';
  end if;

  select * into v_o from public.sponsor_offres_qr o where o.id = p_offre_id for update;
  if v_o.statut = 'retiree' then
    return query select v_o.id, v_o.statut, v_o.retiree_le;
    return;
  end if;
  update public.sponsor_offres_qr o
     set statut = 'retiree', retiree_le = now(), retiree_par = v_uid, modifie_le = now()
   where o.id = p_offre_id;
  return query select p_offre_id, 'retiree'::text, now();
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- C9. Joueur : activer ses avantages partenaires (E5). Fonction ouverte,
--     15 ans et plus (date connue), rattaché à au moins un club. Déjà
--     actif : la première date est gardée.
-- ─────────────────────────────────────────────────────────────────────────
create function public.activer_avantages()
returns table (actif boolean, active_le timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_tranche text;
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;
  if not public.avantages_ouverts_pour(v_uid) then
    raise exception using message = 'FONCTION_FERMEE', detail = 'Les avantages partenaires ne sont pas encore ouverts.';
  end if;
  v_tranche := public.avantages_tranche_age(v_uid);
  if v_tranche = 'inconnu' then
    raise exception using message = 'DATE_NAISSANCE_INCONNUE',
      detail = 'Votre date de naissance n''est pas renseignée. Demandez à votre éducateur de l''ajouter.';
  elsif v_tranche = 'moins_15' then
    raise exception using message = 'AGE_INSUFFISANT', detail = 'Les avantages partenaires sont réservés aux 15 ans et plus.';
  end if;
  if not exists (select 1 from public.avantages_clubs_de(v_uid)) then
    raise exception using message = 'PAS_DE_CLUB', detail = 'Vous devez être rattaché à un club.';
  end if;

  return query
  insert into public.avantages_consentements as c (user_id, actif, active_le, desactive_le)
  values (v_uid, true, now(), null)
  on conflict (user_id) do update
     set actif = true,
         active_le = case when c.actif then c.active_le else now() end,
         desactive_le = null
  returning c.actif, c.active_le;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- C10. Joueur : désactiver. Toujours possible. Les cartes et tous les QR
--      sont effacés aussitôt (le scan est refusé). Sans consentement : sans
--      effet.
-- ─────────────────────────────────────────────────────────────────────────
create function public.desactiver_avantages()
returns table (actif boolean, desactive_le timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;

  delete from public.cartes_avantage k where k.user_id = v_uid;  -- les QR partent avec (cascade)

  update public.avantages_consentements c
     set actif = false, desactive_le = now()
   where c.user_id = v_uid and c.actif;

  return query
  select false, c.desactive_le from public.avantages_consentements c where c.user_id = v_uid;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- C11. Joueur : son état et les offres en vigueur de ses clubs. Une ligne
--      (aucune sans connexion).
--      etat : fonction_fermee / date_naissance_inconnue / moins_de_15_ans /
--             sans_club / a_activer / actif
--      clubs : [{club_id, club_nom, club_avatar_url, offres: [...]}] rempli
--      seulement pour a_activer et actif. Offres réservées aux majeurs :
--      seulement pour un majeur.
-- ─────────────────────────────────────────────────────────────────────────
create function public.mes_avantages()
returns table (etat text, majeur boolean, active_le timestamptz, clubs jsonb)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_tranche text;
  v_clubs   jsonb;
  v_actif   boolean;
  v_le      timestamptz;
begin
  if v_uid is null then
    return;
  end if;
  if not public.avantages_ouverts_pour(v_uid) then
    return query select 'fonction_fermee'::text, null::boolean, null::timestamptz, '[]'::jsonb;
    return;
  end if;
  v_tranche := public.avantages_tranche_age(v_uid);
  if v_tranche = 'inconnu' then
    return query select 'date_naissance_inconnue'::text, null::boolean, null::timestamptz, '[]'::jsonb;
    return;
  elsif v_tranche = 'moins_15' then
    return query select 'moins_de_15_ans'::text, false, null::timestamptz, '[]'::jsonb;
    return;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'club_id', k.club_id,
           'club_nom', p.club,
           'club_avatar_url', p.avatar_url,
           'offres', coalesce((
             select jsonb_agg(jsonb_build_object(
                      'offre_id', o.id,
                      'entreprise', s.entreprise,
                      'logo_url', s.logo_url,
                      'type_remise', o.type_remise,
                      'valeur', o.valeur,
                      'conditions', o.conditions,
                      'date_debut', o.date_debut,
                      'date_fin', o.date_fin,
                      'reservee_majeurs', o.reservee_majeurs)
                    order by lower(coalesce(s.entreprise::text, '')), o.id)
             from public.sponsor_offres_qr o
             join public.sponsors s on s.id = o.sponsor_id
             where s.club_id = k.club_id
               and public.offre_qr_en_vigueur(o.id)
               and (not o.reservee_majeurs or v_tranche = 'majeur')
           ), '[]'::jsonb))
         order by lower(coalesce(p.club::text, '')), k.club_id), '[]'::jsonb)
    into v_clubs
  from public.avantages_clubs_de(v_uid) k(club_id)
  left join public.profiles p on p.id = k.club_id;

  if v_clubs = '[]'::jsonb then
    return query select 'sans_club'::text, (v_tranche = 'majeur'), null::timestamptz, '[]'::jsonb;
    return;
  end if;

  select c.actif, c.active_le into v_actif, v_le
  from public.avantages_consentements c where c.user_id = v_uid;

  return query
  select case when coalesce(v_actif, false) then 'actif' else 'a_activer' end,
         (v_tranche = 'majeur'),
         case when coalesce(v_actif, false) then v_le end,
         v_clubs;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- C12. Joueur : un nouveau QR pour sa carte d'un club (E8).
--      Jeton aléatoire de 64 caractères + code court de 8 caractères
--      (sans I, O, 0, 1 pour éviter les confusions), valables 5 minutes.
--      La carte est créée au premier appel. Ménage : QR expirés de tous
--      les joueurs effacés ; au plus 3 QR vivants par carte (les plus
--      anciens sont effacés).
-- ─────────────────────────────────────────────────────────────────────────
create function public.jeton_carte(p_club_id uuid)
returns table (jeton text, code_court text, expire_le timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_tranche text;
  v_carte   uuid;
  v_alpha   constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_octets  bytea;
  v_jeton   text;
  v_code    text;
  v_exp     timestamptz := now() + interval '5 minutes';
  v_id      uuid;
  i         integer;
  essai     integer;
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;
  if not public.avantages_ouverts_pour(v_uid) then
    raise exception using message = 'FONCTION_FERMEE', detail = 'Les avantages partenaires ne sont pas encore ouverts.';
  end if;
  v_tranche := public.avantages_tranche_age(v_uid);
  if v_tranche = 'inconnu' then
    raise exception using message = 'DATE_NAISSANCE_INCONNUE',
      detail = 'Votre date de naissance n''est pas renseignée. Demandez à votre éducateur de l''ajouter.';
  elsif v_tranche = 'moins_15' then
    raise exception using message = 'AGE_INSUFFISANT', detail = 'Les avantages partenaires sont réservés aux 15 ans et plus.';
  end if;
  if not exists (select 1 from public.avantages_consentements c where c.user_id = v_uid and c.actif) then
    raise exception using message = 'AVANTAGES_NON_ACTIVES', detail = 'Activez d''abord vos avantages partenaires.';
  end if;
  if p_club_id is null or not exists (select 1 from public.avantages_clubs_de(v_uid) k(club_id) where k.club_id = p_club_id) then
    raise exception using message = 'ACCES_REFUSE', detail = 'Vous n''êtes pas rattaché à ce club.';
  end if;

  insert into public.cartes_avantage (user_id, club_id)
  values (v_uid, p_club_id)
  on conflict (user_id, club_id) do nothing;
  select k.id into v_carte from public.cartes_avantage k
   where k.user_id = v_uid and k.club_id = p_club_id
   for update;

  -- Ménage.
  delete from public.jetons_carte j where j.expire_le < now();
  delete from public.jetons_carte j
   where j.carte_id = v_carte
     and j.id not in (select j2.id from public.jetons_carte j2
                      where j2.carte_id = v_carte
                      order by j2.created_at desc, j2.id
                      limit 2);

  -- Nouveau QR (nouvel essai si un code tombe sur un code existant).
  for essai in 1..5 loop
    v_jeton := encode(extensions.gen_random_bytes(32), 'hex');
    v_octets := extensions.gen_random_bytes(8);
    v_code := '';
    for i in 0..7 loop
      v_code := v_code || substr(v_alpha, (get_byte(v_octets, i) % 32) + 1, 1);
    end loop;
    insert into public.jetons_carte as j (carte_id, jeton, code_court, expire_le)
    values (v_carte, v_jeton, v_code, v_exp)
    on conflict do nothing
    returning j.id into v_id;
    if v_id is not null then
      return query select v_jeton, v_code, v_exp;
      return;
    end if;
  end loop;
  raise exception using message = 'ERREUR_TECHNIQUE', detail = 'Le QR n''a pas pu être créé. Réessayez.';
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- D. Droits et marqueurs.
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_f text;
begin
  -- Internes : personne côté appli.
  foreach v_f in array array[
    'public.avantages_aujourdhui()',
    'public.avantages_ouverts_pour(uuid)',
    'public.avantages_tranche_age(uuid)',
    'public.avantages_clubs_de(uuid)',
    'public.offre_qr_en_vigueur(uuid)',
    'public.offre_qr_verifier_regles(uuid)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', v_f);
    execute format('comment on function %s is %L', v_f, 'digital-football:espace-sponsor-etape2 (interne)');
  end loop;

  -- Appli : authenticated seulement.
  foreach v_f in array array[
    'public.avantages_actifs()',
    'public.accepter_cgu_sponsor()',
    'public.offre_qr_de_fiche(uuid)',
    'public.sauver_offre_qr(uuid, text, numeric, text, date, date, boolean, boolean)',
    'public.soumettre_offre_qr(uuid)',
    'public.offres_qr_club(uuid)',
    'public.publier_offre_qr(uuid)',
    'public.retirer_offre_qr(uuid)',
    'public.activer_avantages()',
    'public.desactiver_avantages()',
    'public.mes_avantages()',
    'public.jeton_carte(uuid)'
  ] loop
    execute format('revoke all on function %s from public, anon', v_f);
    execute format('grant execute on function %s to authenticated', v_f);
    execute format('comment on function %s is %L', v_f, 'digital-football:espace-sponsor-etape2');
  end loop;
end $$;

-- ─────────────────────────────────────────────────────────────────────────
-- E. Contrôles finaux (tout est annulé si l'un échoue).
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_f    text;
  v_proc regprocedure;
  v_res  text;
  v_mot  text;
  v_t    text;
  v_r    text;
  v_p    text;
  v_internes text[] := array[
    'public.avantages_aujourdhui()',
    'public.avantages_ouverts_pour(uuid)',
    'public.avantages_tranche_age(uuid)',
    'public.avantages_clubs_de(uuid)',
    'public.offre_qr_en_vigueur(uuid)',
    'public.offre_qr_verifier_regles(uuid)'];
  v_appli text[] := array[
    'public.avantages_actifs()',
    'public.accepter_cgu_sponsor()',
    'public.offre_qr_de_fiche(uuid)',
    'public.sauver_offre_qr(uuid, text, numeric, text, date, date, boolean, boolean)',
    'public.soumettre_offre_qr(uuid)',
    'public.offres_qr_club(uuid)',
    'public.publier_offre_qr(uuid)',
    'public.retirer_offre_qr(uuid)',
    'public.activer_avantages()',
    'public.desactiver_avantages()',
    'public.mes_avantages()',
    'public.jeton_carte(uuid)'];
  v_ok boolean;
begin
  foreach v_f in array v_internes || v_appli loop
    v_proc := to_regprocedure(v_f);
    if v_proc is null then
      raise exception 'ARRÊT : fonction % absente.', v_f;
    end if;
    if has_function_privilege('anon', v_proc, 'EXECUTE') then
      raise exception 'ARRÊT : anon peut exécuter %.', v_f;
    end if;
    if exists (select 1 from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
               where p.oid = v_proc and a.grantee = 0 and a.privilege_type = 'EXECUTE') then
      raise exception 'ARRÊT : public peut exécuter %.', v_f;
    end if;
    if has_function_privilege('authenticated', v_proc, 'EXECUTE') <> (v_f = any (v_appli)) then
      raise exception 'ARRÊT : droit d''exécution de authenticated inattendu sur %.', v_f;
    end if;
    if not exists (select 1 from pg_proc p where p.oid = v_proc and p.proconfig @> array['search_path=""']) then
      raise exception 'ARRÊT : search_path non vide pour %.', v_f;
    end if;
    if coalesce(obj_description(v_proc, 'pg_proc'), '') not like 'digital-football:espace-sponsor-etape2%' then
      raise exception 'ARRÊT : marqueur absent sur %.', v_f;
    end if;
    if (select prosecdef from pg_proc where oid = v_proc) <> (v_f <> 'public.avantages_aujourdhui()') then
      raise exception 'ARRÊT : SECURITY DEFINER inattendu sur %.', v_f;
    end if;
  end loop;

  -- Champs renvoyés par les fonctions de l'appli.
  foreach v_f in array v_appli loop
    v_res := lower(pg_get_function_result(to_regprocedure(v_f)));
    foreach v_mot in array array['adherent_id','user_id','code_carte','date_naissance','prenom','nom','photo_url',
                                 'notes','acces_token','siret','email','testeurs','role','carte_id','club_id'] loop
      if v_res ~ ('\m' || v_mot || '\M') then
        raise exception 'ARRÊT : % renverrait le champ interdit « % ».', v_f, v_mot;
      end if;
    end loop;
    if v_res ~ '\mcontact_[a-z_]+\M' then
      raise exception 'ARRÊT : % renverrait un contact.', v_f;
    end if;
    if v_f <> 'public.jeton_carte(uuid)' and v_res ~ '\m(jeton|code_court)\M' then
      raise exception 'ARRÊT : % renverrait un QR.', v_f;
    end if;
  end loop;

  -- Sans session : rien n'est lu ni ouvert.
  if public.avantages_actifs()
     or exists (select 1 from public.mes_avantages())
     or exists (select 1 from public.offre_qr_de_fiche(gen_random_uuid())) then
    raise exception 'ARRÊT : une fonction renvoie des données sans utilisateur connecté.';
  end if;
  foreach v_f in array array['select public.jeton_carte(gen_random_uuid())',
                             'select public.activer_avantages()',
                             'select public.offres_qr_club(gen_random_uuid())',
                             'select public.publier_offre_qr(gen_random_uuid())'] loop
    v_ok := false;
    begin
      execute v_f;
    exception when others then
      v_ok := sqlerrm in ('NON_CONNECTE','ACCES_REFUSE');
    end;
    if not v_ok then
      raise exception 'ARRÊT : « % » ne refuse pas un appel sans connexion.', v_f;
    end if;
  end loop;

  -- Interrupteur éteint, aucun testeur.
  if (select count(*) from public.sponsor_reglages) <> 1
     or (select avantages_actifs from public.sponsor_reglages) is distinct from false
     or (select cardinality(testeurs) from public.sponsor_reglages) <> 0 then
    raise exception 'ARRÊT : l''interrupteur n''est pas éteint sans testeur.';
  end if;

  -- Liens club_id corrigés.
  if (select confrelid from pg_constraint where conname = 'cartes_avantage_club_id_fkey'
        and conrelid = 'public.cartes_avantage'::regclass) is distinct from 'public.profiles'::regclass
     or (select confrelid from pg_constraint where conname = 'sponsor_passages_club_id_fkey'
           and conrelid = 'public.sponsor_passages'::regclass) is distinct from 'public.profiles'::regclass then
    raise exception 'ARRÊT : les liens club_id ne pointent pas vers profiles.';
  end if;

  -- Tables toujours fermées (bloc 1 inchangé).
  foreach v_t in array array['sponsor_reglages','sponsor_offres_qr','avantages_consentements',
                             'cartes_avantage','jetons_carte','sponsor_passages','sponsor_invitations_vendeurs',
                             'comptes_sponsors','sponsor_membres_compte'] loop
    if exists (select 1 from pg_policies where schemaname = 'public' and tablename = v_t) then
      raise exception 'ARRÊT : une policy existe sur %.', v_t;
    end if;
    foreach v_r in array array['anon','authenticated','public'] loop
      foreach v_p in array array['SELECT','INSERT','UPDATE','DELETE'] loop
        if has_table_privilege(v_r, 'public.' || v_t, v_p) then
          raise exception 'ARRÊT : % a le droit % sur %.', v_r, v_p, v_t;
        end if;
      end loop;
      if has_any_column_privilege(v_r, 'public.' || v_t, 'SELECT')
         or has_any_column_privilege(v_r, 'public.' || v_t, 'UPDATE')
         or has_any_column_privilege(v_r, 'public.' || v_t, 'INSERT') then
        raise exception 'ARRÊT : % a un droit par colonne sur %.', v_r, v_t;
      end if;
    end loop;
  end loop;

  raise notice 'Bloc 2 espace sponsor étape 2 : tous les contrôles sont OK (12 fonctions appli, 6 internes).';
end $$;

commit;
