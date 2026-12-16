-- Espace sponsor, étape 1 — BLOC 3 : lecture côté sponsor et confirmation du contrat (3 fonctions).
--
-- PRÉREQUIS : blocs 1 et 2 appliqués
--   (supabase_espace_sponsor_etape1_bloc1_schema.sql,
--    supabase_espace_sponsor_etape1_bloc2_comptes_invitations.sql).
-- Source : PLAN-espace-sponsor-etape1.md, sections 1 (D1 à D4), 4 et 5.
--
-- Effets : uniquement des CRÉATIONS de fonctions. Aucune table, aucune
-- colonne, aucune donnée, aucune policy n'est modifiée.
--
--   mes_clubs_sponsor()                         une ligne par club ; vide si le compte n'est pas actif
--   fiche_club_sponsor(fiche)                   le contrat d'une fiche rattachée à son compte actif
--   confirmer_contrat_sponsor(fiche, version)   « Je confirme les termes » de cette version
--
-- Règles reprises du plan :
--   D1 statut du contrat : termine     = date_fin passée
--                          a_renouveler = date_fin dans les 60 jours, ou demande de renouvellement faite
--                          actif        = tout le reste (sans date_fin : actif)
--   D2 versé = somme des versements saisis par le club (montants numériques,
--      même lecture que l'écran du club) ; reste dû = max(0, montant − versé).
--   D4 une carte par club : la fiche de la saison en cours (bascule au
--      1er juillet, comme discipline_saison), sinon la plus récente ; les
--      autres saisons rattachées sont listées dans autres_saisons.
--
-- Erreurs (message = CODE, explication en français dans « detail ») :
--   NON_CONNECTE, PAS_DE_COMPTE_SPONSOR, COMPTE_EN_ATTENTE, COMPTE_REFUSE,
--   ACCES_REFUSE, CONTRAT_MODIFIE.
--
-- Aucune fonction ne renvoie : notes, contacts du club, acces_token, club_id,
-- afficher_bandeau, lien_url, role, jeton, e-mail invité (contrôle en fin de script).
--
-- Toutes les fonctions : SECURITY DEFINER, search_path vide, marqueur
-- « digital-football:espace-sponsor-etape1 », exécution retirée à public et
-- anon, accordée à authenticated.
--
-- Garde-fous : une seule transaction. Contrôles d'entrée (blocs 1 et 2 en
-- place, aucune fonction du même nom) et de sortie. Si un contrôle échoue,
-- rien n'est créé (message « ARRÊT : … »).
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
  -- Bloc 1 appliqué.
  if to_regclass('public.comptes_sponsors') is null
     or to_regclass('public.sponsor_membres_compte') is null
     or to_regclass('public.niveaux_partenariat') is null
     or (select count(*) from information_schema.columns
         where table_schema = 'public' and table_name = 'sponsors'
           and column_name in ('compte_sponsor_id','contrat_confirme_le','contrat_version')) <> 3 then
    raise exception 'ARRÊT : le bloc 1 n''est pas en place. Rien n''a été modifié.';
  end if;
  if not exists (select 1 from pg_trigger where tgrelid = 'public.sponsors'::regclass
                 and tgname = 'sponsors_contrat_version' and tgenabled = 'O') then
    raise exception 'ARRÊT : le déclencheur de version du bloc 1 est absent. Rien n''a été modifié.';
  end if;

  -- Bloc 2 appliqué (fonction réutilisée ici).
  if to_regprocedure('public.sponsor_compte_actif_id()') is null
     or coalesce(obj_description(to_regprocedure('public.sponsor_compte_actif_id()'), 'pg_proc'), '')
          not like 'digital-football:espace-sponsor-etape1%'
     or to_regprocedure('public.accepter_invitation_sponsor(uuid)') is null then
    raise exception 'ARRÊT : le bloc 2 n''est pas en place. Lancer d''abord le bloc 2. Rien n''a été modifié.';
  end if;

  -- Colonnes lues.
  if (select count(*) from information_schema.columns
      where table_schema = 'public' and table_name = 'sponsors'
        and column_name in ('saison','entreprise','date_signature','date_fin','montant_contrat','paiements',
                            'documents','contreparties_suivi','niveau_id','demande_renouvellement','created_at')) <> 11
     or (select count(*) from information_schema.columns
         where table_schema = 'public' and table_name = 'niveaux_partenariat'
           and column_name in ('id','nom','couleur','contreparties')) <> 4
     or (select count(*) from information_schema.columns
         where table_schema = 'public' and table_name = 'profiles'
           and column_name in ('club','avatar_url','couleur_principale')) <> 3 then
    raise exception 'ARRÊT : une colonne attendue (sponsors, niveaux_partenariat ou profiles) est absente. Rien n''a été modifié.';
  end if;

  -- Aucune fonction du même nom (quelle que soit sa signature).
  for v_f in
    select p.oid::regprocedure::text
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('mes_clubs_sponsor','fiche_club_sponsor','confirmer_contrat_sponsor')
  loop
    raise exception 'ARRÊT : la fonction % existe déjà (script déjà lancé ?). Rien n''a été modifié.', v_f;
  end loop;
