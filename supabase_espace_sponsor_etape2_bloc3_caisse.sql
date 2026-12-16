-- Espace sponsor, étape 2 — BLOC 3 : la caisse (scan, achat, annulation).
--
-- PRÉREQUIS : blocs 1 et 2 appliqués, sauvegarde Supabase faite juste avant
-- (sauvegarder.sh).
-- Source : PLAN-espace-sponsor-etape2.md, E2, E3, E8, E9 ; décisions du
-- 2026-12-16 : montant saisi = ticket AVANT remise ; au-dessus de 500 € le
-- vendeur doit confirmer ; au-dessus de 10 000 € refus.
--
-- Effets :
--   A. jetons_carte gagne passage_id (l'achat fait avec ce QR). Sert à
--      reconnaître un second envoi du même achat (réseau coupé, double
--      appui) : on renvoie l'achat déjà enregistré au lieu d'un refus ou
--      d'un doublon. La table reste fermée.
--   B. 1 fonction interne (aucun droit pour l'appli) :
--        caisse_analyser(code, appelant, compte, verrou)
--          lit le QR ou le code court et applique les contrôles E9.
--   C. 4 fonctions pour l'appli (authenticated), gérant ou vendeur d'un
--      compte sponsor actif :
--        verifier_carte(code)                    « valide · club · remise » ou refus
--        valider_passage(code, montant, confirmer) enregistre l'achat, QR consommé
--        annuler_passage(achat)                   E3 : 24 h, gérant ou vendeur qui l'a saisi
--        mes_passages_recents()                   vendeur : ses achats des 24 h ;
--                                                 gérant : ceux du compte sur 7 jours
--
-- Contrôles d'un scan (E9), dans l'ordre :
--   appelant connecté, membre d'un compte sponsor actif, fonction ouverte pour
--   lui (interrupteur ou testeur) → sinon erreur ;
--   puis code lisible, QR connu, non utilisé, non expiré, carte d'un autre que
--   l'appelant, fonction ouverte pour l'adhérent, avantages activés, 15 ans et
--   plus, toujours rattaché au club de la carte, offre en vigueur de CE compte
--   pour CE club (publiée, dans ses dates, contrat en cours, compte actif,
--   CGU, secteur), 18 ans et plus si l'offre est réservée aux majeurs.
--   Réponse en caisse : resultat + message, jamais le motif lié à la personne.
--     valide              Carte valable.
--     code_illisible      le texte saisi n'est ni un QR ni un code de 8 caractères
--     qr_expire           QR expiré ou déjà utilisé : nouveau QR à afficher
--     carte_non_valable   tout motif lié à l'adhérent (sans détail)
--     pas_d_offre         aucune offre de ce commerce en vigueur pour ce club
--
-- Remise calculée par la base : pourcentage arrondi au centime, montant fixe
-- limité au ticket, aucune = 0. À payer = ticket − remise.
--
-- Erreurs (message = code, explication dans « detail ») : NON_CONNECTE,
-- ACCES_REFUSE, FONCTION_FERMEE, MONTANT_INVALIDE, MONTANT_A_CONFIRMER,
-- PASSAGE_INCONNU, ANNULATION_EXPIREE.
--
-- Aucune fonction de l'appli ne renvoie : adherent_id, user_id, code_carte,
-- jeton, code court, date de naissance, nom d'un joueur, saisi_par, contacts
-- (contrôle en fin de script).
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
  -- Bloc 2 appliqué.
  foreach v_f in array array['public.avantages_ouverts_pour(uuid)','public.avantages_tranche_age(uuid)',
                             'public.avantages_clubs_de(uuid)','public.offre_qr_en_vigueur(uuid)',
                             'public.jeton_carte(uuid)','public.sponsor_compte_actif_id()'] loop
    if to_regprocedure(v_f) is null then
      raise exception 'ARRÊT : la fonction % est absente (bloc 2 non appliqué ?). Rien n''a été modifié.', v_f;
    end if;
  end loop;
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'sponsor_reglages' and column_name = 'testeurs') then
    raise exception 'ARRÊT : sponsor_reglages.testeurs absente (bloc 2 non appliqué ?). Rien n''a été modifié.';
  end if;
  if (select confrelid from pg_constraint where conname = 'sponsor_passages_club_id_fkey'
        and conrelid = 'public.sponsor_passages'::regclass) is distinct from 'public.profiles'::regclass then
    raise exception 'ARRÊT : sponsor_passages.club_id ne pointe pas vers profiles (bloc 2 non appliqué ?). Rien n''a été modifié.';
  end if;

  -- Bloc 3 pas encore lancé.
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'jetons_carte' and column_name = 'passage_id') then
    raise exception 'ARRÊT : jetons_carte.passage_id existe déjà (script déjà lancé ?). Rien n''a été modifié.';
  end if;
  for v_f in
    select p.oid::regprocedure::text
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('caisse_analyser','verifier_carte','valider_passage','annuler_passage','mes_passages_recents')
  loop
    raise exception 'ARRÊT : la fonction % existe déjà (script déjà lancé ?). Rien n''a été modifié.', v_f;
  end loop;

  -- Colonnes lues ou écrites.
  if (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'sponsor_passages'
        and column_name in ('id','offre_id','sponsor_id','compte_sponsor_id','club_id','saison','montant',
                            'remise_appliquee','saisi_par','cree_le','annule_le','annule_par','adherent_id')) <> 13
     or (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'jetons_carte'
           and column_name in ('id','carte_id','jeton','code_court','expire_le','utilise_le')) <> 6
     or (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'sponsors'
           and column_name in ('id','club_id','saison','entreprise','compte_sponsor_id')) <> 5
     or (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'sponsor_offres_qr'
           and column_name in ('id','sponsor_id','type_remise','valeur','conditions','reservee_majeurs','date_debut','publiee_le')) <> 8 then
    raise exception 'ARRÊT : une colonne attendue (sponsor_passages, jetons_carte, sponsors, sponsor_offres_qr) est absente. Rien n''a été modifié.';
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────
-- A. Lien QR → achat (second envoi du même achat).
-- ─────────────────────────────────────────────────────────────────────────
alter table public.jetons_carte
  add column passage_id uuid references public.sponsor_passages(id) on delete set null;
