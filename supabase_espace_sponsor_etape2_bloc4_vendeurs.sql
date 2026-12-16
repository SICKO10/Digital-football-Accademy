-- Espace sponsor, étape 2 — BLOC 4 : les vendeurs (invitation, acceptation,
-- retrait, liste) et l'étape 1 réservée au gérant.
--
-- PRÉREQUIS : blocs 1, 2 et 3 appliqués, sauvegarde Supabase faite juste avant
-- (sauvegarder.sh).
-- Source : PLAN-espace-sponsor-etape2.md, E2 et E13.
--
-- Effets :
--   A. 1 fonction interne (aucun droit pour l'appli) :
--        sponsor_compte_gerant_id()   compte actif dont l'appelant est le gérant, sinon null
--   B. Étape 1 réservée au gérant (E2 : le vendeur ne voit jamais les contrats).
--      Seule la vérification du rôle change, le reste du code est recopié à
--      l'identique (contrôlé à l'entrée par empreinte) :
--        mes_clubs_sponsor, fiche_club_sponsor   vendeur : aucune ligne
--        confirmer_contrat_sponsor               vendeur : RESERVE_GERANT
--        accepter_invitation_sponsor             vendeur : RESERVE_GERANT
--        mon_compte_sponsor                      vendeur : SIRET, adresse, contacts masqués
--   C. 6 fonctions pour l'appli (authenticated) :
--        inviter_vendeur(email)                  gérant : lien de 14 jours
--        apercu_invitation_vendeur(jeton)        tout connecté qui a le lien
--        accepter_invitation_vendeur(jeton)      le vendeur invité
--        annuler_invitation_vendeur(invitation)  gérant
--        retirer_vendeur(membre)                 gérant : effet immédiat sur la caisse
--        lister_vendeurs()                       gérant : vendeurs et invitations en cours
--
-- Règles :
--   - Le lien est lié à l'e-mail saisi par le gérant : il ne s'accepte qu'avec
--     un compte Digital Football de type sponsor, ouvert avec CETTE adresse,
--     adresse confirmée. Un lien transféré à quelqu'un d'autre ne sert à rien.
--   - Un utilisateur n'appartient qu'à un compte sponsor (déjà garanti par la
--     table) : un gérant ne peut pas devenir vendeur ailleurs.
--   - 20 vendeurs et invitations en cours au plus par compte.
--   - Réinviter la même adresse annule le lien précédent.
--   - Retirer un vendeur supprime son appartenance : il ne scanne plus rien,
--     tout de suite. Ses achats restent (montants et chiffres inchangés).
--   - Compte sponsor non actif : le gérant ne gère plus ses vendeurs, les
--     vendeurs ne scannent rien (déjà le cas au bloc 3).
--
-- Erreurs (message = code, explication dans « detail ») : NON_CONNECTE,
-- ACCES_REFUSE, RESERVE_GERANT, EMAIL_INVALIDE, DEJA_MEMBRE, LIMITE_VENDEURS,
-- INVITATION_INCONNUE, INVITATION_UTILISEE, INVITATION_ANNULEE,
-- INVITATION_EXPIREE, PAS_UN_COMPTE_SPONSOR, ADRESSE_DIFFERENTE,
-- EMAIL_NON_CONFIRME, COMPTE_INACTIF, VENDEUR_INCONNU.
--
-- Données : seule lister_vendeurs renvoie un nom et une adresse e-mail, ceux
-- des vendeurs du gérant qui appelle (il les a lui-même saisis). Aucune
-- fonction ne renvoie user_id, SIRET, contacts, ni rien d'un adhérent.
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
  v_m text;
