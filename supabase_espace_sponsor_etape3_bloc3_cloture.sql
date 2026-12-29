-- Espace sponsor, étape 3 — BLOC 3 : clôture d'un partenariat.
--
-- PRÉREQUIS : bloc 2 en production (vérification parties 1 et 2 à 27 sur 27)
-- et sauvegarde Supabase faite juste avant (sauvegarder.sh).
-- Source : PLAN-espace-sponsor-etape3.md, R10 et R11 (validées le 2026-12-29).
--
-- Ce que le script ajoute (rien n'est visible dans l'appli tant que les écrans
-- du bloc 10 ne sont pas faits ; aucune fiche n'est clôturée par ce script) :
--   Club     cloturer_partenariat(fiche, nom de l'entreprise retapé) : en une
--            seule opération, l'offre QR est retirée, les encarts (en ligne
--            ou soumis) archivés, les invitations en attente annulées, puis
--            la fiche est marquée clôturée (date et auteur). Le bandeau, la
--            carte des adhérents et la caisse l'excluent aussitôt.
--   Verrou   sponsors_verrou_cloture : une fiche clôturée ne peut plus être
--            modifiée ni supprimée depuis l'appli (termes, paiements,
--            documents, visuels, réouverture). Lecture et export gardés.
--            Seuls restent possibles les effacements de liens que la base
--            fait toute seule (niveau, compte sponsor ou utilisateur
--            supprimés) et « Retirer l'accès » du sponsor.
--
-- Ce que le script modifie dans l'existant (mêmes colonnes renvoyées, mêmes
-- droits ; aucun changement pour une fiche non clôturée, c'est-à-dire pour
-- toutes les fiches aujourd'hui) :
--   offre_qr_en_vigueur       une offre d'une fiche clôturée n'est jamais en
--                             vigueur (caisse, vérification de carte, carte
--                             de l'adhérent, liste des offres du club) ; pas
--                             plus que celle d'une saison précédente du même
--                             sponsor dans ce club (cas créé par la
--                             reconduction du bloc 4).
--   offre_qr_verifier_regles  enregistrer, envoyer ou publier une offre sur
--                             une fiche clôturée est refusé.
--   offre_qr_de_fiche         « contrat terminé » vaut aussi pour une fiche
--                             clôturée (l'écran du sponsor bloque l'édition).
--   mes_clubs_sponsor         statut « cloture » ; rien « à confirmer ».
--   sponsors_clic_autorise    plus de clic compté sur une fiche clôturée.
--   creer_invitation_sponsor  pas d'invitation sur une fiche clôturée.
--   sponsor_portail           montant = contrat + encarts payants (R7), comme
--                             partout depuis le bloc 2 ; identique aujourd'hui
--                             (toutes les fiches ont des encarts à 0 €).
--
-- Correction d'une clôture faite par erreur (R10) : pas de bouton dans
-- l'appli. Claude prépare la correction au cas par cas ; elle se lance dans
-- l'éditeur SQL de Supabase après
--   set local digital_football.correction_cloture = 'on';
-- (sans effet pour les utilisateurs de l'appli).
--
-- Garde-fous : une seule transaction. Si un contrôle d'entrée ou de sortie
-- échoue, rien n'est modifié (message « ARRÊT : … »).
--
-- NE PAS EXÉCUTER SANS VALIDATION EXPLICITE.

begin;

-- ─────────────────────────────────────────────────────────────────────────
-- 0. Contrôles d'entrée.
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_f text;
  v_h text;
begin
  -- Bloc 2 en place, à l'identique (empreinte des 16 fonctions de P2.02).
  if (select count(*) from pg_proc where obj_description(oid, 'pg_proc') like 'digital-football:espace-sponsor-etape3%') <> 12 then
    raise exception 'ARRÊT : le bloc 2 n''est pas appliqué, ou le bloc 3 l''est déjà. Rien n''a été modifié.';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || md5(pg_get_functiondef(p.oid)), '|' order by p.oid::regprocedure::text))
      from pg_proc p
      where p.pronamespace = 'public'::regnamespace
        and p.oid::regprocedure::text in (
          'compter_affichages(uuid,text,uuid[])', 'encarts_a_valider(uuid)', 'fiche_club_sponsor(uuid)',
          'mon_encart_sponsor(uuid)', 'refuser_encart(uuid,text)', 'regler_encarts_sponsor(uuid,boolean,text,numeric)',
          'soumettre_encart(uuid,text,text,text,text,boolean)', 'sponsor_encart_json(sponsor_encarts)',
          'sponsor_encart_visible(uuid)', 'sponsor_visuel_encart_ok(text,uuid)', 'sponsors_bandeau(uuid,text)',
          'sponsors_contrat_version_maj()', 'sponsors_nb_membres_club(uuid)',
          'stats_audience_partenariat(uuid,text,date,date)', 'stats_partenariat(uuid,text,date,date)', 'valider_encart(uuid)'))
     is distinct from '244e0849ef92668e9f02d512e82275c1' then
    raise exception 'ARRÊT : les fonctions du bloc 2 ont changé depuis leur vérification. Rien n''a été modifié.';
  end if;

  -- Rien du bloc 3.
  if to_regprocedure('public.cloturer_partenariat(uuid,text)') is not null
     or to_regprocedure('public.sponsors_verrou_cloture()') is not null then
    raise exception 'ARRÊT : le bloc 3 est déjà appliqué. Rien n''a été modifié.';
  end if;
  -- Un seul déclencheur sur sponsors : celui des versions du contrat.
  if (select string_agg(tgname, ',' order by tgname) from pg_trigger
      where tgrelid = 'public.sponsors'::regclass and not tgisinternal) is distinct from 'sponsors_contrat_version' then
    raise exception 'ARRÊT : déclencheurs inattendus sur sponsors. Rien n''a été modifié.';
  end if;
  -- Aucune fiche clôturée.
  if exists (select 1 from public.sponsors where cloture_le is not null or cloture_par is not null) then
    raise exception 'ARRÊT : une fiche est déjà clôturée. Rien n''a été modifié.';
  end if;

  -- Fonctions remplacées (7) et fonctions dont la sécurité dépend de celles-ci
  -- sans être modifiées (caisse, carte, offres, accès) : exactement celles
  -- lues le 2026-12-29.
  for v_f, v_h in
    select * from (values
      -- remplacées
      ('public.offre_qr_en_vigueur(uuid)',                  'e4985b5ea68d8d32419bb94822dbb876'),
      ('public.offre_qr_verifier_regles(uuid)',             '14f811f786ac33acaeef3d9232fe7e8e'),
      ('public.offre_qr_de_fiche(uuid)',                    '8b898c9373cdd8e1dcfcded28df8db36'),
      ('public.mes_clubs_sponsor()',                        'bd49d13c40c65a5fef8bbe370382e32e'),
      ('public.sponsors_clic_autorise(uuid,uuid)',          '0ad2c5aeb50d77a9a3fd23b0f4c98642'),
      ('public.creer_invitation_sponsor(uuid,text)',        '4c3e04199ed363749f75d3454315090e'),
      ('public.sponsor_portail(uuid)',                      '07d1a7ec8981aa5ffe541c72ac075f58'),
      -- inchangées, couvertes par les précédentes ou par le verrou
      ('public.caisse_analyser(text,uuid,uuid,boolean)',    'e045ddfd1d9aedfee3ebfe89cde9c431'),
      ('public.valider_passage(text,numeric,boolean)',      'a3742712ecde7fa51b2df7ccdc390a71'),
      ('public.verifier_carte(text)',                       'e0d6666c102560d0c1dbd78d7d4de790'),
      ('public.mes_avantages()',                            '07094cb08f982e1232561997397fc512'),
      ('public.offres_qr_club(uuid)',                       '863145689ae0e01a8de8c973ecd9a820'),
      ('public.sauver_offre_qr(uuid,text,numeric,text,date,date,boolean,boolean)', '0ab06a5fb82f4a58a00908c95b6bf04e'),
      ('public.soumettre_offre_qr(uuid)',                   'a4df6dd8a05620a26b70f8565c3842a9'),
      ('public.publier_offre_qr(uuid)',                     '28a00abca1ba7e7510577745ef78fc14'),
      ('public.retirer_offre_qr(uuid)',                     '89de400bf565fe577010c1e27845c420'),
      ('public.confirmer_contrat_sponsor(uuid,integer)',    'bdf4ac27ffce820dfba87021b9d05184'),
      ('public.accepter_invitation_sponsor(uuid)',          '7c0f1aeed267d33818b1fcb17dbc769e'),
      ('public.retirer_acces_sponsor(uuid)',                'adccf669925252424330fb3a6567c3ce'),
      ('public.demander_renouvellement_sponsor(uuid)',      '8326ddae70bd1008a79754dce9154534'),
      ('public.sponsors_peut_acceder(uuid,boolean)',        '80b91f7549f99f6b895c3947b61534a4'),
      ('public.outil_ferme(text[],text[])',                 'ea116772d2b679e6ebf479c1c4d3c545'),
      ('public.sponsor_compte_gerant_id()',                 'db0c66e67a4865ba6c97125bad2c1a4a'),
      ('public.sponsor_compte_actif_id()',                  '0767f21ee972031b93dd43db6e034969'),
      ('public.avantages_aujourdhui()',                     'a3d572b228ec1468279b5bc01103c3ee'),
      ('public.sponsor_secteur_regle(text)',                '756ea673894f48eb6112441b5ce75201')
    ) t(f, h)
  loop
    if to_regprocedure(v_f) is null then
      raise exception 'ARRÊT : la fonction % est absente. Rien n''a été modifié.', v_f;
    end if;
    if md5(pg_get_functiondef(to_regprocedure(v_f))) is distinct from v_h then
      raise exception 'ARRÊT : la fonction % a changé depuis le 2026-12-29. Rien n''a été modifié.', v_f;
    end if;
  end loop;

  foreach v_f in array array['public.sponsor_offres_qr','public.sponsor_invitations','public.sponsor_encarts',
                             'public.sponsor_passages','public.comptes_sponsors'] loop
    if to_regclass(v_f) is null then
      raise exception 'ARRÊT : la table % est absente. Rien n''a été modifié.', v_f;
    end if;
  end loop;
