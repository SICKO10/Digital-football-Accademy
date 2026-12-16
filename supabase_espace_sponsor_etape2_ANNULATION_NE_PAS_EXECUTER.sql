-- Espace sponsor, étape 2 — ANNULATION COMPLÈTE (blocs 1 à 5).
--
-- ⚠ NE PAS EXÉCUTER sauf décision explicite de Kevin, après une sauvegarde
-- Supabase (~/Sauvegardes-DigitalFootball/sauvegarder.sh).
--
-- Ce fichier est VERROUILLÉ : tel quel, il s'arrête dès la première ligne
-- sans rien modifier. Pour le rendre actif, il faudrait remplacer 'NON' par
-- 'OUI, J''ANNULE L''ETAPE 2 SPONSOR' dans la section 0.
--
-- Ce qu'il supprime DÉFINITIVEMENT :
--  * les 36 fonctions de l'étape 2 (offres, carte, caisse, vendeurs,
--    chiffres, purge) ;
--  * les 7 tables de l'étape 2 et TOUT leur contenu : réglages et liste des
--    testeurs, offres, consentements des adhérents, cartes, QR, achats
--    enregistrés en caisse (chiffre d'affaires compris), invitations de
--    vendeurs ;
--  * la date d'acceptation des CGU sponsor (colonne
--    comptes_sponsors.cgu_acceptees_le).
-- Ce qu'il rétablit à l'identique d'avant le bloc 1 :
--  * la contrainte de rôle des membres d'un compte sponsor (« gerant »
--    seulement) ;
--  * les 5 fonctions de l'étape 1 retouchées au bloc 4 (mes_clubs_sponsor,
--    fiche_club_sponsor, confirmer_contrat_sponsor,
--    accepter_invitation_sponsor, mon_compte_sponsor), texte d'origine
--    contrôlé par empreinte à la fin.
-- Ce qu'il ne touche pas : l'étape 1 (comptes sponsors, gérants, fiches des
-- clubs, invitations de l'étape 1).
--
-- Il REFUSE de tourner (rien n'est modifié) :
--  * s'il existe encore des vendeurs dans un compte sponsor : il faudrait
--    d'abord décider de leur sort (les retirer depuis l'espace sponsor) ;
--  * si l'une des 5 fonctions de l'étape 1 a été modifiée après le bloc 4
--    (le texte d'origine écraserait cette modification).
--
-- Tout se fait dans une seule transaction : au moindre contrôle raté, rien
-- n'est modifié.

begin;

set local check_function_bodies = on;

-- ─────────────────────────────────────────────────────────────────────────
-- 0. Verrou et contrôles préalables.
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_confirmation constant text := 'NON';   -- seule ligne à changer, sur décision de Kevin
  v_f text;
  v_m text;
  v_nb int;
begin
  if v_confirmation <> 'OUI, J''ANNULE L''ETAPE 2 SPONSOR' then
    raise exception 'ARRÊT : fichier d''annulation verrouillé. Rien n''a été modifié.';
  end if;

  if to_regclass('public.sponsor_passages') is null
     or to_regprocedure('public.stats_partenariat(uuid, text, date, date)') is null then
    raise exception 'ARRÊT : l''étape 2 (blocs 1 à 5) n''est pas en place, ou déjà annulée. Rien n''a été modifié.';
  end if;

  select count(*) into v_nb from public.sponsor_membres_compte where role <> 'gerant';
  if v_nb > 0 then
    raise exception 'ARRÊT : % vendeur(s) appartiennent encore à un compte sponsor. Les retirer d''abord. Rien n''a été modifié.', v_nb;
  end if;

  -- Les 5 fonctions de l'étape 1 sont encore celles écrites par le bloc 4.
  for v_f, v_m in
    select * from (values
      ('public.mes_clubs_sponsor()',                      '656b11ab9bc293e1916f5857c6d98c3e'),
      ('public.fiche_club_sponsor(uuid)',                 '7191de8c18ad58ded2b2d34b865b473b'),
      ('public.confirmer_contrat_sponsor(uuid, integer)', 'b202de0a9bb02d4adcea7b38bbe35ee8'),
      ('public.accepter_invitation_sponsor(uuid)',        '9a208dab3015b7a81e353d0fd610ab18'),
      ('public.mon_compte_sponsor()',                     '39933863b53abece97b647c32280a834')) x(f, m)
  loop
    if to_regprocedure(v_f) is null
       or (select md5(prosrc) from pg_proc where oid = to_regprocedure(v_f)) <> v_m then
      raise exception 'ARRÊT : la fonction % a changé depuis le bloc 4 (ou a disparu). Rien n''a été modifié.', v_f;
    end if;
  end loop;

  raise notice 'Annulation : % achat(s), % offre(s), % consentement(s) vont être effacés.',
    (select count(*) from public.sponsor_passages),
    (select count(*) from public.sponsor_offres_qr),
    (select count(*) from public.avantages_consentements);
end $$;

-- ─────────────────────────────────────────────────────────────────────────
-- 1. Les 5 fonctions de l'étape 1 retrouvent leur texte d'avant le bloc 4
--    (droits et commentaires inchangés : « create or replace » les garde).
-- ─────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.mes_clubs_sponsor()
 RETURNS TABLE(sponsor_id uuid, entreprise text, saison text, club_nom text, club_avatar_url text, club_couleur text, date_fin date, statut_contrat text, contrat_a_confirmer boolean, autres_saisons jsonb)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.fiche_club_sponsor(p_sponsor_id uuid)
 RETURNS TABLE(sponsor_id uuid, entreprise text, saison text, club_nom text, club_avatar_url text, club_couleur text, date_signature date, date_fin date, montant_contrat numeric, paiements jsonb, total_verse numeric, reste_du numeric, documents jsonb, niveau_nom text, niveau_couleur text, niveau_contreparties jsonb, privileges jsonb, statut_contrat text, demande_renouvellement boolean, contrat_version integer, contrat_confirme_le timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;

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
$function$;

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
  v_fiche   uuid;
  v_inv     public.sponsor_invitations%rowtype;
  v_deja    uuid;
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;

  select c.id, c.statut into v_compte, v_cstatut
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

CREATE OR REPLACE FUNCTION public.mon_compte_sponsor()
 RETURNS TABLE(compte_id uuid, raison_sociale text, siret text, secteur text, adresse text, contact_nom text, contact_email text, contact_telephone text, statut text, role text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select c.id, c.raison_sociale, c.siret, c.secteur, c.adresse,
         c.contact_nom, c.contact_email, c.contact_telephone, c.statut, m.role
  from public.sponsor_membres_compte m
  join public.comptes_sponsors c on c.id = m.compte_id
  where auth.uid() is not null
    and m.user_id = auth.uid()
$function$;


-- ─────────────────────────────────────────────────────────────────────────
-- 2. Les 36 fonctions de l'étape 2.
-- ─────────────────────────────────────────────────────────────────────────
drop function if exists public.purger_liens_passages(boolean);
drop function if exists public.export_passages_partenariat(uuid, text, date, date);
drop function if exists public.stats_comparaison_clubs(text, date, date);
drop function if exists public.stats_partenariat(uuid, text, date, date);
drop function if exists public.stats_fiche_acces(uuid);
drop function if exists public.stats_bornes(text, date, date, date, date);
drop function if exists public.lister_vendeurs();
drop function if exists public.retirer_vendeur(uuid);
drop function if exists public.annuler_invitation_vendeur(uuid);
drop function if exists public.accepter_invitation_vendeur(uuid);
drop function if exists public.apercu_invitation_vendeur(uuid);
drop function if exists public.inviter_vendeur(text);
drop function if exists public.sponsor_compte_gerant_id();
drop function if exists public.mes_passages_recents();
drop function if exists public.annuler_passage(uuid);
drop function if exists public.valider_passage(text, numeric, boolean);
drop function if exists public.verifier_carte(text);
drop function if exists public.caisse_analyser(text, uuid, uuid, boolean);
drop function if exists public.jeton_carte(uuid);
drop function if exists public.mes_avantages();
drop function if exists public.desactiver_avantages();
drop function if exists public.activer_avantages();
drop function if exists public.retirer_offre_qr(uuid);
drop function if exists public.publier_offre_qr(uuid);
drop function if exists public.offres_qr_club(uuid);
drop function if exists public.soumettre_offre_qr(uuid);
drop function if exists public.sauver_offre_qr(uuid, text, numeric, text, date, date, boolean, boolean);
drop function if exists public.offre_qr_de_fiche(uuid);
drop function if exists public.accepter_cgu_sponsor();
drop function if exists public.avantages_actifs();
drop function if exists public.offre_qr_verifier_regles(uuid);
drop function if exists public.offre_qr_en_vigueur(uuid);
drop function if exists public.avantages_clubs_de(uuid);
drop function if exists public.avantages_tranche_age(uuid);
drop function if exists public.avantages_ouverts_pour(uuid);
drop function if exists public.avantages_aujourdhui();

-- ─────────────────────────────────────────────────────────────────────────
-- 3. Les 7 tables de l'étape 2 et leur contenu.
-- ─────────────────────────────────────────────────────────────────────────
drop table if exists public.jetons_carte, public.cartes_avantage, public.avantages_consentements,
  public.sponsor_passages, public.sponsor_offres_qr, public.sponsor_invitations_vendeurs,
  public.sponsor_reglages;

-- ─────────────────────────────────────────────────────────────────────────
-- 4. Colonne CGU et contrainte de rôle d'avant le bloc 1.
-- ─────────────────────────────────────────────────────────────────────────
alter table public.comptes_sponsors drop column if exists cgu_acceptees_le;

alter table public.sponsor_membres_compte drop constraint sponsor_membres_compte_role_check;
alter table public.sponsor_membres_compte
  add constraint sponsor_membres_compte_role_check check (role = 'gerant');

-- ─────────────────────────────────────────────────────────────────────────
-- 5. Contrôles finaux : tout est annulé si l'un échoue.
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_f text;
  v_m text;
begin
  for v_f, v_m in
    select * from (values
      ('public.mes_clubs_sponsor()',                      '6e6526c50b8e1ab5af83aa33d1527794'),
      ('public.fiche_club_sponsor(uuid)',                 '643254cd5bed504944b12c6d25e94ef7'),
      ('public.confirmer_contrat_sponsor(uuid, integer)', '0cc203750977b0996aad224b170a7897'),
      ('public.accepter_invitation_sponsor(uuid)',        'ddf4ab7bae6f1e3f9cad53fbc380b7c3'),
      ('public.mon_compte_sponsor()',                     '8ea22d7c6cd1f5a8cca561856de310db')) x(f, m)
  loop
    if (select md5(prosrc) from pg_proc where oid = to_regprocedure(v_f)) is distinct from v_m then
      raise exception 'ARRÊT : la fonction % ne revient pas exactement au texte d''avant le bloc 4. Rien n''a été modifié.', v_f;
    end if;
  end loop;
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public'
               and coalesce(obj_description(p.oid, 'pg_proc'), '') like 'digital-football:espace-sponsor-etape2%') then
    raise exception 'ARRÊT : une fonction marquée espace-sponsor-etape2 existe encore. Rien n''a été modifié.';
  end if;
  if exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
             where n.nspname = 'public'
               and coalesce(obj_description(c.oid, 'pg_class'), '') like 'digital-football:espace-sponsor-etape2%') then
    raise exception 'ARRÊT : une table marquée espace-sponsor-etape2 existe encore. Rien n''a été modifié.';
  end if;
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'comptes_sponsors' and column_name = 'cgu_acceptees_le') then
    raise exception 'ARRÊT : la colonne cgu_acceptees_le existe encore. Rien n''a été modifié.';
  end if;
  if (select pg_get_constraintdef(oid) from pg_constraint
      where conrelid = 'public.sponsor_membres_compte'::regclass and conname = 'sponsor_membres_compte_role_check')
     is distinct from 'CHECK ((role = ''gerant''::text))' then
    raise exception 'ARRÊT : la contrainte de rôle ne revient pas au texte d''origine. Rien n''a été modifié.';
  end if;
  -- L'étape 1 reste en place.
  if to_regprocedure('public.sponsor_compte_actif_id()') is null
     or to_regclass('public.comptes_sponsors') is null then
    raise exception 'ARRÊT : l''étape 1 a été touchée. Rien n''a été modifié.';
  end if;
  raise notice 'Annulation complète : état d''avant l''étape 2 rétabli (l''étape 1 reste en place).';
end $$;

commit;