begin
  -- Bloc 3 appliqué.
  foreach v_f in array array['public.verifier_carte(text)','public.valider_passage(text, numeric, boolean)',
                             'public.annuler_passage(uuid)','public.mes_passages_recents()',
                             'public.sponsor_compte_actif_id()'] loop
    if to_regprocedure(v_f) is null then
      raise exception 'ARRÊT : la fonction % est absente (bloc 3 non appliqué ?). Rien n''a été modifié.', v_f;
    end if;
  end loop;
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'jetons_carte' and column_name = 'passage_id') then
    raise exception 'ARRÊT : jetons_carte.passage_id absente (bloc 3 non appliqué ?). Rien n''a été modifié.';
  end if;

  -- Bloc 4 pas encore lancé.
  for v_f in
    select p.oid::regprocedure::text
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('sponsor_compte_gerant_id','inviter_vendeur','apercu_invitation_vendeur',
                        'accepter_invitation_vendeur','annuler_invitation_vendeur','retirer_vendeur','lister_vendeurs')
  loop
    raise exception 'ARRÊT : la fonction % existe déjà (script déjà lancé ?). Rien n''a été modifié.', v_f;
  end loop;

  -- Fonctions de l'étape 1 identiques à celles relues le 2026-12-16
  -- (sinon le code recopié plus bas écraserait une modification récente).
  for v_f, v_m in
    select * from (values
      ('public.mes_clubs_sponsor()',                              '6e6526c50b8e1ab5af83aa33d1527794'),
      ('public.fiche_club_sponsor(uuid)',                         '643254cd5bed504944b12c6d25e94ef7'),
      ('public.confirmer_contrat_sponsor(uuid, integer)',         '0cc203750977b0996aad224b170a7897'),
      ('public.accepter_invitation_sponsor(uuid)',                'ddf4ab7bae6f1e3f9cad53fbc380b7c3'),
      ('public.mon_compte_sponsor()',                             '8ea22d7c6cd1f5a8cca561856de310db')) x(f, m)
  loop
    if to_regprocedure(v_f) is null then
      raise exception 'ARRÊT : la fonction % de l''étape 1 est absente. Rien n''a été modifié.', v_f;
    end if;
    if (select md5(prosrc) from pg_proc where oid = to_regprocedure(v_f)) <> v_m then
      raise exception 'ARRÊT : la fonction % a changé depuis le 2026-12-16. Rien n''a été modifié.', v_f;
    end if;
  end loop;

  -- Tables et colonnes utilisées.
  if (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'sponsor_invitations_vendeurs'
        and column_name in ('id','compte_sponsor_id','email','jeton','statut','created_at','expire_le','cree_par',
                            'acceptee_le','acceptee_par')) <> 10
     or (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'sponsor_membres_compte'
           and column_name in ('id','compte_id','user_id','role','created_at')) <> 5
     or (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'profiles'
           and column_name in ('id','plan','prenom','nom')) <> 4
     or (select count(*) from information_schema.columns where table_schema = 'auth' and table_name = 'users'
           and column_name in ('id','email','email_confirmed_at')) <> 3 then
    raise exception 'ARRÊT : une colonne attendue (sponsor_invitations_vendeurs, sponsor_membres_compte, profiles, auth.users) est absente. Rien n''a été modifié.';
  end if;
  if not exists (select 1 from pg_constraint
                 where conrelid = 'public.sponsor_membres_compte'::regclass
                   and conname = 'sponsor_membres_compte_role_check'
                   and pg_get_constraintdef(oid) like '%vendeur%') then
    raise exception 'ARRÊT : le rôle vendeur n''est pas accepté par sponsor_membres_compte (bloc 1 ?). Rien n''a été modifié.';
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────
-- A. Fonction interne : compte actif dont l'appelant est le gérant.
-- ─────────────────────────────────────────────────────────────────────────
create function public.sponsor_compte_gerant_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.compte_id
  from public.sponsor_membres_compte m
  join public.comptes_sponsors c on c.id = m.compte_id
  where auth.uid() is not null
    and m.user_id = auth.uid()
    and m.role = 'gerant'
    and c.statut = 'actif'
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- B. Étape 1 réservée au gérant.
-- ─────────────────────────────────────────────────────────────────────────