end $$;

-- Photo avant : offres en vigueur et montants du portail, comparés en fin de
-- script (aucune fiche n'est clôturée, rien ne doit bouger).
create temporary table b3_avant on commit drop as
select o.id as offre_id, public.offre_qr_en_vigueur(o.id) as en_vigueur
from public.sponsor_offres_qr o;
create temporary table b3_portail_avant on commit drop as
select s.id, (select p.montant_contrat from public.sponsor_portail(s.acces_token) p) as montant
from public.sponsors s where s.acces_token is not null;

-- ─────────────────────────────────────────────────────────────────────────
-- A. Verrou des fiches clôturées (R11).
-- ─────────────────────────────────────────────────────────────────────────
-- SECURITY INVOKER volontairement : le test « current_user » distingue
-- l'appli (rôles authenticated et anon, refusés) des fonctions de la base et
-- des effacements en cascade (exécutés par le propriétaire de la table).
-- Nommé pour passer APRÈS sponsors_contrat_version (ordre alphabétique) : il
-- annule l'effet de ce dernier sur une fiche clôturée.
create function public.sponsors_verrou_cloture()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_libres constant text[] := array['compte_sponsor_id','niveau_id','cloture_par','reconduit_depuis',
                                    'contrat_confirme_le','contrat_version'];
begin
  if old.cloture_le is null then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  -- Correction décidée par Kevin, dans l'éditeur SQL (jamais depuis l'appli).
  if current_user not in ('authenticated', 'anon')
     and coalesce(current_setting('digital_football.correction_cloture', true), '') = 'on' then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    if current_user in ('authenticated', 'anon') then
      raise exception using message = 'PARTENARIAT_CLOTURE',
        detail = 'Ce partenariat est clôturé : sa fiche ne peut pas être supprimée, ses chiffres restent consultables par le club et le sponsor.';
    end if;
    return old;   -- suppression du compte du club (cascade)
  end if;

  -- UPDATE sans aucun changement : sans effet, accepté.
  if to_jsonb(new) = to_jsonb(old) then
    return new;
  end if;

  if current_user not in ('authenticated', 'anon') then
    -- Niveau supprimé (mise à vide en cascade) : la fiche clôturée garde sa
    -- version et sa confirmation.
    if new.niveau_id is distinct from old.niveau_id then
      new.contrat_version     := old.contrat_version;
      new.contrat_confirme_le := case when new.compte_sponsor_id is null then null else old.contrat_confirme_le end;
    end if;
    -- Seuls des liens peuvent s'effacer ; tout le reste est identique.
    if (to_jsonb(new) - v_libres) = (to_jsonb(old) - v_libres)
       and (new.compte_sponsor_id is null or new.compte_sponsor_id = old.compte_sponsor_id)
       and (new.niveau_id         is null or new.niveau_id         = old.niveau_id)
       and (new.cloture_par       is null or new.cloture_par       = old.cloture_par)
       and (new.reconduit_depuis  is null or new.reconduit_depuis  = old.reconduit_depuis)
       and new.contrat_version = old.contrat_version
       and (new.contrat_confirme_le is not distinct from old.contrat_confirme_le
            or (new.contrat_confirme_le is null and new.compte_sponsor_id is null)) then
      return new;
    end if;
  end if;

  raise exception using message = 'PARTENARIAT_CLOTURE',
    detail = 'Ce partenariat est clôturé : sa fiche ne peut plus être modifiée.';
