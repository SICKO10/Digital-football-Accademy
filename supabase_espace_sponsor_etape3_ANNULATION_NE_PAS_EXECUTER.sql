-- Espace sponsor, étape 3 — ANNULATION COMPLÈTE (blocs 1 à 4).
--
-- ⚠ NE PAS EXÉCUTER sauf décision explicite de Kevin, après une sauvegarde
-- Supabase (~/Sauvegardes-DigitalFootball/sauvegarder.sh).
--
-- Ce fichier est VERROUILLÉ : tel quel, il s'arrête dès la première ligne
-- sans rien modifier. Pour le rendre actif, il faudrait remplacer 'NON' par
-- 'OUI, J''ANNULE L''ETAPE 3 SPONSOR' dans la section 0.
--
-- Ce qu'il supprime DÉFINITIVEMENT :
--  * les 3 tables de l'étape 3 et TOUT leur contenu : encarts (en ligne,
--    soumis, refusés, archivés), compteurs d'affichages, anciennes versions
--    des contrats ;
--  * les 6 colonnes ajoutées à sponsors (interrupteur et mode des encarts,
--    montant des encarts, clôture, lien de reconduction) ;
--  * les 18 fonctions de l'étape 3 (encarts, bandeau, affichages, audience,
--    clôture, reconduction, versions) et ses 2 déclencheurs (verrou de
--    clôture, photo des versions).
-- Ce qu'il rétablit à l'identique d'avant l'étape 3 (empreintes contrôlées
-- à la fin, droits et commentaires d'origine) :
--  * 12 fonctions modifiées en route : publication d'offre (bloc 4) ; offres,
--    carte, mes clubs, clics, invitation, portail par lien (bloc 3) ; fiche
--    sponsor, bandeau, chiffres partagés, version du contrat (bloc 2) ;
--  * les règles de remplacement et d'effacement du stockage logos-sponsors.
-- Ce qu'il ne touche pas : les étapes 1 et 2, les fichiers déjà envoyés dans
-- le stockage (les images des encarts restent dans le dossier du compte).
-- Après lui, les écrans des blocs 6 et suivants (s'ils sont en ligne)
-- appelleraient des fonctions disparues : les retirer d'abord.
--
-- Il REFUSE de tourner (rien n'est modifié) :
--  * si l'étape 3 n'est pas exactement en place (18 fonctions, 3 déclencheurs)
--    : une fonction ajoutée ou retirée depuis, il ne saurait pas la remettre ;
--  * si une fiche est clôturée, reconduite ou a des encarts payants, ou si une
--    version de contrat est gardée : ces informations seraient perdues sans
--    trace (fiche rouverte, total dû changé, contrat signé autrement). Il
--    faudrait d'abord décider quoi en faire, au cas par cas.
--
-- Tout se fait dans une seule transaction : au moindre contrôle raté, rien
-- n'est modifié.

begin;

-- ─────────────────────────────────────────────────────────────────────────
-- 0. Verrou et contrôles préalables.
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_confirmation constant text := 'NON';   -- seule ligne à changer, sur décision de Kevin
  v_nb int;
begin
  if v_confirmation <> 'OUI, J''ANNULE L''ETAPE 3 SPONSOR' then
    raise exception 'ARRÊT : fichier d''annulation verrouillé. Rien n''a été modifié.';
  end if;

  if to_regclass('public.sponsor_encarts') is null
     or not exists (select 1 from information_schema.columns
                    where table_schema = 'public' and table_name = 'sponsors' and column_name = 'encarts_autorises') then
    raise exception 'ARRÊT : le bloc 1 de l''étape 3 n''est pas en place, ou déjà annulé. Rien n''a été modifié.';
  end if;

  if (select string_agg(proname, ',' order by proname) from pg_proc
      where obj_description(oid, 'pg_proc') like 'digital-football:espace-sponsor-etape3%')
     is distinct from 'cloturer_partenariat,compter_affichages,encarts_a_valider,mon_encart_sponsor,reconduire_partenariat,'
                      'refuser_encart,regler_encarts_sponsor,soumettre_encart,sponsor_encart_json,sponsor_encart_visible,'
                      'sponsor_termes_contrat,sponsor_visuel_encart_ok,sponsors_nb_membres_club,sponsors_photo_version,'
                      'sponsors_verrou_cloture,stats_audience_partenariat,valider_encart,versions_contrat_fiche'
     or (select string_agg(tgname, ',' order by tgname) from pg_trigger
         where tgrelid = 'public.sponsors'::regclass and not tgisinternal)
        is distinct from 'sponsors_contrat_version,sponsors_verrou_cloture,sponsors_versions_photo' then
    raise exception 'ARRÊT : l''étape 3 n''est pas exactement celle des blocs 1 à 4 (fonction ou déclencheur ajouté ou retiré). Rien n''a été modifié.';
  end if;

  select count(*) into v_nb from public.sponsors
   where cloture_le is not null or reconduit_depuis is not null or encarts_montant <> 0;
  if v_nb > 0 then
    raise exception 'ARRÊT : % fiche(s) clôturée(s), reconduite(s) ou avec encarts payants : à traiter d''abord. Rien n''a été modifié.', v_nb;
  end if;
  if exists (select 1 from public.sponsor_contrat_versions) then
    raise exception 'ARRÊT : des versions de contrat sont gardées : à traiter d''abord. Rien n''a été modifié.';
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────
-- 1. Bloc 4 : reconduction et versions retirées, publication d'origine.
-- ─────────────────────────────────────────────────────────────────────────
drop trigger sponsors_versions_photo on public.sponsors;
drop function public.reconduire_partenariat(uuid);
drop function public.versions_contrat_fiche(uuid);
drop function public.sponsors_photo_version();
drop function public.sponsor_termes_contrat(public.sponsors);

-- publier_offre_qr : définition d'avant l'étape 3 (avant bloc4), empreinte 28a00abca1ba7e7510577745ef78fc14
CREATE OR REPLACE FUNCTION public.publier_offre_qr(p_offre_id uuid)
 RETURNS TABLE(offre_id uuid, statut text, publiee_le timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;
revoke all on function public.publier_offre_qr(uuid) from public, anon, authenticated, service_role;
grant execute on function public.publier_offre_qr(uuid) to authenticated;
grant execute on function public.publier_offre_qr(uuid) to service_role;
comment on function public.publier_offre_qr(uuid) is $c$digital-football:espace-sponsor-etape2$c$;

-- ─────────────────────────────────────────────────────────────────────────
-- 2. Bloc 3 : clôture retirée, 7 fonctions d'origine.
-- ─────────────────────────────────────────────────────────────────────────
drop trigger sponsors_verrou_cloture on public.sponsors;
drop function public.cloturer_partenariat(uuid, text);
drop function public.sponsors_verrou_cloture();

-- offre_qr_en_vigueur : définition d'avant l'étape 3 (avant bloc3), empreinte e4985b5ea68d8d32419bb94822dbb876
CREATE OR REPLACE FUNCTION public.offre_qr_en_vigueur(p_offre_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;
revoke all on function public.offre_qr_en_vigueur(uuid) from public, anon, authenticated, service_role;
grant execute on function public.offre_qr_en_vigueur(uuid) to service_role;
comment on function public.offre_qr_en_vigueur(uuid) is $c$digital-football:espace-sponsor-etape2 (interne)$c$;
-- offre_qr_verifier_regles : définition d'avant l'étape 3 (avant bloc3), empreinte 14f811f786ac33acaeef3d9232fe7e8e
CREATE OR REPLACE FUNCTION public.offre_qr_verifier_regles(p_offre_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;
revoke all on function public.offre_qr_verifier_regles(uuid) from public, anon, authenticated, service_role;
grant execute on function public.offre_qr_verifier_regles(uuid) to service_role;
comment on function public.offre_qr_verifier_regles(uuid) is $c$digital-football:espace-sponsor-etape2 (interne)$c$;
-- offre_qr_de_fiche : définition d'avant l'étape 3 (avant bloc3), empreinte 8b898c9373cdd8e1dcfcded28df8db36
CREATE OR REPLACE FUNCTION public.offre_qr_de_fiche(p_sponsor_id uuid)
 RETURNS TABLE(sponsor_id uuid, offre_id uuid, type_remise text, valeur numeric, conditions text, date_debut date, date_fin date, statut text, reservee_majeurs boolean, declaration_non_alcool boolean, soumise_le timestamp with time zone, publiee_le timestamp with time zone, retiree_le timestamp with time zone, en_vigueur boolean, cgu_acceptees_le timestamp with time zone, secteur text, offre_possible boolean, majeurs_obligatoire boolean, declaration_alcool_requise boolean, contrat_termine boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;
revoke all on function public.offre_qr_de_fiche(uuid) from public, anon, authenticated, service_role;
grant execute on function public.offre_qr_de_fiche(uuid) to authenticated;
grant execute on function public.offre_qr_de_fiche(uuid) to service_role;
comment on function public.offre_qr_de_fiche(uuid) is $c$digital-football:espace-sponsor-etape2$c$;
-- mes_clubs_sponsor : définition d'avant l'étape 3 (avant bloc3), empreinte bd49d13c40c65a5fef8bbe370382e32e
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
revoke all on function public.mes_clubs_sponsor() from public, anon, authenticated, service_role;
grant execute on function public.mes_clubs_sponsor() to authenticated;
grant execute on function public.mes_clubs_sponsor() to service_role;
comment on function public.mes_clubs_sponsor() is $c$digital-football:espace-sponsor-etape1 — sponsor : une ligne par club rattaché (compte actif seulement)$c$;
-- sponsors_clic_autorise : définition d'avant l'étape 3 (avant bloc3), empreinte 0ad2c5aeb50d77a9a3fd23b0f4c98642
CREATE OR REPLACE FUNCTION public.sponsors_clic_autorise(p_sponsor_id uuid, p_club_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select public.sponsors_est_membre_club(p_club_id)
    and exists (
      select 1 from public.sponsors s
      where s.id = p_sponsor_id
        and s.club_id = p_club_id
        and s.afficher_bandeau = true
    )
$function$;
revoke all on function public.sponsors_clic_autorise(uuid, uuid) from public, anon, authenticated, service_role;
grant execute on function public.sponsors_clic_autorise(uuid, uuid) to authenticated;
grant execute on function public.sponsors_clic_autorise(uuid, uuid) to service_role;
comment on function public.sponsors_clic_autorise(uuid, uuid) is $c$digital-football:sponsors-phase1 — validité d'un clic de bandeau (membre + sponsor du club affiché)$c$;
-- creer_invitation_sponsor : définition d'avant l'étape 3 (avant bloc3), empreinte 4c3e04199ed363749f75d3454315090e
CREATE OR REPLACE FUNCTION public.creer_invitation_sponsor(p_sponsor_id uuid, p_email text)
 RETURNS TABLE(jeton uuid, expire_le timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid    uuid := auth.uid();
  v_email  text := lower(nullif(btrim(p_email), ''));
  v_club   uuid;
  v_compte uuid;
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;

  select s.club_id, s.compte_sponsor_id into v_club, v_compte
  from public.sponsors s
  where s.id = p_sponsor_id
  for update;
  if not found or not public.sponsors_peut_acceder(v_club, true) then
    raise exception using message = 'ACCES_REFUSE', detail = 'Vous ne pouvez pas gérer l''accès de ce sponsor.';
  end if;
  if public.outil_ferme('{}'::text[], '{finances}'::text[]) then
    raise exception using message = 'OUTIL_FERME', detail = 'L''outil Finances n''est pas inclus dans votre formule.';
  end if;
  if v_compte is not null then
    raise exception using message = 'DEJA_RATTACHEE',
      detail = 'Ce sponsor a déjà accès à son espace. Retirez d''abord l''accès pour envoyer un nouveau lien.';
  end if;
  if v_email is null or char_length(v_email) > 254
     or v_email !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception using message = 'EMAIL_INVALIDE', detail = 'L''adresse e-mail n''est pas valide.';
  end if;

  update public.sponsor_invitations i
     set statut = 'annulee'
   where i.sponsor_id = p_sponsor_id
     and i.statut = 'en_attente';

  return query
  insert into public.sponsor_invitations as i (sponsor_id, email, cree_par)
  values (p_sponsor_id, v_email, v_uid)
  returning i.jeton, i.expire_le;
end;
$function$;
revoke all on function public.creer_invitation_sponsor(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.creer_invitation_sponsor(uuid, text) to authenticated;
grant execute on function public.creer_invitation_sponsor(uuid, text) to service_role;
comment on function public.creer_invitation_sponsor(uuid, text) is $c$digital-football:espace-sponsor-etape1 — club : lien d'accès 14 jours pour une fiche sponsor$c$;
-- sponsor_portail : définition d'avant l'étape 3 (avant bloc3), empreinte 07d1a7ec8981aa5ffe541c72ac075f58
CREATE OR REPLACE FUNCTION public.sponsor_portail(p_token uuid)
 RETURNS TABLE(entreprise text, date_signature text, date_fin text, montant_contrat numeric, paiements jsonb, contreparties_suivi jsonb, documents jsonb, demande_renouvellement boolean, club_nom text, club_avatar_url text, club_couleur text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select
    s.entreprise::text,
    to_jsonb(s.date_signature) #>> '{}',
    to_jsonb(s.date_fin) #>> '{}',
    s.montant_contrat::numeric,
    coalesce((
      select jsonb_agg(
               jsonb_build_object('date', e.v -> 'date', 'mode', e.v -> 'mode', 'montant', e.v -> 'montant')
               order by e.n)
      from jsonb_array_elements(
             case when jsonb_typeof(to_jsonb(s.paiements)) = 'array' then to_jsonb(s.paiements) else '[]'::jsonb end
           ) with ordinality as e(v, n)
      where jsonb_typeof(e.v) = 'object'
    ), '[]'::jsonb),
    coalesce((
      select jsonb_agg(
               jsonb_build_object('id', e.v -> 'id', 'label', e.v -> 'label', 'echeance', e.v -> 'echeance',
                                  'statut', e.v -> 'statut', 'preuve_url', e.v -> 'preuve_url')
               order by e.n)
      from jsonb_array_elements(
             case when jsonb_typeof(to_jsonb(s.contreparties_suivi)) = 'array' then to_jsonb(s.contreparties_suivi) else '[]'::jsonb end
           ) with ordinality as e(v, n)
      where jsonb_typeof(e.v) = 'object'
    ), '[]'::jsonb),
    coalesce((
      select jsonb_agg(
               jsonb_build_object('label', e.v -> 'label', 'url', e.v -> 'url')
               order by e.n)
      from jsonb_array_elements(
             case when jsonb_typeof(to_jsonb(s.documents)) = 'array' then to_jsonb(s.documents) else '[]'::jsonb end
           ) with ordinality as e(v, n)
      where jsonb_typeof(e.v) = 'object'
    ), '[]'::jsonb),
    coalesce(s.demande_renouvellement, false),
    p.club::text,
    p.avatar_url::text,
    p.couleur_principale::text
  from public.sponsors s
  left join public.profiles p on p.id = s.club_id
  where p_token is not null
    and s.acces_token = p_token
$function$;
revoke all on function public.sponsor_portail(uuid) from public, anon, authenticated, service_role;
grant execute on function public.sponsor_portail(uuid) to anon;
grant execute on function public.sponsor_portail(uuid) to authenticated;
grant execute on function public.sponsor_portail(uuid) to service_role;
comment on function public.sponsor_portail(uuid) is $c$digital-football:sponsors-phase4 — portail partenaire : champs affichés par PartenairePublic uniquement$c$;

-- ─────────────────────────────────────────────────────────────────────────
-- 3. Bloc 2 : 4 fonctions d'origine, puis les 12 fonctions des encarts,
--    du bandeau, des affichages et de l'audience retirées.
-- ─────────────────────────────────────────────────────────────────────────
-- fiche_club_sponsor : définition d'avant l'étape 3 (avant bloc2), empreinte 38f56787fee75c7b2a1438a357cf0d70
drop function public.fiche_club_sponsor(uuid);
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
revoke all on function public.fiche_club_sponsor(uuid) from public, anon, authenticated, service_role;
grant execute on function public.fiche_club_sponsor(uuid) to authenticated;
grant execute on function public.fiche_club_sponsor(uuid) to service_role;
comment on function public.fiche_club_sponsor(uuid) is $c$digital-football:espace-sponsor-etape1 — sponsor : contrat, versements, documents et privilèges d'une fiche rattachée$c$;
-- sponsors_bandeau : définition d'avant l'étape 3 (avant bloc2), empreinte 954498d35912473dc101febc87885e90
drop function public.sponsors_bandeau(uuid, text);
CREATE OR REPLACE FUNCTION public.sponsors_bandeau(p_club_id uuid, p_saison text)
 RETURNS TABLE(id uuid, entreprise text, logo_url text, banniere_url text, lien_url text, ordre_bandeau integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select
    s.id,
    s.entreprise::text,
    s.logo_url::text,
    s.banniere_url::text,
    s.lien_url::text,
    s.ordre_bandeau::integer
  from public.sponsors s
  where public.sponsors_est_membre_club(p_club_id)
    and s.club_id = p_club_id
    and s.saison = p_saison
    and s.afficher_bandeau = true
  order by s.ordre_bandeau asc
$function$;
revoke all on function public.sponsors_bandeau(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.sponsors_bandeau(uuid, text) to authenticated;
grant execute on function public.sponsors_bandeau(uuid, text) to service_role;
comment on function public.sponsors_bandeau(uuid, text) is $c$digital-football:sponsors-phase1 — bandeau partenaires : 6 champs publics, membres du club uniquement$c$;
-- stats_partenariat : définition d'avant l'étape 3 (avant bloc2), empreinte 2cf3457ee333bcfa6e35dda66ca2bb4c
CREATE OR REPLACE FUNCTION public.stats_partenariat(p_sponsor_id uuid, p_periode text, p_debut date DEFAULT NULL::date, p_fin date DEFAULT NULL::date)
 RETURNS TABLE(entreprise text, club_nom text, saison text, debut date, fin date, ca numeric, remises numeric, encaisse numeric, passages integer, passages_annules integer, panier_moyen numeric, adherents_moins_de_5 boolean, adherents_au_moins integer, adherents_partiel boolean, montant_contrat numeric, roi numeric, contreparties_faites integer, contreparties_prevues integer, par_mois jsonb)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;
revoke all on function public.stats_partenariat(uuid, text, date, date) from public, anon, authenticated, service_role;
grant execute on function public.stats_partenariat(uuid, text, date, date) to authenticated;
grant execute on function public.stats_partenariat(uuid, text, date, date) to service_role;
comment on function public.stats_partenariat(uuid, text, date, date) is $c$digital-football:espace-sponsor-etape2$c$;
-- sponsors_contrat_version_maj : définition d'avant l'étape 3 (avant bloc2), empreinte 0e9b15ec8a95d60c6ab7edf3ebfe8189
CREATE OR REPLACE FUNCTION public.sponsors_contrat_version_maj()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_old jsonb;
  v_new jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object('id', e->'id', 'label', e->'label', 'echeance', e->'echeance')
                            order by coalesce(e->>'id', ''), coalesce(e->>'label', ''), coalesce(e->>'echeance', '')),
                  '[]'::jsonb)
    into v_old
  from jsonb_array_elements(case when jsonb_typeof(old.contreparties_suivi) = 'array'
                                 then old.contreparties_suivi else '[]'::jsonb end) e;
  select coalesce(jsonb_agg(jsonb_build_object('id', e->'id', 'label', e->'label', 'echeance', e->'echeance')
                            order by coalesce(e->>'id', ''), coalesce(e->>'label', ''), coalesce(e->>'echeance', '')),
                  '[]'::jsonb)
    into v_new
  from jsonb_array_elements(case when jsonb_typeof(new.contreparties_suivi) = 'array'
                                 then new.contreparties_suivi else '[]'::jsonb end) e;

  if new.montant_contrat is distinct from old.montant_contrat
     or new.date_signature is distinct from old.date_signature
     or new.date_fin       is distinct from old.date_fin
     or new.niveau_id      is distinct from old.niveau_id
     or v_new is distinct from v_old then
    new.contrat_version     := old.contrat_version + 1;
    new.contrat_confirme_le := null;
  end if;
  return new;
end;
$function$;
revoke all on function public.sponsors_contrat_version_maj() from public, anon, authenticated, service_role;
grant execute on function public.sponsors_contrat_version_maj() to service_role;
comment on function public.sponsors_contrat_version_maj() is $c$digital-football:espace-sponsor-etape1 — version du contrat +1 et confirmation effacée si montant, dates, niveau ou contreparties (libellé, échéance) changent$c$;

drop function public.compter_affichages(uuid, text, uuid[]);
drop function public.encarts_a_valider(uuid);
drop function public.mon_encart_sponsor(uuid);
drop function public.refuser_encart(uuid, text);
drop function public.regler_encarts_sponsor(uuid, boolean, text, numeric);
drop function public.soumettre_encart(uuid, text, text, text, text, boolean);
drop function public.valider_encart(uuid);
drop function public.stats_audience_partenariat(uuid, text, date, date);
drop function public.sponsor_encart_json(public.sponsor_encarts);
drop function public.sponsor_encart_visible(uuid);
drop function public.sponsor_visuel_encart_ok(text, uuid);
drop function public.sponsors_nb_membres_club(uuid);

-- ─────────────────────────────────────────────────────────────────────────
-- 4. Bloc 1 : stockage : règles d'avant le bloc 1.
-- ─────────────────────────────────────────────────────────────────────────
alter policy "logos_sponsors_update_gerant" on storage.objects
  using (bucket_id = 'logos-sponsors'
         and public.sponsor_dossier_logo_autorise((storage.foldername(name))[1]))
  with check (bucket_id = 'logos-sponsors'
              and public.sponsor_dossier_logo_autorise((storage.foldername(name))[1]));

alter policy "logos_sponsors_delete_gerant" on storage.objects
  using (bucket_id = 'logos-sponsors'
         and public.sponsor_dossier_logo_autorise((storage.foldername(name))[1]));

-- ─────────────────────────────────────────────────────────────────────────
-- 5. Bloc 1 : tables et colonnes.
-- ─────────────────────────────────────────────────────────────────────────
drop table public.sponsor_contrat_versions;
drop table public.sponsor_affichages_jour;
drop table public.sponsor_encarts;

drop index public.sponsors_reconduit_depuis_unique;
alter table public.sponsors
  drop constraint sponsors_encarts_mode_check,
  drop constraint sponsors_encarts_montant_check,
  drop constraint sponsors_cloture_check,
  drop constraint sponsors_reconduit_depuis_check,
  drop column encarts_autorises,
  drop column encarts_mode,
  drop column encarts_montant,
  drop column cloture_le,
  drop column cloture_par,
  drop column reconduit_depuis;

-- ─────────────────────────────────────────────────────────────────────────
-- 6. Contrôles finaux : état d'avant l'étape 3.
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_f text; v_h text; v_anon boolean; v_auth boolean;
begin
  if exists (select 1 from pg_proc where obj_description(oid, 'pg_proc') like 'digital-football:espace-sponsor-etape3%')
     or (select string_agg(tgname, ',' order by tgname) from pg_trigger
         where tgrelid = 'public.sponsors'::regclass and not tgisinternal) is distinct from 'sponsors_contrat_version' then
    raise exception 'ARRÊT : une fonction ou un déclencheur de l''étape 3 est resté.';
  end if;
  for v_f, v_h, v_anon, v_auth in
    select * from (values
    ('public.publier_offre_qr(uuid)', '28a00abca1ba7e7510577745ef78fc14', false, true),
    ('public.offre_qr_en_vigueur(uuid)', 'e4985b5ea68d8d32419bb94822dbb876', false, false),
    ('public.offre_qr_verifier_regles(uuid)', '14f811f786ac33acaeef3d9232fe7e8e', false, false),
    ('public.offre_qr_de_fiche(uuid)', '8b898c9373cdd8e1dcfcded28df8db36', false, true),
    ('public.mes_clubs_sponsor()', 'bd49d13c40c65a5fef8bbe370382e32e', false, true),
    ('public.sponsors_clic_autorise(uuid, uuid)', '0ad2c5aeb50d77a9a3fd23b0f4c98642', false, true),
    ('public.creer_invitation_sponsor(uuid, text)', '4c3e04199ed363749f75d3454315090e', false, true),
    ('public.sponsor_portail(uuid)', '07d1a7ec8981aa5ffe541c72ac075f58', true, true),
    ('public.fiche_club_sponsor(uuid)', '38f56787fee75c7b2a1438a357cf0d70', false, true),
    ('public.sponsors_bandeau(uuid, text)', '954498d35912473dc101febc87885e90', false, true),
    ('public.stats_partenariat(uuid, text, date, date)', '2cf3457ee333bcfa6e35dda66ca2bb4c', false, true),
    ('public.sponsors_contrat_version_maj()', '0e9b15ec8a95d60c6ab7edf3ebfe8189', false, false)
    ) t(f, h, a, u)
  loop
    if to_regprocedure(v_f) is null or md5(pg_get_functiondef(to_regprocedure(v_f))) <> v_h then
      raise exception 'ARRÊT : % n''est pas revenue à sa définition d''origine.', v_f;
    end if;
    if has_function_privilege('anon', to_regprocedure(v_f), 'EXECUTE') <> v_anon
       or has_function_privilege('authenticated', to_regprocedure(v_f), 'EXECUTE') <> v_auth then
      raise exception 'ARRÊT : les droits de % ne sont pas ceux d''origine.', v_f;
    end if;
  end loop;
end $$;

do $$
begin
  if to_regclass('public.sponsor_encarts') is not null
     or to_regclass('public.sponsor_affichages_jour') is not null
     or to_regclass('public.sponsor_contrat_versions') is not null
     or exists (select 1 from information_schema.columns
                where table_schema = 'public' and table_name = 'sponsors'
                  and column_name in ('encarts_autorises','encarts_mode','encarts_montant',
                                      'cloture_le','cloture_par','reconduit_depuis')) then
    raise exception 'ARRÊT : une table ou une colonne de l''étape 3 est restée.';
  end if;
  if (select md5(string_agg(policyname || cmd || array_to_string(roles, ',') || coalesce(qual, '') || coalesce(with_check, ''),
                            '|' order by policyname))
      from pg_policies
      where schemaname = 'storage' and tablename = 'objects' and policyname like 'logos_sponsors_%')
     is distinct from 'f66b794b8f294c1e045e26111d14e108' then
    raise exception 'ARRÊT : les règles du stockage ne sont pas revenues à l''identique.';
  end if;
  if (select count(*) from information_schema.column_privileges
      where table_schema = 'public' and table_name = 'sponsors'
        and grantee = 'authenticated' and privilege_type = 'UPDATE') <> 26 then
    raise exception 'ARRÊT : les droits du club sur sponsors ont bougé.';
  end if;
end $$;

commit;