-- B1. Liste des clubs : seule ligne changée, « moi » = compte du gérant.
CREATE OR REPLACE FUNCTION public.mes_clubs_sponsor()
 RETURNS TABLE(sponsor_id uuid, entreprise text, saison text, club_nom text, club_avatar_url text, club_couleur text, date_fin date, statut_contrat text, contrat_a_confirmer boolean, autres_saisons jsonb)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with
  moi as (
    select public.sponsor_compte_gerant_id() as compte_id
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
$function$;

-- B2. Fiche d'un club (contrat, versements, documents) : même changement.
CREATE OR REPLACE FUNCTION public.fiche_club_sponsor(p_sponsor_id uuid)
 RETURNS TABLE(sponsor_id uuid, entreprise text, saison text, club_nom text, club_avatar_url text, club_couleur text, date_signature date, date_fin date, montant_contrat numeric, paiements jsonb, total_verse numeric, reste_du numeric, documents jsonb, niveau_nom text, niveau_couleur text, niveau_contreparties jsonb, privileges jsonb, statut_contrat text, demande_renouvellement boolean, contrat_version integer, contrat_confirme_le timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with
  moi as (
    select public.sponsor_compte_gerant_id() as compte_id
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
$function$;

-- B3. Confirmer un contrat : le rôle est lu, un vendeur est refusé.
CREATE OR REPLACE FUNCTION public.confirmer_contrat_sponsor(p_sponsor_id uuid, p_version integer)
 RETURNS TABLE(contrat_version integer, contrat_confirme_le timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid       uuid := auth.uid();
  v_compte    uuid;
  v_cstatut   text;
  v_role      text;
  v_version   integer;
  v_confirme  timestamptz;
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;

  select c.id, c.statut, m.role into v_compte, v_cstatut, v_role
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
  if v_role is distinct from 'gerant' then
    raise exception using message = 'RESERVE_GERANT', detail = 'Seul le gérant du compte peut confirmer un contrat.';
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
$function$;

-- B4. Rattacher un contrat envoyé par un club : réservé au gérant.
CREATE OR REPLACE FUNCTION public.accepter_invitation_sponsor(p_jeton uuid)
 RETURNS TABLE(sponsor_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid     uuid := auth.uid();
  v_compte  uuid;
  v_cstatut text;
  v_role    text;
  v_fiche   uuid;
  v_inv     public.sponsor_invitations%rowtype;
  v_deja    uuid;
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;

  select c.id, c.statut, m.role into v_compte, v_cstatut, v_role
  from public.sponsor_membres_compte m
  join public.comptes_sponsors c on c.id = m.compte_id
  where m.user_id = v_uid;
  if not found then
    raise exception using message = 'PAS_DE_COMPTE_SPONSOR',
      detail = 'Créez d''abord votre compte sponsor pour accepter cette invitation.';
  end if;
  if v_cstatut = 'en_attente_validation' then
    raise exception using message = 'COMPTE_EN_ATTENTE',
      detail = 'Votre compte est en cours de validation. Vous pourrez accepter l''invitation une fois le compte validé.';
  elsif v_cstatut <> 'actif' then
    raise exception using message = 'COMPTE_REFUSE', detail = 'Votre compte sponsor n''a pas été validé.';
  end if;
  if v_role is distinct from 'gerant' then
    raise exception using message = 'RESERVE_GERANT',
      detail = 'Seul le gérant du compte peut accepter l''invitation d''un club.';
  end if;

  select i.sponsor_id into v_fiche
  from public.sponsor_invitations i
  where p_jeton is not null and i.jeton = p_jeton;
  if not found then
    raise exception using message = 'INVITATION_INCONNUE', detail = 'Ce lien d''invitation n''existe pas.';
  end if;

  select s.compte_sponsor_id into v_deja
  from public.sponsors s
  where s.id = v_fiche
  for update;

  select * into v_inv
  from public.sponsor_invitations i
  where i.jeton = p_jeton
  for update;

  if v_inv.statut = 'acceptee' then
    raise exception using message = 'INVITATION_UTILISEE', detail = 'Ce lien a déjà été utilisé.';
  elsif v_inv.statut = 'annulee' then
    raise exception using message = 'INVITATION_ANNULEE',
      detail = 'Ce lien a été annulé par le club. Demandez-lui un nouveau lien.';
  elsif v_inv.expire_le < now() then
    raise exception using message = 'INVITATION_EXPIREE',
      detail = 'Ce lien a expiré. Demandez au club un nouveau lien.';
  end if;
  if v_deja is not null then
    raise exception using message = 'DEJA_RATTACHEE', detail = 'Ce contrat est déjà rattaché à un compte sponsor.';
  end if;

  update public.sponsors s
     set compte_sponsor_id = v_compte,
         contrat_confirme_le = null
   where s.id = v_fiche;

  update public.sponsor_invitations i
     set statut = 'acceptee',
         acceptee_le = now(),
         compte_sponsor_id = v_compte
   where i.id = v_inv.id;

  return query select v_fiche;
end;
$function$;

-- B5. Mon compte : le vendeur voit le nom de l'entreprise, son secteur, son
--     statut et son rôle ; SIRET, adresse et contacts restent au gérant.
CREATE OR REPLACE FUNCTION public.mon_compte_sponsor()
 RETURNS TABLE(compte_id uuid, raison_sociale text, siret text, secteur text, adresse text, contact_nom text, contact_email text, contact_telephone text, statut text, role text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select c.id, c.raison_sociale,
         case when m.role = 'gerant' then c.siret end,
         c.secteur,
         case when m.role = 'gerant' then c.adresse end,
         case when m.role = 'gerant' then c.contact_nom end,
         case when m.role = 'gerant' then c.contact_email end,
         case when m.role = 'gerant' then c.contact_telephone end,
         c.statut, m.role
  from public.sponsor_membres_compte m
  join public.comptes_sponsors c on c.id = m.compte_id
  where auth.uid() is not null
    and m.user_id = auth.uid()
$function$;

-- ─────────────────────────────────────────────────────────────────────────
-- C1. Gérant : inviter un vendeur. Lien de 14 jours, lié à cette adresse.
-- ─────────────────────────────────────────────────────────────────────────
create function public.inviter_vendeur(p_email text)
returns table (invitation_id uuid, jeton uuid, expire_le timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_email  text := lower(nullif(btrim(p_email), ''));
  v_compte uuid;
  v_limite constant integer := 20;
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;
  v_compte := public.sponsor_compte_gerant_id();
  if v_compte is null then
    raise exception using message = 'ACCES_REFUSE', detail = 'Réservé au gérant d''un compte sponsor actif.';
  end if;
  if v_email is null or char_length(v_email) > 254
     or v_email !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception using message = 'EMAIL_INVALIDE', detail = 'L''adresse e-mail n''est pas valide.';
  end if;

  -- Une invitation à la fois par compte (limite comptée juste).
  perform pg_advisory_xact_lock(hashtextextended('inviter_vendeur:' || v_compte::text, 0));

  if exists (select 1 from public.sponsor_membres_compte m
             join auth.users u on u.id = m.user_id
             where m.compte_id = v_compte and lower(u.email) = v_email) then
    raise exception using message = 'DEJA_MEMBRE', detail = 'Cette adresse fait déjà partie de votre compte.';
  end if;

  -- Réinviter la même adresse annule le lien précédent.
  update public.sponsor_invitations_vendeurs i
     set statut = 'annulee'
   where i.compte_sponsor_id = v_compte
     and lower(i.email) = v_email
     and i.statut = 'en_attente';

  if (select count(*) from public.sponsor_membres_compte m
      where m.compte_id = v_compte and m.role = 'vendeur')
     + (select count(*) from public.sponsor_invitations_vendeurs i
        where i.compte_sponsor_id = v_compte and i.statut = 'en_attente' and i.expire_le > now())
     >= v_limite then
    raise exception using message = 'LIMITE_VENDEURS',
      detail = 'Un compte peut avoir au plus 20 vendeurs et invitations en cours. Retirez-en un avant d''inviter.';
  end if;

  return query
  insert into public.sponsor_invitations_vendeurs as i (compte_sponsor_id, email, cree_par)
  values (v_compte, v_email, v_uid)
  returning i.id, i.jeton, i.expire_le;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- C2. Aperçu d'une invitation (avant d'accepter). Aucune ligne sans session
--     ou si le lien n'existe pas. adresse_ok : l'appelant est connecté avec
--     l'adresse invitée (l'adresse elle-même n'est pas renvoyée).
-- ─────────────────────────────────────────────────────────────────────────
create function public.apercu_invitation_vendeur(p_jeton uuid)
returns table (entreprise text, etat text, expire_le timestamptz, adresse_ok boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select
    c.raison_sociale::text,
    case
      when i.statut = 'acceptee' then 'utilisee'
      when i.statut = 'annulee'  then 'annulee'
      when i.expire_le < now()   then 'expiree'
      when c.statut <> 'actif'   then 'indisponible'
      else 'valide'
    end,
    i.expire_le,
    exists (select 1 from auth.users u where u.id = auth.uid() and lower(u.email) = lower(i.email))
  from public.sponsor_invitations_vendeurs i
  join public.comptes_sponsors c on c.id = i.compte_sponsor_id
  where auth.uid() is not null
    and p_jeton is not null
    and i.jeton = p_jeton
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- C3. Le vendeur accepte. Second appel par la même personne : sans effet.
-- ─────────────────────────────────────────────────────────────────────────
create function public.accepter_invitation_vendeur(p_jeton uuid)
returns table (entreprise text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := auth.uid();
  v_inv      public.sponsor_invitations_vendeurs%rowtype;
  v_compte   uuid;
  v_cstatut  text;
  v_nom      text;
  v_email    text;
  v_confirme timestamptz;
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;

  -- Même verrou que creer_compte_sponsor : on ne crée pas son entreprise et
  -- on ne devient pas vendeur en même temps (deux onglets).
  perform pg_advisory_xact_lock(hashtextextended('creer_compte_sponsor:' || v_uid::text, 0));

  select * into v_inv
  from public.sponsor_invitations_vendeurs i
  where p_jeton is not null and i.jeton = p_jeton
  for update;
  if v_inv.id is null then
    raise exception using message = 'INVITATION_INCONNUE', detail = 'Ce lien d''invitation n''existe pas.';
  end if;

  select c.statut, c.raison_sociale into v_cstatut, v_nom
  from public.comptes_sponsors c where c.id = v_inv.compte_sponsor_id;
  select m.compte_id into v_compte
  from public.sponsor_membres_compte m where m.user_id = v_uid;

  if v_inv.statut = 'acceptee' then
    if v_inv.acceptee_par = v_uid and v_compte = v_inv.compte_sponsor_id then
      return query select v_nom;
      return;
    end if;
    raise exception using message = 'INVITATION_UTILISEE', detail = 'Ce lien a déjà été utilisé.';
  elsif v_inv.statut = 'annulee' then
    raise exception using message = 'INVITATION_ANNULEE',
      detail = 'Ce lien a été annulé. Demandez un nouveau lien au gérant.';
  elsif v_inv.expire_le < now() then
    raise exception using message = 'INVITATION_EXPIREE',
      detail = 'Ce lien a expiré. Demandez un nouveau lien au gérant.';
  end if;

  if v_compte is not null then
    raise exception using message = 'DEJA_MEMBRE',
      detail = 'Ce compte est déjà rattaché à une entreprise : il ne peut pas devenir vendeur d''une autre.';
  end if;
  if not exists (select 1 from public.profiles pr where pr.id = v_uid and pr.plan = 'sponsor') then
    raise exception using message = 'PAS_UN_COMPTE_SPONSOR',
      detail = 'Ce lien s''ouvre avec un compte vendeur. Créez-en un avec l''adresse e-mail qui a reçu l''invitation.';
  end if;
  select lower(u.email), u.email_confirmed_at into v_email, v_confirme
  from auth.users u where u.id = v_uid;
  if v_email is distinct from lower(v_inv.email) then
    raise exception using message = 'ADRESSE_DIFFERENTE',
      detail = 'Ce lien est réservé à une autre adresse e-mail. Connectez-vous avec l''adresse qui a reçu l''invitation.';
  end if;
  if v_confirme is null then
    raise exception using message = 'EMAIL_NON_CONFIRME',
      detail = 'Confirmez d''abord votre adresse e-mail (lien reçu à l''inscription).';
  end if;
  if v_cstatut is distinct from 'actif' then
    raise exception using message = 'COMPTE_INACTIF',
      detail = 'Le compte de cette entreprise n''est pas actif pour le moment.';
  end if;

  insert into public.sponsor_membres_compte (compte_id, user_id, role)
  values (v_inv.compte_sponsor_id, v_uid, 'vendeur');

  update public.sponsor_invitations_vendeurs i
     set statut = 'acceptee', acceptee_le = now(), acceptee_par = v_uid
   where i.id = v_inv.id;

  return query select v_nom;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- C4. Gérant : annuler une invitation en cours. Déjà annulée : sans effet.
-- ─────────────────────────────────────────────────────────────────────────
create function public.annuler_invitation_vendeur(p_invitation_id uuid)
returns table (invitation_id uuid, etat text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_compte uuid;
  v_inv    public.sponsor_invitations_vendeurs%rowtype;
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;
  v_compte := public.sponsor_compte_gerant_id();
  if v_compte is null then
    raise exception using message = 'ACCES_REFUSE', detail = 'Réservé au gérant d''un compte sponsor actif.';
  end if;

  select * into v_inv
  from public.sponsor_invitations_vendeurs i
  where i.id = p_invitation_id and i.compte_sponsor_id = v_compte
  for update;
  if v_inv.id is null then
    raise exception using message = 'INVITATION_INCONNUE', detail = 'Cette invitation est introuvable.';
  end if;
  if v_inv.statut = 'acceptee' then
    raise exception using message = 'INVITATION_UTILISEE',
      detail = 'Cette invitation a déjà été acceptée : retirez le vendeur à la place.';
  end if;

  update public.sponsor_invitations_vendeurs i
     set statut = 'annulee'
   where i.id = v_inv.id and i.statut = 'en_attente';
  return query select v_inv.id, 'annulee'::text;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- C5. Gérant : retirer un vendeur. Effet immédiat : plus de scan.
-- ─────────────────────────────────────────────────────────────────────────
create function public.retirer_vendeur(p_membre_id uuid)
returns table (membre_id uuid, retire boolean)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_compte uuid;
  v_m      public.sponsor_membres_compte%rowtype;
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;
  v_compte := public.sponsor_compte_gerant_id();
  if v_compte is null then
    raise exception using message = 'ACCES_REFUSE', detail = 'Réservé au gérant d''un compte sponsor actif.';
  end if;

  select * into v_m
  from public.sponsor_membres_compte m
  where m.id = p_membre_id and m.compte_id = v_compte
  for update;
  if v_m.id is null then
    raise exception using message = 'VENDEUR_INCONNU', detail = 'Ce vendeur ne fait pas partie de votre compte.';
  end if;
  if v_m.role <> 'vendeur' then
    raise exception using message = 'ACCES_REFUSE', detail = 'Le gérant ne peut pas être retiré.';
  end if;

  delete from public.sponsor_membres_compte m where m.id = v_m.id;
  return query select v_m.id, true;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- C6. Gérant : ses vendeurs, puis les invitations en cours (100 lignes au
--     plus). nature = 'vendeur' ou 'invitation'. Pour un vendeur, ligne_id
--     sert à retirer_vendeur ; pour une invitation, à annuler_invitation_vendeur.
-- ─────────────────────────────────────────────────────────────────────────
create function public.lister_vendeurs()
returns table (
  ligne_id      uuid,
  nature        text,
  vendeur_nom   text,
  vendeur_email text,
  depuis        timestamptz,
  expire_le     timestamptz,
  expiree       boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_compte uuid;
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;
  v_compte := public.sponsor_compte_gerant_id();
  if v_compte is null then
    raise exception using message = 'ACCES_REFUSE', detail = 'Réservé au gérant d''un compte sponsor actif.';
  end if;

  return query
  select x.ligne_id, x.nature, x.vendeur_nom, x.vendeur_email, x.depuis, x.expire_le, x.expiree
  from (
    select m.id as ligne_id, 'vendeur'::text as nature,
           nullif(btrim(concat_ws(' ', pr.prenom, pr.nom)), '')::text as vendeur_nom,
           u.email::text as vendeur_email, m.created_at as depuis,
           null::timestamptz as expire_le, false as expiree, 1 as rang
    from public.sponsor_membres_compte m
    left join public.profiles pr on pr.id = m.user_id
    left join auth.users u on u.id = m.user_id
    where m.compte_id = v_compte and m.role = 'vendeur'
    union all
    select i.id, 'invitation'::text, null::text, i.email::text, i.created_at,
           i.expire_le, i.expire_le < now(), 2
    from public.sponsor_invitations_vendeurs i
    where i.compte_sponsor_id = v_compte and i.statut = 'en_attente'
  ) x
  order by x.rang, x.depuis desc, x.ligne_id
  limit 100;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- D. Droits et marqueurs.
-- ─────────────────────────────────────────────────────────────────────────
revoke all on function public.sponsor_compte_gerant_id() from public, anon, authenticated;
comment on function public.sponsor_compte_gerant_id() is 'digital-football:espace-sponsor-etape2 (interne)';

do $$
declare
  v_f text;
begin
  foreach v_f in array array[
    'public.inviter_vendeur(text)',
    'public.apercu_invitation_vendeur(uuid)',
    'public.accepter_invitation_vendeur(uuid)',
    'public.annuler_invitation_vendeur(uuid)',
    'public.retirer_vendeur(uuid)',
    'public.lister_vendeurs()'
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
  v_n    integer;
  v_appli text[] := array[
    'public.inviter_vendeur(text)',
    'public.apercu_invitation_vendeur(uuid)',
    'public.accepter_invitation_vendeur(uuid)',
    'public.annuler_invitation_vendeur(uuid)',
    'public.retirer_vendeur(uuid)',
    'public.lister_vendeurs()'];
  v_etape1 text[] := array[
    'public.mes_clubs_sponsor()',
    'public.fiche_club_sponsor(uuid)',
    'public.confirmer_contrat_sponsor(uuid, integer)',
    'public.accepter_invitation_sponsor(uuid)',
    'public.mon_compte_sponsor()'];
begin
  foreach v_f in array v_appli || array['public.sponsor_compte_gerant_id()'] loop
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

  -- Champs renvoyés : rien d'un adhérent, ni identifiant de compte, ni SIRET,
  -- ni contact. (vendeur_nom et vendeur_email de lister_vendeurs sont voulus.)
  foreach v_f in array v_appli loop
    v_res := lower(pg_get_function_result(to_regprocedure(v_f)));
    foreach v_mot in array array['adherent_id','adherent','user_id','acceptee_par','cree_par','code_carte','date_naissance',
                                 'prenom','nom','email','photo_url','notes','acces_token','siret','testeurs','role',
                                 'carte_id','club_id','code_court','saisi_par','compte_sponsor_id','compte_id'] loop
      if v_res ~ ('\m' || v_mot || '\M') then
        raise exception 'ARRÊT : % renverrait le champ interdit « % ».', v_f, v_mot;
      end if;
    end loop;
    if v_res ~ '\mcontact_[a-z_]+\M' then
      raise exception 'ARRÊT : % renverrait un contact.', v_f;
    end if;
  end loop;

  -- Étape 1 : droits inchangés, rôle vérifié.
  foreach v_f in array v_etape1 loop
    v_proc := to_regprocedure(v_f);
    if v_proc is null then
      raise exception 'ARRÊT : fonction % absente.', v_f;
    end if;
    if has_function_privilege('anon', v_proc, 'EXECUTE')
       or not has_function_privilege('authenticated', v_proc, 'EXECUTE') then
      raise exception 'ARRÊT : droits modifiés sur %.', v_f;
    end if;
    if coalesce(obj_description(v_proc, 'pg_proc'), '') not like 'digital-football:espace-sponsor-etape1%' then
      raise exception 'ARRÊT : marqueur de l''étape 1 perdu sur %.', v_f;
    end if;
    if (select prosrc from pg_proc where oid = v_proc) !~ 'gerant' then
      raise exception 'ARRÊT : % ne vérifie pas le rôle gérant.', v_f;
    end if;
  end loop;
  if (select prosrc from pg_proc where oid = 'public.mes_clubs_sponsor()'::regprocedure) ~ 'sponsor_compte_actif_id'
     or (select prosrc from pg_proc where oid = 'public.fiche_club_sponsor(uuid)'::regprocedure) ~ 'sponsor_compte_actif_id' then
    raise exception 'ARRÊT : mes_clubs_sponsor ou fiche_club_sponsor laisse encore passer un vendeur.';
  end if;

  -- Sans session : tout est refusé (l'aperçu ne renvoie aucune ligne).
  foreach v_f in array array['select public.inviter_vendeur(''a@b.fr'')',
                             'select public.accepter_invitation_vendeur(gen_random_uuid())',
                             'select public.annuler_invitation_vendeur(gen_random_uuid())',
                             'select public.retirer_vendeur(gen_random_uuid())',
                             'select public.lister_vendeurs()'] loop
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
  select count(*) into v_n
  from public.sponsor_invitations_vendeurs i, public.apercu_invitation_vendeur(i.jeton) a;
  if v_n <> 0 then
    raise exception 'ARRÊT : apercu_invitation_vendeur répond sans connexion.';
  end if;
  if public.sponsor_compte_gerant_id() is not null then
    raise exception 'ARRÊT : sponsor_compte_gerant_id répond sans connexion.';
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

  raise notice 'Bloc 4 espace sponsor étape 2 : tous les contrôles sont OK (6 fonctions appli, 1 interne, 5 de l''étape 1 réservées au gérant).';
end $$;

commit;