end;
$$;
revoke all on function public.sponsors_verrou_cloture() from public, anon, authenticated, service_role;
comment on function public.sponsors_verrou_cloture() is
  'digital-football:espace-sponsor-etape3 (interne) — fiche clôturée en lecture seule (bloc 3)';

create trigger sponsors_verrou_cloture
  before update or delete on public.sponsors
  for each row execute function public.sponsors_verrou_cloture();

-- ─────────────────────────────────────────────────────────────────────────
-- B. Clôture (R10, R11).
-- ─────────────────────────────────────────────────────────────────────────
create function public.cloturer_partenariat(p_sponsor_id uuid, p_confirmation text)
returns table(sponsor_id uuid, cloture_le timestamptz, offres_retirees integer,
              encarts_archives integer, invitations_annulees integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  v_s    public.sponsors%rowtype;
  v_now  timestamptz := now();
  v_o    integer;
  v_e    integer;
  v_i    integer;
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;

  select * into v_s from public.sponsors s
  where p_sponsor_id is not null and s.id = p_sponsor_id
  for update;
  if v_s.id is null or not public.sponsors_peut_acceder(v_s.club_id, true) then
    raise exception using message = 'ACCES_REFUSE', detail = 'Vous ne pouvez pas clôturer ce partenariat.';
  end if;
  if public.outil_ferme('{}'::text[], '{finances}'::text[]) then
    raise exception using message = 'OUTIL_FERME', detail = 'L''outil Finances n''est pas inclus dans votre formule.';
  end if;

  -- Déjà clôturée (double clic) : rien ne change.
  if v_s.cloture_le is not null then
    return query select v_s.id, v_s.cloture_le, 0, 0, 0;
    return;
  end if;

  -- Confirmation : le nom de l'entreprise retapé (majuscules, espaces en
  -- trop et apostrophe typographique du téléphone acceptés).
  if p_confirmation is null
     or lower(regexp_replace(btrim(translate(p_confirmation, '’‘', '''''')), '\s+', ' ', 'g'))
        <> lower(regexp_replace(btrim(translate(v_s.entreprise, '’‘', '''''')), '\s+', ' ', 'g')) then
    raise exception using message = 'CONFIRMATION_INVALIDE',
      detail = 'Tapez le nom de l''entreprise exactement comme sur la fiche pour confirmer la clôture.';
  end if;

  -- Offre QR retirée : elle disparaît de la carte des adhérents et la caisse
  -- la refuse.
  update public.sponsor_offres_qr o
     set statut = 'retiree', retiree_le = v_now, retiree_par = v_uid, modifie_le = v_now
   where o.sponsor_id = v_s.id and o.statut <> 'retiree';
  get diagnostics v_o = row_count;

  -- Encarts en ligne ou en attente : archivés (rien n'est effacé).
  update public.sponsor_encarts e
     set statut = 'archive', archive_le = v_now
   where e.sponsor_id = v_s.id and e.statut in ('en_ligne', 'soumis');
  get diagnostics v_e = row_count;

  -- Liens d'invitation encore ouverts : annulés.
  update public.sponsor_invitations i
     set statut = 'annulee'
   where i.sponsor_id = v_s.id and i.statut = 'en_attente';
  get diagnostics v_i = row_count;

  -- En dernier : à partir d'ici la fiche est verrouillée.
  update public.sponsors s
     set cloture_le = v_now, cloture_par = v_uid
   where s.id = v_s.id;

  return query select v_s.id, v_now, v_o, v_e, v_i;
end;
$$;
revoke all on function public.cloturer_partenariat(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.cloturer_partenariat(uuid, text) to authenticated;
comment on function public.cloturer_partenariat(uuid, text) is 'digital-football:espace-sponsor-etape3';

-- ─────────────────────────────────────────────────────────────────────────
-- C. Fonctions existantes : test « non clôturé » ajouté.
--    Chaque définition est celle de la production lue le 2026-12-29 ; seules
--    les lignes marquées « bloc 3 » changent. Droits et commentaires gardés.
-- ─────────────────────────────────────────────────────────────────────────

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
      and s.cloture_le is null   -- bloc 3
      -- bloc 3 : un partenariat clôturé coupe aussi les offres des fiches plus
      -- anciennes du même sponsor dans ce club (saisons précédentes).
      and not exists (
        select 1 from public.sponsors s2
        where s2.club_id = s.club_id
          and s2.compte_sponsor_id = s.compte_sponsor_id
          and s2.id <> s.id
          and s2.cloture_le is not null
          and (s2.saison, coalesce(s2.created_at, '-infinity'::timestamptz), s2.id)
              > (s.saison, coalesce(s.created_at, '-infinity'::timestamptz), s.id))
      and c.statut = 'actif'
      and c.cgu_acceptees_le is not null
      and public.sponsor_secteur_regle(c.secteur) in ('ok','validation')
      and c.secteur <> 'jeux_argent'
      and (c.secteur <> 'alcool' or (o.declaration_non_alcool and o.reservee_majeurs))
  )
$function$;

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
  v_cloture timestamptz;   -- bloc 3
  v_auj    date := public.avantages_aujourdhui();
begin
  select * into v_o from public.sponsor_offres_qr o where o.id = p_offre_id;
  if not found then
    raise exception using message = 'OFFRE_INCONNUE', detail = 'Cette offre n''existe pas.';
  end if;
  select s.date_fin, s.compte_sponsor_id, s.cloture_le into v_fin, v_compte, v_cloture   -- bloc 3
  from public.sponsors s where s.id = v_o.sponsor_id;
  if v_cloture is not null then   -- bloc 3
    raise exception using message = 'PARTENARIAT_CLOTURE',
      detail = 'Ce partenariat est clôturé : l''offre ne peut plus être modifiée ni publiée.';
  end if;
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
    select s.id, s.date_fin, s.cloture_le, c.secteur, c.cgu_acceptees_le   -- bloc 3 : cloture_le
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
    (f.cloture_le is not null   -- bloc 3
     or (f.date_fin is not null and f.date_fin < public.avantages_aujourdhui()))
  from f
  left join o on true
$function$;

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
      when f.cloture_le is not null then 'cloture'   -- bloc 3
      when f.date_fin is not null and f.date_fin < current_date then 'termine'
      when coalesce(f.demande_renouvellement, false)
           or (f.date_fin is not null and f.date_fin <= current_date + 60) then 'a_renouveler'
      else 'actif'
    end,
    (f.contrat_confirme_le is null and f.cloture_le is null),   -- bloc 3 : rien à confirmer après clôture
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
        and s.cloture_le is null   -- bloc 3
    )