comment on column public.jetons_carte.passage_id is 'digital-football:espace-sponsor-etape2';

-- Liste « mes achats récents » d'un vendeur.
create index sponsor_passages_saisi_par on public.sponsor_passages (saisi_par, cree_le) where saisi_par is not null;

-- ─────────────────────────────────────────────────────────────────────────
-- B. Fonction interne : lire un QR et appliquer E9.
--    p_verrou = true : la ligne du QR est verrouillée jusqu'à la fin de la
--    transaction (deux caisses qui valident le même QR : la seconde attend,
--    puis voit le QR utilisé).
--    resultat : code_illisible / carte_non_valable / deja_utilise /
--               qr_expire / pas_d_offre / valide
-- ─────────────────────────────────────────────────────────────────────────
create function public.caisse_analyser(p_code text, p_appelant uuid, p_compte uuid, p_verrou boolean)
returns table (
  resultat   text,
  jeton_id   uuid,
  passage_id uuid,
  adherent   uuid,
  club       uuid,
  fiche      uuid,
  offre      uuid
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_norm    text;
  v_j       public.jetons_carte%rowtype;
  v_user    uuid;
  v_club    uuid;
  v_tranche text;
  v_fiche   uuid;
  v_offre   uuid;
begin
  v_norm := upper(regexp_replace(left(coalesce(p_code, ''), 300), '[^A-Za-z0-9]', '', 'g'));

  if v_norm ~ '^[A-HJ-NP-Z2-9]{8}$' then
    if p_verrou then
      select * into v_j from public.jetons_carte j where j.code_court = v_norm for update;
    else
      select * into v_j from public.jetons_carte j where j.code_court = v_norm;
    end if;
  elsif v_norm ~ '^[0-9A-F]{64}$' then
    if p_verrou then
      select * into v_j from public.jetons_carte j where j.jeton = lower(v_norm) for update;
    else
      select * into v_j from public.jetons_carte j where j.jeton = lower(v_norm);
    end if;
  else
    return query select 'code_illisible'::text, null::uuid, null::uuid, null::uuid, null::uuid, null::uuid, null::uuid;
    return;
  end if;

  if v_j.id is null then
    return query select 'carte_non_valable'::text, null::uuid, null::uuid, null::uuid, null::uuid, null::uuid, null::uuid;
    return;
  end if;
  if v_j.utilise_le is not null then
    return query select 'deja_utilise'::text, v_j.id, v_j.passage_id, null::uuid, null::uuid, null::uuid, null::uuid;
    return;
  end if;
  if v_j.expire_le <= now() then
    return query select 'qr_expire'::text, v_j.id, null::uuid, null::uuid, null::uuid, null::uuid, null::uuid;
    return;
  end if;

  select k.user_id, k.club_id into v_user, v_club
  from public.cartes_avantage k where k.id = v_j.carte_id;
  v_tranche := public.avantages_tranche_age(v_user);

  if v_user is null
     or v_user = p_appelant
     or not public.avantages_ouverts_pour(v_user)
     or not exists (select 1 from public.avantages_consentements c where c.user_id = v_user and c.actif)
     or v_tranche not in ('15_17','majeur')
     or not exists (select 1 from public.avantages_clubs_de(v_user) x(club_id) where x.club_id = v_club) then
    return query select 'carte_non_valable'::text, v_j.id, null::uuid, null::uuid, null::uuid, null::uuid, null::uuid;
    return;
  end if;

  -- Offre de ce compte pour ce club (plusieurs fiches possibles d'une
  -- saison à l'autre : la plus récente en vigueur).
  if not exists (select 1 from public.sponsor_offres_qr o
                 join public.sponsors s on s.id = o.sponsor_id
                 where s.club_id = v_club and s.compte_sponsor_id = p_compte
                   and public.offre_qr_en_vigueur(o.id)) then
    return query select 'pas_d_offre'::text, v_j.id, null::uuid, null::uuid, null::uuid, null::uuid, null::uuid;
    return;
  end if;

  select o.id, s.id into v_offre, v_fiche
  from public.sponsor_offres_qr o
  join public.sponsors s on s.id = o.sponsor_id
  where s.club_id = v_club and s.compte_sponsor_id = p_compte
    and public.offre_qr_en_vigueur(o.id)
    and (not o.reservee_majeurs or v_tranche = 'majeur')
  order by o.date_debut desc, o.publiee_le desc nulls last, o.id
  limit 1;

  if v_offre is null then
    -- Offre réservée aux majeurs : refus sans dire pourquoi.
    return query select 'carte_non_valable'::text, v_j.id, null::uuid, null::uuid, null::uuid, null::uuid, null::uuid;
    return;
  end if;

  return query select 'valide'::text, v_j.id, null::uuid, v_user, v_club, v_fiche, v_offre;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- C1. Caisse : vérifier une carte (ne consomme pas le QR).
-- ─────────────────────────────────────────────────────────────────────────
create function public.verifier_carte(p_code text)
returns table (
  resultat         text,
  message          text,
  club_nom         text,
  entreprise       text,
  type_remise      text,
  valeur           numeric,
  conditions       text,
  reservee_majeurs boolean
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_compte uuid;
  v_a      record;
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;
  v_compte := public.sponsor_compte_actif_id();
  if v_compte is null then
    raise exception using message = 'ACCES_REFUSE', detail = 'Votre compte sponsor n''est pas actif.';
  end if;
  if not public.avantages_ouverts_pour(v_uid) then
    raise exception using message = 'FONCTION_FERMEE', detail = 'Les avantages partenaires ne sont pas encore ouverts.';
  end if;

  select * into v_a from public.caisse_analyser(p_code, v_uid, v_compte, false);

  if v_a.resultat = 'valide' then
    return query
    select 'valide'::text, 'Carte valable.'::text,
           p.club::text, s.entreprise::text, o.type_remise, o.valeur, o.conditions, o.reservee_majeurs
    from public.sponsor_offres_qr o
    join public.sponsors s on s.id = o.sponsor_id
    left join public.profiles p on p.id = s.club_id
    where o.id = v_a.offre;
    return;
  end if;

  return query
  select case when v_a.resultat = 'deja_utilise' then 'qr_expire' else v_a.resultat end,
         case v_a.resultat
           when 'code_illisible' then 'Code illisible. Scannez à nouveau ou tapez les 8 caractères affichés sous le QR.'
           when 'qr_expire'      then 'Ce QR a expiré ou a déjà servi. Demandez au client d''afficher sa carte à nouveau.'
           when 'deja_utilise'   then 'Ce QR a expiré ou a déjà servi. Demandez au client d''afficher sa carte à nouveau.'
           when 'pas_d_offre'    then 'Aucune offre de votre commerce n''est active pour le club de cette carte.'
           else 'Carte non valable pour cette offre.'
         end,
         null::text, null::text, null::text, null::numeric, null::text, null::boolean;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- C2. Caisse : enregistrer l'achat. p_montant = ticket AVANT remise.
--     Le QR est consommé. Même QR renvoyé par le même vendeur avec le même
--     montant : l'achat déjà enregistré est renvoyé (deja_enregistre).
-- ─────────────────────────────────────────────────────────────────────────
create function public.valider_passage(p_code text, p_montant numeric, p_confirmer boolean default false)
returns table (
  resultat         text,
  message          text,
  passage_id       uuid,
  cree_le          timestamptz,
  club_nom         text,
  entreprise       text,
  type_remise      text,
  valeur           numeric,
  montant          numeric,
  remise_appliquee numeric,
  montant_a_payer  numeric,
  deja_enregistre  boolean
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := auth.uid();
  v_compte   uuid;
  v_a        record;
  v_o        public.sponsor_offres_qr%rowtype;
  v_saison   text;
  v_remise   numeric(10,2);
  v_pid      uuid;
  v_le       timestamptz;
  v_seuil    constant numeric := 500;
  v_plafond  constant numeric := 10000;
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;
  v_compte := public.sponsor_compte_actif_id();
  if v_compte is null then
    raise exception using message = 'ACCES_REFUSE', detail = 'Votre compte sponsor n''est pas actif.';
  end if;
  if not public.avantages_ouverts_pour(v_uid) then
    raise exception using message = 'FONCTION_FERMEE', detail = 'Les avantages partenaires ne sont pas encore ouverts.';
  end if;

  select * into v_a from public.caisse_analyser(p_code, v_uid, v_compte, true);

  -- Second envoi du même achat par le même vendeur : on renvoie l'achat.
  if v_a.resultat = 'deja_utilise' and v_a.passage_id is not null then
    return query
    select 'valide'::text, 'Achat déjà enregistré.'::text,
           sp.id, sp.cree_le, p.club::text, s.entreprise::text, o.type_remise, o.valeur,
           sp.montant, sp.remise_appliquee, sp.montant - sp.remise_appliquee, true
    from public.sponsor_passages sp
    left join public.sponsor_offres_qr o on o.id = sp.offre_id
    left join public.sponsors s on s.id = sp.sponsor_id
    left join public.profiles p on p.id = sp.club_id
    where sp.id = v_a.passage_id
      and sp.saisi_par = v_uid
      and sp.compte_sponsor_id = v_compte
      and sp.montant = p_montant
      and sp.annule_le is null;
    if found then
      return;
    end if;
  end if;

  if v_a.resultat <> 'valide' then
    return query
    select case when v_a.resultat = 'deja_utilise' then 'qr_expire' else v_a.resultat end,
           case v_a.resultat
             when 'code_illisible' then 'Code illisible. Scannez à nouveau ou tapez les 8 caractères affichés sous le QR.'
             when 'qr_expire'      then 'Ce QR a expiré ou a déjà servi. Demandez au client d''afficher sa carte à nouveau.'
             when 'deja_utilise'   then 'Ce QR a expiré ou a déjà servi. Demandez au client d''afficher sa carte à nouveau.'
             when 'pas_d_offre'    then 'Aucune offre de votre commerce n''est active pour le club de cette carte.'
             else 'Carte non valable pour cette offre.'
           end,
           null::uuid, null::timestamptz, null::text, null::text, null::text, null::numeric,
           null::numeric, null::numeric, null::numeric, false;
    return;
  end if;

  -- Montant (après la carte : on ne fait pas confirmer un montant pour une
  -- carte refusée). Le QR n'est pas consommé tant que l'achat n'est pas fait.
  if p_montant is null or p_montant <= 0 or p_montant > v_plafond or p_montant <> round(p_montant, 2) then
    raise exception using message = 'MONTANT_INVALIDE',
      detail = 'Le montant doit être compris entre 0,01 € et 10 000 €, avec au plus deux décimales.';
  end if;
  if p_montant > v_seuil and not coalesce(p_confirmer, false) then
    raise exception using message = 'MONTANT_A_CONFIRMER',
      detail = 'Montant de plus de 500 € : vérifiez-le, puis confirmez.';
  end if;

  select * into v_o from public.sponsor_offres_qr o where o.id = v_a.offre;
  select s.saison into v_saison from public.sponsors s where s.id = v_a.fiche;
  v_remise := case v_o.type_remise
                when 'pourcentage' then round(p_montant * v_o.valeur / 100, 2)
                when 'montant'     then least(v_o.valeur, p_montant)
                else 0
              end;

  insert into public.sponsor_passages as sp
    (offre_id, sponsor_id, compte_sponsor_id, club_id, saison, montant, remise_appliquee, saisi_par, adherent_id)
  values
    (v_o.id, v_a.fiche, v_compte, v_a.club, v_saison, p_montant, v_remise, v_uid, v_a.adherent)
  returning sp.id, sp.cree_le into v_pid, v_le;

  update public.jetons_carte j
     set utilise_le = now(), passage_id = v_pid
   where j.id = v_a.jeton_id;

  return query
  select 'valide'::text, 'Achat enregistré.'::text,
         v_pid, v_le, p.club::text, s.entreprise::text, v_o.type_remise, v_o.valeur,
         p_montant, v_remise, p_montant - v_remise, false
  from public.sponsors s
  left join public.profiles p on p.id = s.club_id
  where s.id = v_a.fiche;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- C3. Caisse : annuler un achat (E3). Dans les 24 h, par le gérant du
--     compte ou par le vendeur qui l'a saisi. L'achat reste tracé
--     (annule_le) et sort des chiffres. Déjà annulé : sans effet.
--     Pas de verrou d'interrupteur : une erreur se corrige toujours.
-- ─────────────────────────────────────────────────────────────────────────
create function public.annuler_passage(p_passage_id uuid)
returns table (passage_id uuid, annule_le timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_compte uuid;
  v_p      public.sponsor_passages%rowtype;
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;
  v_compte := public.sponsor_compte_actif_id();
  if v_compte is null then
    raise exception using message = 'ACCES_REFUSE', detail = 'Votre compte sponsor n''est pas actif.';
  end if;

  select * into v_p from public.sponsor_passages sp
   where sp.id = p_passage_id and sp.compte_sponsor_id = v_compte
   for update;
  if v_p.id is null then
    raise exception using message = 'PASSAGE_INCONNU', detail = 'Cet achat est introuvable.';
  end if;
  if v_p.saisi_par is distinct from v_uid
     and not exists (select 1 from public.sponsor_membres_compte m
                     where m.user_id = v_uid and m.compte_id = v_compte and m.role = 'gerant') then
    raise exception using message = 'ACCES_REFUSE',
      detail = 'Seuls le gérant et le vendeur qui a saisi l''achat peuvent l''annuler.';
  end if;
  if v_p.annule_le is not null then
    return query select v_p.id, v_p.annule_le;
    return;
  end if;
  if v_p.cree_le < now() - interval '24 hours' then
    raise exception using message = 'ANNULATION_EXPIREE',
      detail = 'Un achat ne peut plus être annulé après 24 heures.';
  end if;

  update public.sponsor_passages sp
     set annule_le = now(), annule_par = v_uid
   where sp.id = v_p.id;
  return query select v_p.id, now();
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- C4. Caisse : achats récents. Vendeur : les siens des dernières 24 h.
--     Gérant : tous ceux du compte sur 7 jours. 200 lignes au plus, du plus
--     récent au plus ancien. Aucun total (E2 : le vendeur ne voit pas les
--     montants cumulés).
-- ─────────────────────────────────────────────────────────────────────────
create function public.mes_passages_recents()
returns table (
  passage_id       uuid,
  cree_le          timestamptz,
  club_nom         text,
  montant          numeric,
  remise_appliquee numeric,
  montant_a_payer  numeric,
  annule_le        timestamptz,
  annulable        boolean,
  saisi_par_moi    boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_compte  uuid;
  v_gerant  boolean;
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;
  v_compte := public.sponsor_compte_actif_id();
  if v_compte is null then
    raise exception using message = 'ACCES_REFUSE', detail = 'Votre compte sponsor n''est pas actif.';
  end if;
  v_gerant := exists (select 1 from public.sponsor_membres_compte m
                      where m.user_id = v_uid and m.compte_id = v_compte and m.role = 'gerant');

  return query
  select sp.id, sp.cree_le, p.club::text, sp.montant, sp.remise_appliquee,
         sp.montant - sp.remise_appliquee, sp.annule_le,
         (sp.annule_le is null and sp.cree_le >= now() - interval '24 hours'
          and (v_gerant or sp.saisi_par = v_uid)),
         (sp.saisi_par = v_uid)
  from public.sponsor_passages sp
  left join public.profiles p on p.id = sp.club_id
  where sp.compte_sponsor_id = v_compte
    and case when v_gerant then sp.cree_le >= now() - interval '7 days'
             else sp.saisi_par = v_uid and sp.cree_le >= now() - interval '24 hours' end
  order by sp.cree_le desc, sp.id
  limit 200;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- D. Droits et marqueurs.
-- ─────────────────────────────────────────────────────────────────────────
revoke all on function public.caisse_analyser(text, uuid, uuid, boolean) from public, anon, authenticated;
comment on function public.caisse_analyser(text, uuid, uuid, boolean) is 'digital-football:espace-sponsor-etape2 (interne)';

do $$
declare
  v_f text;
begin
  foreach v_f in array array[
    'public.verifier_carte(text)',
    'public.valider_passage(text, numeric, boolean)',
    'public.annuler_passage(uuid)',
    'public.mes_passages_recents()'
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
    'public.verifier_carte(text)',
    'public.valider_passage(text, numeric, boolean)',
    'public.annuler_passage(uuid)',
    'public.mes_passages_recents()'];
begin
  foreach v_f in array v_appli || array['public.caisse_analyser(text, uuid, uuid, boolean)'] loop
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
    if not (select prosecdef from pg_proc where oid = v_proc) then
      raise exception 'ARRÊT : % n''est pas SECURITY DEFINER.', v_f;
    end if;
  end loop;

  -- Champs renvoyés par les fonctions de l'appli.
  foreach v_f in array v_appli loop
    v_res := lower(pg_get_function_result(to_regprocedure(v_f)));
    foreach v_mot in array array['adherent_id','adherent','user_id','code_carte','date_naissance','prenom','nom',
                                 'photo_url','notes','acces_token','siret','email','testeurs','role','carte_id',
                                 'club_id','jeton','jeton_id','code_court','saisi_par','annule_par','compte_sponsor_id'] loop
      if v_res ~ ('\m' || v_mot || '\M') then
        raise exception 'ARRÊT : % renverrait le champ interdit « % ».', v_f, v_mot;
      end if;
    end loop;
    if v_res ~ '\mcontact_[a-z_]+\M' then
      raise exception 'ARRÊT : % renverrait un contact.', v_f;
    end if;
  end loop;

  -- Sans session : tout est refusé.
  foreach v_f in array array['select public.verifier_carte(''ABCDEFGH'')',
                             'select public.valider_passage(''ABCDEFGH'', 10, false)',
                             'select public.annuler_passage(gen_random_uuid())',
                             'select public.mes_passages_recents()'] loop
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

  -- Colonne ajoutée, marquée.
  if coalesce(col_description('public.jetons_carte'::regclass,
       (select attnum from pg_attribute where attrelid = 'public.jetons_carte'::regclass and attname = 'passage_id')), '')
     <> 'digital-football:espace-sponsor-etape2' then
    raise exception 'ARRÊT : jetons_carte.passage_id absente ou sans marqueur.';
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

  raise notice 'Bloc 3 espace sponsor étape 2 : tous les contrôles sont OK (4 fonctions appli, 1 interne).';
end $$;

commit;