end $$;

-- ─────────────────────────────────────────────────────────────────────────
-- 1. « Mes clubs » : une ligne par club dont au moins une fiche est
--    rattachée au compte ACTIF de l'appelant. Compte absent, en attente ou
--    refusé : aucune ligne.
--    Fiche affichée : saison en cours, sinon la plus récente.
-- ─────────────────────────────────────────────────────────────────────────
create function public.mes_clubs_sponsor()
returns table (
  sponsor_id          uuid,
  entreprise          text,
  saison              text,
  club_nom            text,
  club_avatar_url     text,
  club_couleur        text,
  date_fin            date,
  statut_contrat      text,
  contrat_a_confirmer boolean,
  autres_saisons      jsonb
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
  saison_courante as (
    select case
      when extract(month from current_date) >= 7
        then extract(year from current_date)::int || '-' || (extract(year from current_date)::int + 1)
      else (extract(year from current_date)::int - 1) || '-' || extract(year from current_date)::int
    end as s
  ),
  fiches as (
    select s.*,
           row_number() over (
             partition by s.club_id
             order by (s.saison = sc.s) desc, s.saison desc, s.created_at desc, s.id
           ) as rang
    from public.sponsors s
    cross join moi
    cross join saison_courante sc
    where moi.compte_id is not null
      and s.compte_sponsor_id = moi.compte_id
  )
  select
    f.id,
    f.entreprise::text,
    f.saison::text,
    p.club::text,
    p.avatar_url::text,
    p.couleur_principale::text,
    f.date_fin,
    case
      when f.date_fin is not null and f.date_fin < current_date then 'termine'
      when coalesce(f.demande_renouvellement, false)
           or (f.date_fin is not null and f.date_fin <= current_date + 60) then 'a_renouveler'
      else 'actif'
    end,
    (f.contrat_confirme_le is null),
    coalesce((
      select jsonb_agg(jsonb_build_object('sponsor_id', o.id, 'saison', o.saison)
                       order by o.saison desc, o.created_at desc)
      from fiches o
      where o.club_id = f.club_id and o.rang > 1
    ), '[]'::jsonb)
  from fiches f
  left join public.profiles p on p.id = f.club_id
  where f.rang = 1
  order by lower(coalesce(p.club, '')), f.saison desc
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- 2. Fiche d'un club côté sponsor : une ligne seulement si la fiche est
--    rattachée au compte ACTIF de l'appelant (sinon aucune ligne, sans
--    dire pourquoi : une fiche inconnue et la fiche d'un autre sponsor
--    donnent la même réponse).
--    Les listes jsonb ne gardent que les clés utiles (même filtre que le
--    portail partenaire) : rien d'autre saisi par le club ne sort.
-- ─────────────────────────────────────────────────────────────────────────
create function public.fiche_club_sponsor(p_sponsor_id uuid)
returns table (
  sponsor_id             uuid,
  entreprise             text,
  saison                 text,
  club_nom               text,
  club_avatar_url        text,
  club_couleur           text,
  date_signature         date,
  date_fin               date,
  montant_contrat        numeric,
  paiements              jsonb,
  total_verse            numeric,
  reste_du               numeric,
  documents              jsonb,
  niveau_nom             text,
  niveau_couleur         text,
  niveau_contreparties   jsonb,
  privileges             jsonb,
  statut_contrat         text,
  demande_renouvellement boolean,
  contrat_version        integer,
  contrat_confirme_le    timestamptz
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
    select s.*,
           case when jsonb_typeof(to_jsonb(s.paiements)) = 'array'
                then to_jsonb(s.paiements) else '[]'::jsonb end as pay,
           case when jsonb_typeof(to_jsonb(s.contreparties_suivi)) = 'array'
                then to_jsonb(s.contreparties_suivi) else '[]'::jsonb end as cps,
           case when jsonb_typeof(to_jsonb(s.documents)) = 'array'
                then to_jsonb(s.documents) else '[]'::jsonb end as docs
    from public.sponsors s
    cross join moi
    where p_sponsor_id is not null
      and moi.compte_id is not null
      and s.id = p_sponsor_id
      and s.compte_sponsor_id = moi.compte_id
  ),
  verse as (
    -- Même lecture que l'écran du club (Number(montant) || 0) : nombre, ou
    -- texte qui est un nombre écrit avec un point ; tout le reste compte 0.
    select coalesce(sum(
             case
               when jsonb_typeof(e.v -> 'montant') = 'number' then (e.v ->> 'montant')::numeric
               when jsonb_typeof(e.v -> 'montant') = 'string'
                    and btrim(e.v ->> 'montant') ~ '^-?[0-9]+(\.[0-9]+)?$' then btrim(e.v ->> 'montant')::numeric
               else 0
             end), 0) as total
    from f, jsonb_array_elements(f.pay) e(v)
    where jsonb_typeof(e.v) = 'object'
  )
  select
    f.id,
    f.entreprise::text,
    f.saison::text,
    p.club::text,
    p.avatar_url::text,
    p.couleur_principale::text,
    f.date_signature,
    f.date_fin,
    f.montant_contrat::numeric,
    coalesce((
      select jsonb_agg(jsonb_build_object('date', e.v -> 'date', 'mode', e.v -> 'mode', 'montant', e.v -> 'montant')
                       order by e.n)
      from jsonb_array_elements(f.pay) with ordinality e(v, n)
      where jsonb_typeof(e.v) = 'object'
    ), '[]'::jsonb),
    verse.total,
    greatest(0, coalesce(f.montant_contrat, 0) - verse.total),
    coalesce((
      select jsonb_agg(jsonb_build_object('label', e.v -> 'label', 'url', e.v -> 'url') order by e.n)
      from jsonb_array_elements(f.docs) with ordinality e(v, n)
      where jsonb_typeof(e.v) = 'object'
    ), '[]'::jsonb),
    n.nom::text,
    n.couleur::text,
    to_jsonb(coalesce(n.contreparties, '{}'::text[])),
    coalesce((
      select jsonb_agg(jsonb_build_object('id', e.v -> 'id', 'label', e.v -> 'label', 'echeance', e.v -> 'echeance',
                                          'statut', e.v -> 'statut', 'preuve_url', e.v -> 'preuve_url')
                       order by e.n)
      from jsonb_array_elements(f.cps) with ordinality e(v, n)
      where jsonb_typeof(e.v) = 'object'
    ), '[]'::jsonb),
    case
      when f.date_fin is not null and f.date_fin < current_date then 'termine'
      when coalesce(f.demande_renouvellement, false)
           or (f.date_fin is not null and f.date_fin <= current_date + 60) then 'a_renouveler'
      else 'actif'
    end,
    coalesce(f.demande_renouvellement, false),
    f.contrat_version,
    f.contrat_confirme_le
  from f
  cross join verse
  left join public.profiles p on p.id = f.club_id
  left join public.niveaux_partenariat n on n.id = f.niveau_id and n.club_id = f.club_id
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- 3. « Je confirme les termes » pour la version que le sponsor a lue.
--    Refus CONTRAT_MODIFIE si le club a changé le contrat entre-temps
--    (p_version ≠ version actuelle). Sans effet si cette version est déjà
--    confirmée (renvoie la date de la première confirmation).
--    Le déclencheur du bloc 1 ne change pas la version quand seule la
--    confirmation change.
-- ─────────────────────────────────────────────────────────────────────────
create function public.confirmer_contrat_sponsor(p_sponsor_id uuid, p_version integer)
returns table (contrat_version integer, contrat_confirme_le timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := auth.uid();
  v_compte    uuid;
  v_cstatut   text;
  v_version   integer;
  v_confirme  timestamptz;
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;

  select c.id, c.statut into v_compte, v_cstatut
  from public.sponsor_membres_compte m
  join public.comptes_sponsors c on c.id = m.compte_id
  where m.user_id = v_uid;
  if not found then
    raise exception using message = 'PAS_DE_COMPTE_SPONSOR', detail = 'Vous n''avez pas de compte sponsor.';
  end if;
  if v_cstatut = 'en_attente_validation' then
    raise exception using message = 'COMPTE_EN_ATTENTE', detail = 'Votre compte est en cours de validation.';
  elsif v_cstatut <> 'actif' then
    raise exception using message = 'COMPTE_REFUSE', detail = 'Votre compte sponsor n''a pas été validé.';
  end if;

  select s.contrat_version, s.contrat_confirme_le into v_version, v_confirme
  from public.sponsors s
  where p_sponsor_id is not null
    and s.id = p_sponsor_id
    and s.compte_sponsor_id = v_compte
  for update;
  if not found then
    raise exception using message = 'ACCES_REFUSE', detail = 'Ce contrat n''est pas rattaché à votre compte.';
  end if;

  if p_version is null or p_version <> v_version then
    raise exception using message = 'CONTRAT_MODIFIE',
      detail = 'Le club a modifié ce contrat depuis que vous l''avez ouvert. Relisez la nouvelle version avant de confirmer.';
  end if;

  if v_confirme is null then
    update public.sponsors s
       set contrat_confirme_le = now()
     where s.id = p_sponsor_id
    returning s.contrat_version, s.contrat_confirme_le into v_version, v_confirme;
  end if;

  return query select v_version, v_confirme;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- 4. Droits et marqueurs.
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_f text;
begin
  foreach v_f in array array[
    'public.mes_clubs_sponsor()',
    'public.fiche_club_sponsor(uuid)',
    'public.confirmer_contrat_sponsor(uuid, integer)'
  ] loop
    execute format('revoke all on function %s from public, anon', v_f);
    execute format('grant execute on function %s to authenticated', v_f);
  end loop;
end $$;

comment on function public.mes_clubs_sponsor() is
  'digital-football:espace-sponsor-etape1 — sponsor : une ligne par club rattaché (compte actif seulement)';
comment on function public.fiche_club_sponsor(uuid) is
  'digital-football:espace-sponsor-etape1 — sponsor : contrat, versements, documents et privilèges d''une fiche rattachée';
comment on function public.confirmer_contrat_sponsor(uuid, integer) is
  'digital-football:espace-sponsor-etape1 — sponsor : confirme les termes de la version lue (CONTRAT_MODIFIE sinon)';

-- ─────────────────────────────────────────────────────────────────────────
-- 5. Contrôles finaux (tout est annulé si l'un échoue).
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_f    text;
  v_proc regprocedure;
  v_res  text;
  v_mot  text;
  v_code text;
begin
  foreach v_f in array array[
    'public.mes_clubs_sponsor()',
    'public.fiche_club_sponsor(uuid)',
    'public.confirmer_contrat_sponsor(uuid, integer)'
  ] loop
    v_proc := to_regprocedure(v_f);
    if v_proc is null then
      raise exception 'ARRÊT : fonction % absente.', v_f;
    end if;
    -- Droits d'exécution.
    if has_function_privilege('anon', v_proc, 'EXECUTE') then
      raise exception 'ARRÊT : anon peut exécuter %.', v_f;
    end if;
    if exists (select 1 from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
               where p.oid = v_proc and a.grantee = 0 and a.privilege_type = 'EXECUTE') then
      raise exception 'ARRÊT : public peut exécuter %.', v_f;
    end if;
    if not has_function_privilege('authenticated', v_proc, 'EXECUTE') then
      raise exception 'ARRÊT : authenticated ne peut pas exécuter %.', v_f;
    end if;
    -- search_path vide, marqueur, SECURITY DEFINER.
    if not exists (select 1 from pg_proc p where p.oid = v_proc
                   and p.proconfig @> array['search_path=""']) then
      raise exception 'ARRÊT : search_path non vide pour %.', v_f;
    end if;
    if coalesce(obj_description(v_proc, 'pg_proc'), '') not like 'digital-football:espace-sponsor-etape1%' then
      raise exception 'ARRÊT : marqueur absent sur %.', v_f;
    end if;
    if not (select prosecdef from pg_proc where oid = v_proc) then
      raise exception 'ARRÊT : % n''est pas SECURITY DEFINER.', v_f;
    end if;

    -- Champs renvoyés : ces 3 fonctions sont toutes côté sponsor.
    v_res := lower(pg_get_function_result(v_proc));
    foreach v_mot in array array['notes','acces_token','club_id','afficher_bandeau','lien_url',
                                 'role','jeton','email_invite','email','compte_sponsor_id'] loop
      if v_res ~ ('\m' || v_mot || '\M') then
        raise exception 'ARRÊT : % renverrait le champ interdit « % ».', v_f, v_mot;
      end if;
    end loop;
    if v_res ~ '\mcontact_[a-z_]+\M' then
      raise exception 'ARRÊT : % renverrait un contact.', v_f;
    end if;
  end loop;

  -- Les listes jsonb ne contiennent que les clés prévues (aucune autre clé
  -- saisie par le club ne peut sortir).
  if (select prosrc from pg_proc where oid = 'public.fiche_club_sponsor(uuid)'::regprocedure)
       ~ '\m(notes|acces_token|contact_[a-z_]+|lien_url|afficher_bandeau)\M' then
    raise exception 'ARRÊT : fiche_club_sponsor lit un champ privé de la fiche.';
  end if;

  -- Sans session : rien n'est renvoyé, la confirmation est refusée.
  if exists (select 1 from public.mes_clubs_sponsor())
     or exists (select 1 from public.fiche_club_sponsor(gen_random_uuid()))
     or exists (select 1 from public.fiche_club_sponsor(null)) then
    raise exception 'ARRÊT : une fonction de lecture renvoie des données sans utilisateur connecté.';
  end if;
  begin
    perform public.confirmer_contrat_sponsor(gen_random_uuid(), 1);
    v_code := 'aucune erreur';
  exception when others then
    v_code := sqlerrm;
  end;
  if v_code <> 'NON_CONNECTE' then
    raise exception 'ARRÊT : confirmer_contrat_sponsor sans session répond « % » au lieu de NON_CONNECTE.', v_code;
  end if;

  -- Tables toujours fermées, policies de sponsors inchangées.
  if has_table_privilege('authenticated', 'public.comptes_sponsors', 'SELECT')
     or has_table_privilege('authenticated', 'public.sponsor_invitations', 'SELECT')
     or has_table_privilege('authenticated', 'public.sponsor_membres_compte', 'SELECT')
     or exists (select 1 from pg_policies where schemaname = 'public'
                and tablename in ('comptes_sponsors','sponsor_membres_compte','sponsor_invitations'))
     or (select count(*) from pg_policies where schemaname = 'public' and tablename = 'sponsors') <> 7 then
    raise exception 'ARRÊT : les droits des tables ont changé de façon inattendue.';
  end if;

  raise notice 'Bloc 3 espace sponsor : tous les contrôles sont OK (3 fonctions).';
end $$;

commit;