$function$;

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
  v_cloture timestamptz;   -- bloc 3
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;

  select s.club_id, s.compte_sponsor_id, s.cloture_le into v_club, v_compte, v_cloture   -- bloc 3
  from public.sponsors s
  where s.id = p_sponsor_id
  for update;
  if not found or not public.sponsors_peut_acceder(v_club, true) then
    raise exception using message = 'ACCES_REFUSE', detail = 'Vous ne pouvez pas gérer l''accès de ce sponsor.';
  end if;
  if public.outil_ferme('{}'::text[], '{finances}'::text[]) then
    raise exception using message = 'OUTIL_FERME', detail = 'L''outil Finances n''est pas inclus dans votre formule.';
  end if;
  if v_cloture is not null then   -- bloc 3
    raise exception using message = 'PARTENARIAT_CLOTURE',
      detail = 'Ce partenariat est clôturé : on ne peut plus inviter le sponsor sur cette fiche.';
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
    -- bloc 3 : total dû = contrat + encarts payants (R7), vide si les deux le sont
    case when s.montant_contrat is null and s.encarts_montant = 0 then null
         else coalesce(s.montant_contrat, 0) + s.encarts_montant end::numeric,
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

-- ─────────────────────────────────────────────────────────────────────────
-- D. Contrôles de sortie (au moindre écart : ARRÊT, rien n'est gardé).
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_f text;
begin
  -- Objets du bloc 3.
  if to_regprocedure('public.cloturer_partenariat(uuid,text)') is null
     or to_regprocedure('public.sponsors_verrou_cloture()') is null then
    raise exception 'ARRÊT : fonctions du bloc 3 absentes.';
  end if;
  if not exists (select 1 from pg_trigger t
                 where t.tgrelid = 'public.sponsors'::regclass and t.tgname = 'sponsors_verrou_cloture'
                   and not t.tgisinternal and t.tgenabled = 'O'
                   and t.tgfoid = 'public.sponsors_verrou_cloture()'::regprocedure
                   and (t.tgtype & 2) = 2      -- BEFORE
                   and (t.tgtype & 1) = 1      -- FOR EACH ROW
                   and (t.tgtype & 8) = 8      -- DELETE
                   and (t.tgtype & 16) = 16)   -- UPDATE
  then
    raise exception 'ARRÊT : verrou des fiches clôturées mal posé.';
  end if;
  -- Ordre des déclencheurs : le verrou passe après celui des versions.
  if (select string_agg(tgname, ',' order by tgname) from pg_trigger
      where tgrelid = 'public.sponsors'::regclass and not tgisinternal) <> 'sponsors_contrat_version,sponsors_verrou_cloture' then
    raise exception 'ARRÊT : déclencheurs de sponsors inattendus.';
  end if;
  if (select prosecdef from pg_proc where oid = 'public.sponsors_verrou_cloture()'::regprocedure) then
    raise exception 'ARRÊT : le verrou ne doit pas être SECURITY DEFINER.';
  end if;
  if not (select prosecdef and coalesce('search_path=""' = any (proconfig), false)
          from pg_proc where oid = 'public.cloturer_partenariat(uuid,text)'::regprocedure)
     or not coalesce((select 'search_path=""' = any (proconfig) from pg_proc
                      where oid = 'public.sponsors_verrou_cloture()'::regprocedure), false) then
    raise exception 'ARRÊT : réglages de sécurité des fonctions du bloc 3 incorrects.';
  end if;

  -- Droits : clôture pour les connectés seulement ; verrou fermé.
  if not has_function_privilege('authenticated', 'public.cloturer_partenariat(uuid,text)', 'EXECUTE')
     or has_function_privilege('anon', 'public.cloturer_partenariat(uuid,text)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.sponsors_verrou_cloture()', 'EXECUTE')
     or has_function_privilege('anon', 'public.sponsors_verrou_cloture()', 'EXECUTE') then
    raise exception 'ARRÊT : droits des fonctions du bloc 3 incorrects.';
  end if;
  if exists (select 1 from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
             where p.oid in ('public.cloturer_partenariat(uuid,text)'::regprocedure, 'public.sponsors_verrou_cloture()'::regprocedure)
               and a.grantee = 0) then
    raise exception 'ARRÊT : une fonction du bloc 3 est ouverte à tout le monde.';
  end if;

  -- Fonctions remplacées : mêmes droits qu'avant (anon seulement sur le
  -- portail, comme aujourd'hui), mêmes colonnes renvoyées.
  foreach v_f in array array[
    'public.offre_qr_de_fiche(uuid)', 'public.mes_clubs_sponsor()', 'public.sponsors_clic_autorise(uuid,uuid)',
    'public.creer_invitation_sponsor(uuid,text)', 'public.sponsor_portail(uuid)'] loop
    if not has_function_privilege('authenticated', to_regprocedure(v_f), 'EXECUTE') then
      raise exception 'ARRÊT : % n''est plus exécutable par les utilisateurs connectés.', v_f;
    end if;
  end loop;
  foreach v_f in array array['public.offre_qr_en_vigueur(uuid)', 'public.offre_qr_verifier_regles(uuid)'] loop
    if has_function_privilege('authenticated', to_regprocedure(v_f), 'EXECUTE')
       or has_function_privilege('anon', to_regprocedure(v_f), 'EXECUTE') then
      raise exception 'ARRÊT : la fonction interne % est ouverte.', v_f;
    end if;
  end loop;
  if has_function_privilege('anon', 'public.offre_qr_de_fiche(uuid)', 'EXECUTE')
     or has_function_privilege('anon', 'public.mes_clubs_sponsor()', 'EXECUTE')
     or has_function_privilege('anon', 'public.creer_invitation_sponsor(uuid,text)', 'EXECUTE')
     or not has_function_privilege('anon', 'public.sponsor_portail(uuid)', 'EXECUTE') then
    raise exception 'ARRÊT : droits anon des fonctions remplacées modifiés.';
  end if;
  if pg_get_function_result('public.sponsor_portail(uuid)'::regprocedure) <> 'TABLE(entreprise text, date_signature text, date_fin text, montant_contrat numeric, paiements jsonb, contreparties_suivi jsonb, documents jsonb, demande_renouvellement boolean, club_nom text, club_avatar_url text, club_couleur text)'
     or pg_get_function_result('public.mes_clubs_sponsor()'::regprocedure) <> 'TABLE(sponsor_id uuid, entreprise text, saison text, club_nom text, club_avatar_url text, club_couleur text, date_fin date, statut_contrat text, contrat_a_confirmer boolean, autres_saisons jsonb)'
     or pg_get_function_result('public.offre_qr_de_fiche(uuid)'::regprocedure) not like 'TABLE(sponsor_id uuid, offre_id uuid, %, declaration_alcool_requise boolean, contrat_termine boolean)'
     or pg_get_function_result('public.creer_invitation_sponsor(uuid,text)'::regprocedure) <> 'TABLE(jeton uuid, expire_le timestamp with time zone)' then
    raise exception 'ARRÊT : colonnes renvoyées modifiées.';
  end if;

  -- Contrôle automatique : toute fonction qui lit la fin du contrat d'une
  -- fiche tient compte de la clôture (directement ou par les fonctions
  -- d'offre), sauf les lectures de chiffres, gardées après clôture (R11).
  select string_agg(p.proname, ', ') into v_f
  from pg_proc p
  where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
    and p.prosrc ~* 'public\.sponsors\y' and p.prosrc ~* 'date_fin'
    and p.prosrc !~* '(cloture_le|offre_qr_en_vigueur|offre_qr_verifier_regles)'
    and p.proname not in ('stats_partenariat', 'stats_audience_partenariat', 'export_passages_partenariat',
                          'sponsor_portail');
  if v_f is not null then
    raise exception 'ARRÊT : fonction(s) qui testent la fin du contrat sans la clôture : %.', v_f;
  end if;
  -- Toute fonction qui écrit une offre, un achat ou un encart passe par un
  -- contrôle de clôture, sauf retrait d'offre, annulation d'achat et purge.
  select string_agg(p.proname, ', ') into v_f
  from pg_proc p
  where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
    and p.prosrc ~* '(insert\s+into|update|delete\s+from)\s+public\.(sponsor_offres_qr|sponsor_passages|sponsor_encarts)\y'
    and p.prosrc !~* '(cloture_le|offre_qr_verifier_regles|caisse_analyser)'
    and p.proname not in ('retirer_offre_qr', 'annuler_passage', 'purger_liens_passages');
  if v_f is not null then
    raise exception 'ARRÊT : fonction(s) qui écrivent sans contrôle de clôture : %.', v_f;
  end if;
  if (select prosrc from pg_proc where oid = 'public.caisse_analyser(text,uuid,uuid,boolean)'::regprocedure) !~ 'offre_qr_en_vigueur'
     or (select prosrc from pg_proc where oid = 'public.offre_qr_en_vigueur(uuid)'::regprocedure) !~ 's\.cloture_le is null' then
    raise exception 'ARRÊT : la caisse ne passe plus par le test de clôture.';
  end if;

  -- Rien n'a bougé pour les fiches existantes (aucune n'est clôturée).
  if exists (select 1 from public.sponsors where cloture_le is not null) then
    raise exception 'ARRÊT : une fiche est clôturée par le script.';
  end if;
  if exists (select 1 from b3_avant a where public.offre_qr_en_vigueur(a.offre_id) is distinct from a.en_vigueur)
     or (select count(*) from b3_avant) <> (select count(*) from public.sponsor_offres_qr) then
    raise exception 'ARRÊT : l''état d''une offre a changé.';
  end if;
  if exists (select 1 from b3_portail_avant a
             where (select p.montant_contrat from public.sponsor_portail(
                      (select s.acces_token from public.sponsors s where s.id = a.id)) p) is distinct from a.montant) then
    raise exception 'ARRÊT : un montant du portail partenaire a changé.';
  end if;

  -- Les nouvelles fonctions ne lisent aucune donnée privée.
  if exists (select 1 from pg_proc
             where oid in ('public.cloturer_partenariat(uuid,text)'::regprocedure, 'public.sponsors_verrou_cloture()'::regprocedure)
               and prosrc ~* '(\.notes|acces_token|contact_)') then
    raise exception 'ARRÊT : une fonction du bloc 3 lit une donnée privée.';
  end if;
  if (select count(*) from pg_proc
      where obj_description(oid, 'pg_proc') like 'digital-football:espace-sponsor-etape3%') <> 14 then
    raise exception 'ARRÊT : 14 fonctions marquées étape 3 attendues (12 du bloc 2, 2 du bloc 3).';
  end if;
end $$;

commit;
