-- Espace sponsor, étape 2 — BLOC 5 : les chiffres partagés, l'export et la
-- purge de fin de saison.
--
-- PRÉREQUIS : blocs 1 à 4 appliqués, sauvegarde Supabase faite juste avant
-- (sauvegarder.sh).
-- Source : PLAN-espace-sponsor-etape2.md, E10, E11, E12 ; brief « Chiffres partagés ».
--
-- Effets (aucune table modifiée, seulement des fonctions) :
--   A. 2 fonctions internes (aucun droit pour l'appli) :
--        stats_bornes(...)            dates de début et de fin d'une période
--        stats_fiche_acces(fiche)     qui regarde (club ou gérant), sinon refus
--   B. 3 fonctions pour l'appli (authenticated) :
--        stats_partenariat(fiche, periode, debut, fin)       club et gérant : mêmes chiffres
--        stats_comparaison_clubs(periode, debut, fin)        gérant seul : ses clubs côte à côte
--        export_passages_partenariat(fiche, periode, debut, fin)  club et gérant : une ligne par achat
--   C. 1 fonction réservée à Kevin (éditeur SQL), aucun droit pour l'appli :
--        purger_liens_passages(simulation)   efface le lien achat-adhérent (E12)
--
-- Périodes (E10), toujours en dates de Paris, bornes incluses :
--   '30j', '6m', '12m', 'saison' (depuis le 1er juillet), 'contrat' (de la
--   signature à la fin du contrat ou à aujourd'hui), 'libre' (debut et fin).
--   La base calcule elle-même les dates : club et sponsor voient exactement
--   les mêmes chiffres. 10 ans au plus.
--
-- Qui voit quoi :
--   - Le club (droit de lecture sur l'écran Sponsors, comme offres_qr_club)
--     et le gérant du compte rattaché à la fiche : mêmes chiffres, même export.
--   - Le vendeur : rien (E2).
--   - Comparaison des clubs : gérant seul ; ni adhérents, ni période 'contrat'
--     (chaque club a son contrat : on compare sur une période commune).
--   - Chiffres du partenariat = les achats de ce sponsor dans ce club, toutes
--     saisons confondues, sur la période choisie. Le retour sur investissement
--     se rapporte au montant du contrat de la fiche ouverte.
--
-- Anonymat (E11, et résistance à la différence entre deux périodes proches) :
--   - Adhérents différents : jamais un nombre exact. Moins de 5 = « moins de
--     5 » ; sinon une tranche de 5 (« entre 10 et 14 ») : ajouter ou retirer
--     un jour à la période ne fait pas bouger le chiffre d'une personne, sauf
--     au passage d'une tranche, qui ne dit pas qui.
--   - Aucun nombre d'adhérents par mois, ni dans la comparaison, ni dans
--     l'export.
--   - CA, remises et passages restent affichés même sous 5 (E11 validé).
--   - Aucune fonction ne renvoie un adhérent, un vendeur, un identifiant de
--     compte, un QR ou un contact.
--
-- Erreurs (message = code, explication dans « detail ») : NON_CONNECTE,
-- ACCES_REFUSE, PERIODE_INVALIDE.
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
  v_f text;
begin
  -- Blocs 2, 3 et 4 appliqués, fonctions de l'étape 1 utilisées présentes.
  foreach v_f in array array['public.avantages_aujourdhui()','public.valider_passage(text, numeric, boolean)',
                             'public.sponsor_compte_gerant_id()','public.lister_vendeurs()',
                             'public.sponsors_peut_acceder(uuid, boolean)'] loop
    if to_regprocedure(v_f) is null then
      raise exception 'ARRÊT : la fonction % est absente (bloc précédent non appliqué ?). Rien n''a été modifié.', v_f;
    end if;
  end loop;

  -- Bloc 5 pas encore lancé.
  for v_f in
    select p.oid::regprocedure::text
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('stats_bornes','stats_fiche_acces','stats_partenariat','stats_comparaison_clubs',
                        'export_passages_partenariat','export_passages_sponsor','purger_liens_passages')
  loop
    raise exception 'ARRÊT : la fonction % existe déjà (script déjà lancé ?). Rien n''a été modifié.', v_f;
  end loop;

  -- Colonnes utilisées.
  if (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'sponsor_passages'
        and column_name in ('id','offre_id','sponsor_id','compte_sponsor_id','club_id','saison','montant',
                            'remise_appliquee','cree_le','annule_le','adherent_id')) <> 11
     or (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'sponsors'
           and column_name in ('id','club_id','compte_sponsor_id','saison','entreprise','montant_contrat',
                               'date_signature','date_fin','created_at','contreparties_suivi')) <> 10
     or (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'sponsor_offres_qr'
           and column_name in ('id','type_remise','valeur')) <> 3
     or (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'jetons_carte'
           and column_name in ('id','passage_id')) <> 2
     or (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'profiles'
           and column_name in ('id','club','avatar_url','couleur_principale')) <> 4 then
    raise exception 'ARRÊT : une colonne attendue (sponsor_passages, sponsors, sponsor_offres_qr, jetons_carte, profiles) est absente. Rien n''a été modifié.';
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────
-- A1. Interne : bornes d'une période (dates de Paris, incluses).
--     p_contrat_debut / p_contrat_fin servent seulement à 'contrat'.
-- ─────────────────────────────────────────────────────────────────────────
create function public.stats_bornes(p_periode text, p_debut date, p_fin date,
                                    p_contrat_debut date, p_contrat_fin date)
returns table (debut date, fin date)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_auj date := public.avantages_aujourdhui();
  v_d   date;
  v_f   date := v_auj;
begin
  case coalesce(p_periode, '')
    when '30j' then
      v_d := v_auj - 29;
    when '6m' then
      v_d := (v_auj - interval '6 months')::date + 1;
    when '12m' then
      v_d := (v_auj - interval '12 months')::date + 1;
    when 'saison' then
      v_d := make_date(extract(year from v_auj)::int - (extract(month from v_auj) < 7)::int, 7, 1);
    when 'contrat' then
      v_d := p_contrat_debut;
      v_f := least(v_auj, coalesce(p_contrat_fin, v_auj));
      if v_d is not null and v_d > v_f then
        raise exception using message = 'PERIODE_INVALIDE', detail = 'Ce contrat n''a pas encore commencé.';
      end if;
    when 'libre' then
      v_d := p_debut;
      v_f := least(p_fin, v_auj);
      if p_debut is null or p_fin is null then
        raise exception using message = 'PERIODE_INVALIDE', detail = 'Choisissez une date de début et une date de fin.';
      end if;
      if p_debut > p_fin then
        raise exception using message = 'PERIODE_INVALIDE', detail = 'La date de début est après la date de fin.';
      end if;
      if v_d > v_f then
        raise exception using message = 'PERIODE_INVALIDE', detail = 'Cette période n''a pas encore commencé.';
      end if;
    else
      raise exception using message = 'PERIODE_INVALIDE', detail = 'Période inconnue.';
  end case;

  if v_d is null or v_f is null or v_d > v_f then
    raise exception using message = 'PERIODE_INVALIDE', detail = 'Période impossible à calculer.';
  end if;
  if v_f - v_d > 3660 then
    raise exception using message = 'PERIODE_INVALIDE', detail = 'La période est limitée à 10 ans.';
  end if;

  return query select v_d, v_f;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- A2. Interne : qui regarde cette fiche. Gérant du compte rattaché ->
--     'sponsor' ; club avec droit de lecture sur l'écran Sponsors -> 'club' ;
--     tout le reste (vendeur, autre club, fiche inconnue) -> ACCES_REFUSE,
--     même message (on ne dit pas si la fiche existe).
-- ─────────────────────────────────────────────────────────────────────────
create function public.stats_fiche_acces(p_sponsor_id uuid)
returns table (fiche uuid, club uuid, compte uuid, cote text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_club   uuid;
  v_compte uuid;
begin
  if auth.uid() is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;

  select s.club_id, s.compte_sponsor_id into v_club, v_compte
  from public.sponsors s
  where p_sponsor_id is not null and s.id = p_sponsor_id;
  if not found then
    raise exception using message = 'ACCES_REFUSE', detail = 'Vous ne pouvez pas consulter les chiffres de ce partenariat.';
  end if;

  if v_compte is not null and v_compte = public.sponsor_compte_gerant_id() then
    return query select p_sponsor_id, v_club, v_compte, 'sponsor'::text;
  elsif public.sponsors_peut_acceder(v_club, false) then
    return query select p_sponsor_id, v_club, v_compte, 'club'::text;
  else
    raise exception using message = 'ACCES_REFUSE', detail = 'Vous ne pouvez pas consulter les chiffres de ce partenariat.';
  end if;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- B1. Chiffres d'un partenariat (club et gérant, mêmes chiffres).
--     Achats retenus : ceux de ce club faits par ce compte sponsor, ou
--     rattachés à une fiche de ce club pour ce compte (toutes saisons).
--     Achats annulés : hors chiffres, seulement comptés à part.
-- ─────────────────────────────────────────────────────────────────────────
create function public.stats_partenariat(p_sponsor_id uuid, p_periode text,
                                         p_debut date default null, p_fin date default null)
returns table (
  entreprise            text,
  club_nom              text,
  saison                text,
  debut                 date,
  fin                   date,
  ca                    numeric,
  remises               numeric,
  encaisse              numeric,
  passages              integer,
  passages_annules      integer,
  panier_moyen          numeric,
  adherents_moins_de_5  boolean,
  adherents_au_moins    integer,
  adherents_partiel     boolean,
  montant_contrat       numeric,
  roi                   numeric,
  contreparties_faites  integer,
  contreparties_prevues integer,
  par_mois              jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_fiche   uuid;
  v_club    uuid;
  v_compte  uuid;
  v_sign    date;
  v_dfin    date;
  v_saison  text;
  v_cree    timestamptz;
  v_d       date;
  v_f       date;
  v_de      timestamptz;
  v_a       timestamptz;
begin
  select x.fiche, x.club, x.compte into v_fiche, v_club, v_compte
  from public.stats_fiche_acces(p_sponsor_id) x;

  select s.date_signature, s.date_fin, s.saison, s.created_at into v_sign, v_dfin, v_saison, v_cree
  from public.sponsors s where s.id = v_fiche;

  -- Début du contrat : signature, sinon 1er juillet de la saison de la fiche,
  -- sinon jour de création de la fiche.
  select b.debut, b.fin into v_d, v_f
  from public.stats_bornes(
         p_periode, p_debut, p_fin,
         coalesce(v_sign,
                  case when v_saison ~ '^[0-9]{4}-[0-9]{4}$' then make_date(left(v_saison, 4)::int, 7, 1) end,
                  (v_cree at time zone 'Europe/Paris')::date),
         v_dfin) b;
  v_de := v_d::timestamp at time zone 'Europe/Paris';
  v_a  := (v_f + 1)::timestamp at time zone 'Europe/Paris';

  return query
  with
  fiches_p as (
    select s.id
    from public.sponsors s
    where s.club_id = v_club
      and (s.id = v_fiche or (v_compte is not null and s.compte_sponsor_id = v_compte))
  ),
  achats as (
    select sp.montant, sp.remise_appliquee, sp.adherent_id, sp.annule_le,
           date_trunc('month', sp.cree_le at time zone 'Europe/Paris') as x_mois
    from public.sponsor_passages sp
    where sp.club_id = v_club
      and (sp.compte_sponsor_id = v_compte or sp.sponsor_id in (select fp.id from fiches_p fp))
      and sp.cree_le >= v_de
      and sp.cree_le <  v_a
  ),
  tot as (
    select coalesce(sum(a.montant) filter (where a.annule_le is null), 0)          as x_ca,
           coalesce(sum(a.remise_appliquee) filter (where a.annule_le is null), 0) as x_rem,
           (count(*) filter (where a.annule_le is null))::int                      as x_n,
           (count(*) filter (where a.annule_le is not null))::int                  as x_annules,
           (count(distinct a.adherent_id) filter (where a.annule_le is null))::int as x_adh,
           coalesce(bool_or(a.adherent_id is null) filter (where a.annule_le is null), false) as x_partiel
    from achats a
  ),
  mois as (
    select m.m as x_mois,
           coalesce(sum(a.montant), 0)          as x_ca,
           coalesce(sum(a.remise_appliquee), 0) as x_rem,
           count(a.montant)::int                as x_n
    from generate_series(date_trunc('month', v_d::timestamp), date_trunc('month', v_f::timestamp), interval '1 month') m(m)
    left join achats a on a.x_mois = m.m and a.annule_le is null
    group by m.m
  ),
  fiche as (
    select s.entreprise as x_ent, s.saison as x_saison, s.montant_contrat as x_montant, s.club_id as x_club,
           case when jsonb_typeof(to_jsonb(s.contreparties_suivi)) = 'array'
                then to_jsonb(s.contreparties_suivi) else '[]'::jsonb end as x_cps
    from public.sponsors s
    where s.id = v_fiche
  )
  select
    f.x_ent::text,
    pr.club::text,
    f.x_saison::text,
    v_d,
    v_f,
    t.x_ca,
    t.x_rem,
    t.x_ca - t.x_rem,
    t.x_n,
    t.x_annules,
    case when t.x_n > 0 then round(t.x_ca / t.x_n, 2) end,
    t.x_adh < 5,
    case when t.x_adh >= 5 then (t.x_adh / 5) * 5 end,
    t.x_partiel,
    f.x_montant::numeric,
    case when coalesce(f.x_montant, 0) > 0 then round(t.x_ca / f.x_montant, 2) end,
    (select count(*)::int from jsonb_array_elements(f.x_cps) e(v)
      where jsonb_typeof(e.v) = 'object' and e.v ->> 'statut' = 'fait'),
    (select count(*)::int from jsonb_array_elements(f.x_cps) e(v)
      where jsonb_typeof(e.v) = 'object'),
    coalesce((select jsonb_agg(jsonb_build_object('mois', to_char(mo.x_mois, 'YYYY-MM'), 'ca', mo.x_ca,
                                                  'remises', mo.x_rem, 'passages', mo.x_n)
                               order by mo.x_mois)
              from mois mo), '[]'::jsonb)
  from fiche f
  cross join tot t
  left join public.profiles pr on pr.id = f.x_club;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- B2. Comparaison des clubs (gérant seul). Une ligne par club : la fiche
--     retenue est celle de la saison en cours, sinon la plus récente (même
--     choix que mes_clubs_sponsor) ; ROI rapporté à son montant.
-- ─────────────────────────────────────────────────────────────────────────
create function public.stats_comparaison_clubs(p_periode text, p_debut date default null, p_fin date default null)
returns table (
  sponsor_id      uuid,
  club_nom        text,
  club_avatar_url text,
  club_couleur    text,
  saison          text,
  debut           date,
  fin             date,
  ca              numeric,
  remises         numeric,
  passages        integer,
  panier_moyen    numeric,
  montant_contrat numeric,
  roi             numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_compte uuid;
  v_d      date;
  v_f      date;
  v_de     timestamptz;
  v_a      timestamptz;
  v_auj    date := public.avantages_aujourdhui();
  v_sc     text;
begin
  if auth.uid() is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;
  v_compte := public.sponsor_compte_gerant_id();
  if v_compte is null then
    raise exception using message = 'ACCES_REFUSE', detail = 'Réservé au gérant d''un compte sponsor actif.';
  end if;
  if p_periode = 'contrat' then
    raise exception using message = 'PERIODE_INVALIDE',
      detail = 'Pour comparer vos clubs, choisissez une période commune (30 jours, 6 mois, 12 mois, saison ou dates libres).';
  end if;

  select b.debut, b.fin into v_d, v_f from public.stats_bornes(p_periode, p_debut, p_fin, null, null) b;
  v_de := v_d::timestamp at time zone 'Europe/Paris';
  v_a  := (v_f + 1)::timestamp at time zone 'Europe/Paris';
  v_sc := case when extract(month from v_auj) >= 7
               then extract(year from v_auj)::int || '-' || (extract(year from v_auj)::int + 1)
               else (extract(year from v_auj)::int - 1) || '-' || extract(year from v_auj)::int end;

  return query
  with
  fiches as (
    select s.id as x_id, s.club_id as x_club, s.saison as x_saison, s.montant_contrat as x_montant,
           row_number() over (partition by s.club_id
                              order by (s.saison = v_sc) desc, s.saison desc, s.created_at desc, s.id) as x_rang
    from public.sponsors s
    where s.compte_sponsor_id = v_compte
  ),
  achats as (
    select sp.club_id as x_club,
           coalesce(sum(sp.montant), 0)          as x_ca,
           coalesce(sum(sp.remise_appliquee), 0) as x_rem,
           count(*)::int                         as x_n
    from public.sponsor_passages sp
    where sp.club_id in (select f.x_club from fiches f)
      and (sp.compte_sponsor_id = v_compte or sp.sponsor_id in (select f.x_id from fiches f))
      and sp.annule_le is null
      and sp.cree_le >= v_de
      and sp.cree_le <  v_a
    group by sp.club_id
  )
  select
    f.x_id,
    pr.club::text,
    pr.avatar_url::text,
    pr.couleur_principale::text,
    f.x_saison::text,
    v_d,
    v_f,
    coalesce(a.x_ca, 0),
    coalesce(a.x_rem, 0),
    coalesce(a.x_n, 0),
    case when a.x_n > 0 then round(a.x_ca / a.x_n, 2) end,
    f.x_montant::numeric,
    case when coalesce(f.x_montant, 0) > 0 then round(coalesce(a.x_ca, 0) / f.x_montant, 2) end
  from fiches f
  left join achats a on a.x_club = f.x_club
  left join public.profiles pr on pr.id = f.x_club
  where f.x_rang = 1
  order by coalesce(a.x_ca, 0) desc, lower(coalesce(pr.club, '')), f.x_id;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- B3. Export (CSV côté écran) : une ligne par achat, sans identité.
--     Mêmes achats que stats_partenariat, annulés compris (marqués).
--     20 000 lignes au plus.
-- ─────────────────────────────────────────────────────────────────────────
create function public.export_passages_partenariat(p_sponsor_id uuid, p_periode text,
                                                   p_debut date default null, p_fin date default null)
returns table (
  jour        date,
  heure       text,
  club_nom    text,
  entreprise  text,
  saison      text,
  montant     numeric,
  remise      numeric,
  encaisse    numeric,
  annule      boolean,
  type_remise text,
  valeur      numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_fiche   uuid;
  v_club    uuid;
  v_compte  uuid;
  v_sign    date;
  v_dfin    date;
  v_saison  text;
  v_cree    timestamptz;
  v_d       date;
  v_f       date;
  v_de      timestamptz;
  v_a       timestamptz;
begin
  select x.fiche, x.club, x.compte into v_fiche, v_club, v_compte
  from public.stats_fiche_acces(p_sponsor_id) x;

  select s.date_signature, s.date_fin, s.saison, s.created_at into v_sign, v_dfin, v_saison, v_cree
  from public.sponsors s where s.id = v_fiche;

  select b.debut, b.fin into v_d, v_f
  from public.stats_bornes(
         p_periode, p_debut, p_fin,
         coalesce(v_sign,
                  case when v_saison ~ '^[0-9]{4}-[0-9]{4}$' then make_date(left(v_saison, 4)::int, 7, 1) end,
                  (v_cree at time zone 'Europe/Paris')::date),
         v_dfin) b;
  v_de := v_d::timestamp at time zone 'Europe/Paris';
  v_a  := (v_f + 1)::timestamp at time zone 'Europe/Paris';

  return query
  select
    (sp.cree_le at time zone 'Europe/Paris')::date,
    to_char(sp.cree_le at time zone 'Europe/Paris', 'HH24:MI'),
    pr.club::text,
    s.entreprise::text,
    sp.saison::text,
    sp.montant::numeric,
    sp.remise_appliquee::numeric,
    (sp.montant - sp.remise_appliquee)::numeric,
    sp.annule_le is not null,
    o.type_remise::text,
    o.valeur::numeric
  from public.sponsor_passages sp
  left join public.sponsors s on s.id = coalesce(sp.sponsor_id, v_fiche)
  left join public.sponsor_offres_qr o on o.id = sp.offre_id
  left join public.profiles pr on pr.id = sp.club_id
  where sp.club_id = v_club
    and (sp.compte_sponsor_id = v_compte
         or sp.sponsor_id in (select f.id from public.sponsors f
                              where f.club_id = v_club
                                and (f.id = v_fiche or (v_compte is not null and f.compte_sponsor_id = v_compte))))
    and sp.cree_le >= v_de
    and sp.cree_le <  v_a
  order by sp.cree_le, sp.id
  limit 20000;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- C. Purge de fin de saison (E12), lancée par Kevin dans l'éditeur SQL.
--    Efface le lien achat-adhérent des achats faits avant le début de la
--    saison précédente (ex. : lancée en juillet 2027, efface les achats
--    d'avant le 1er juillet 2026). Les montants restent.
--    simulation = true (par défaut) : compte seulement, ne modifie rien.
--    Pas de SECURITY DEFINER : seul le propriétaire (éditeur SQL) peut la lancer.
-- ─────────────────────────────────────────────────────────────────────────
create function public.purger_liens_passages(p_simulation boolean default true)
returns table (achats_concernes integer, avant_le date, simulation boolean)
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_auj    date := public.avantages_aujourdhui();
  v_limite date;
  v_n      integer;
begin
  v_limite := make_date(extract(year from v_auj)::int - (extract(month from v_auj) < 7)::int - 1, 7, 1);

  select count(*)::int into v_n
  from public.sponsor_passages sp
  where sp.adherent_id is not null
    and sp.cree_le < (v_limite::timestamp at time zone 'Europe/Paris');

  if not coalesce(p_simulation, true) then
    -- Le QR utilisé relie aussi l'achat à la carte, donc à l'adhérent.
    delete from public.jetons_carte j
    where j.passage_id in (select sp.id from public.sponsor_passages sp
                           where sp.cree_le < (v_limite::timestamp at time zone 'Europe/Paris'));
    update public.sponsor_passages sp
       set adherent_id = null
     where sp.adherent_id is not null
       and sp.cree_le < (v_limite::timestamp at time zone 'Europe/Paris');
  end if;

  return query select v_n, v_limite, coalesce(p_simulation, true);
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- D. Droits et marqueurs.
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_f text;
begin
  foreach v_f in array array[
    'public.stats_bornes(text, date, date, date, date)',
    'public.stats_fiche_acces(uuid)',
    'public.purger_liens_passages(boolean)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', v_f);
    execute format('comment on function %s is %L', v_f, 'digital-football:espace-sponsor-etape2 (interne)');
  end loop;

  foreach v_f in array array[
    'public.stats_partenariat(uuid, text, date, date)',
    'public.stats_comparaison_clubs(text, date, date)',
    'public.export_passages_partenariat(uuid, text, date, date)'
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
  v_ok   boolean;
  v_appli text[] := array[
    'public.stats_partenariat(uuid, text, date, date)',
    'public.stats_comparaison_clubs(text, date, date)',
    'public.export_passages_partenariat(uuid, text, date, date)'];
  v_internes text[] := array[
    'public.stats_bornes(text, date, date, date, date)',
    'public.stats_fiche_acces(uuid)'];
begin
  foreach v_f in array v_appli || v_internes || array['public.purger_liens_passages(boolean)'] loop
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
    if (select prosecdef from pg_proc where oid = v_proc) <> (v_f <> 'public.purger_liens_passages(boolean)') then
      raise exception 'ARRÊT : SECURITY DEFINER inattendu sur %.', v_f;
    end if;
  end loop;

  -- Champs renvoyés : rien d'un adhérent, d'un vendeur, d'un compte, d'un QR,
  -- d'un contact.
  foreach v_f in array v_appli loop
    v_res := lower(pg_get_function_result(to_regprocedure(v_f)));
    foreach v_mot in array array['adherent_id','adherent','adherents','user_id','code_carte','date_naissance',
                                 'prenom','nom','email','photo_url','notes','acces_token','siret','testeurs','role',
                                 'carte_id','club_id','jeton','jeton_id','code_court','saisi_par','annule_par',
                                 'compte_sponsor_id','compte_id','offre_id','vendeur','heure_exacte'] loop
      if v_res ~ ('\m' || v_mot || '\M') then
        raise exception 'ARRÊT : % renverrait le champ interdit « % ».', v_f, v_mot;
      end if;
    end loop;
    if v_res ~ '\mcontact_[a-z_]+\M' then
      raise exception 'ARRÊT : % renverrait un contact.', v_f;
    end if;
  end loop;
  -- Le nombre d'adhérents n'existe que dans stats_partenariat, en tranche.
  if lower(pg_get_function_result('public.stats_comparaison_clubs(text, date, date)'::regprocedure)) ~ 'adherent'
     or lower(pg_get_function_result('public.export_passages_partenariat(uuid, text, date, date)'::regprocedure)) ~ 'adherent' then
    raise exception 'ARRÊT : la comparaison ou l''export parle d''adhérents.';
  end if;
  if (select prosrc from pg_proc where oid = 'public.stats_partenariat(uuid, text, date, date)'::regprocedure)
     !~ '\(t\.x_adh / 5\) \* 5' then
    raise exception 'ARRÊT : stats_partenariat ne range plus les adhérents par tranche de 5.';
  end if;

  -- Sans session : tout est refusé.
  foreach v_f in array array['select * from public.stats_partenariat(gen_random_uuid(), ''30j'')',
                             'select * from public.stats_comparaison_clubs(''30j'')',
                             'select * from public.export_passages_partenariat(gen_random_uuid(), ''30j'')'] loop
    v_ok := false;
    begin
      execute v_f;
    exception when others then
      v_ok := sqlerrm = 'NON_CONNECTE';
    end;
    if not v_ok then
      raise exception 'ARRÊT : « % » ne refuse pas un appel sans connexion.', v_f;
    end if;
  end loop;

  -- La purge en simulation ne modifie rien et répond.
  if (select p.simulation from public.purger_liens_passages() p) is not true then
    raise exception 'ARRÊT : purger_liens_passages() ne se lance pas en simulation par défaut.';
  end if;

  -- Tables toujours fermées.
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

  raise notice 'Bloc 5 espace sponsor étape 2 : tous les contrôles sont OK (3 fonctions appli, 2 internes, purge réservée à l''éditeur SQL).';
end $$;

commit;
