-- Espace sponsor, étape 3 — BLOC 4 : reconduction d'un partenariat et
-- versions du contrat.
--
-- PRÉREQUIS : bloc 3 en production (vérification parties 1 à 3 à 37 sur 37)
-- et sauvegarde Supabase faite juste avant (sauvegarder.sh).
-- Source : PLAN-espace-sponsor-etape3.md, décisions « Reconduction » et
-- « Versions du contrat », R12, R13, R14 (validées le 2026-12-29).
--
-- Ce que le script ajoute (rien n'est visible dans l'appli tant que les écrans
-- des blocs 11 et 12 ne sont pas faits ; aucune fiche n'est modifiée par ce
-- script) :
--   Club     reconduire_partenariat(fiche) : crée la fiche de la saison
--            suivante pour un sponsor qui a un compte rattaché, sans nouvelle
--            invitation. Recopie : contact, niveau, montant, réglages et
--            montant des encarts, visuels et place au bandeau, encart en
--            ligne (R12), offre QR. Le sponsor doit reconfirmer les termes
--            (version 1, non confirmée). Paiements, documents, dates et suivi
--            des contreparties repartent vides, comme le renouvellement
--            actuel. Fiche sans compte sponsor : refusée, l'écran garde le
--            renouvellement actuel (R13). Fiche clôturée : refusée.
--   Offre    l'offre recopiée garde son état côté sponsor : une offre
--            publiée arrive « à publier » chez le club (il la republie),
--            un brouillon reste un brouillon. Elle commence aujourd'hui (ou à
--            sa date de début si elle est plus tard) et finit un an après
--            l'ancienne fin.
--   Versions déclencheur sponsors_versions_photo : quand le club modifie les
--            termes d'un contrat que le sponsor avait confirmé, la version
--            confirmée est gardée (R14). versions_contrat_fiche(fiche) les
--            montre au club et au gérant du sponsor, avec ce qui a changé.
--
-- Ce que le script modifie dans l'existant (mêmes colonnes renvoyées, mêmes
-- droits ; aucun changement tant qu'aucun partenariat n'est reconduit) :
--   publier_offre_qr  quand le club publie l'offre d'une saison, l'offre des
--                     saisons précédentes du même sponsor dans ce club est
--                     retirée : l'adhérent ne voit qu'une offre par sponsor.
--                     Publier l'offre d'une saison plus ancienne que celle
--                     déjà publiée est refusé (OFFRE_SAISON_SUIVANTE).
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
  -- Blocs 2 et 3 en place, à l'identique (empreintes de P2.02 et P3.04).
  if (select count(*) from pg_proc where obj_description(oid, 'pg_proc') like 'digital-football:espace-sponsor-etape3%') <> 14 then
    raise exception 'ARRÊT : le bloc 3 n''est pas appliqué, ou le bloc 4 l''est déjà. Rien n''a été modifié.';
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
  if (select md5(string_agg(p.oid::regprocedure::text || md5(pg_get_functiondef(p.oid)), '|' order by p.oid::regprocedure::text))
      from pg_proc p
      where p.pronamespace = 'public'::regnamespace
        and p.oid::regprocedure::text in (
          'cloturer_partenariat(uuid,text)', 'sponsors_verrou_cloture()', 'offre_qr_en_vigueur(uuid)',
          'offre_qr_verifier_regles(uuid)', 'offre_qr_de_fiche(uuid)', 'mes_clubs_sponsor()',
          'sponsors_clic_autorise(uuid,uuid)', 'creer_invitation_sponsor(uuid,text)', 'sponsor_portail(uuid)'))
     is distinct from 'b1c590094dfbae1304d3e49779e86282' then
    raise exception 'ARRÊT : les fonctions du bloc 3 ont changé depuis leur vérification. Rien n''a été modifié.';
  end if;

  -- Rien du bloc 4.
  if to_regprocedure('public.reconduire_partenariat(uuid)') is not null
     or to_regprocedure('public.versions_contrat_fiche(uuid)') is not null
     or to_regprocedure('public.sponsors_photo_version()') is not null
     or to_regprocedure('public.sponsor_termes_contrat(public.sponsors)') is not null then
    raise exception 'ARRÊT : le bloc 4 est déjà appliqué. Rien n''a été modifié.';
  end if;
  if (select string_agg(tgname, ',' order by tgname) from pg_trigger
      where tgrelid = 'public.sponsors'::regclass and not tgisinternal)
     is distinct from 'sponsors_contrat_version,sponsors_verrou_cloture' then
    raise exception 'ARRÊT : déclencheurs inattendus sur sponsors. Rien n''a été modifié.';
  end if;
  -- Aucune reconduction, aucune version gardée (seul ce bloc en écrit).
  if exists (select 1 from public.sponsors where reconduit_depuis is not null)
     or exists (select 1 from public.sponsor_contrat_versions)
     or exists (select 1 from public.sponsor_encarts where recopie_de is not null) then
    raise exception 'ARRÊT : une reconduction ou une version existe déjà. Rien n''a été modifié.';
  end if;

  -- Fonction remplacée et fonctions dont ce bloc dépend sans les modifier :
  -- exactement celles lues le 2026-12-29.
  for v_f, v_h in
    select * from (values
      -- remplacée
      ('public.publier_offre_qr(uuid)',                     '28a00abca1ba7e7510577745ef78fc14'),
      -- inchangées
      ('public.stats_fiche_acces(uuid)',                    '40f01624efa2f2b7497b877e215c76a2'),
      ('public.sponsors_peut_acceder(uuid,boolean)',        '80b91f7549f99f6b895c3947b61534a4'),
      ('public.outil_ferme(text[],text[])',                 'ea116772d2b679e6ebf479c1c4d3c545'),
      ('public.sponsor_compte_gerant_id()',                 'db0c66e67a4865ba6c97125bad2c1a4a'),
      ('public.avantages_aujourdhui()',                     'a3d572b228ec1468279b5bc01103c3ee'),
      ('public.caisse_analyser(text,uuid,uuid,boolean)',    'e045ddfd1d9aedfee3ebfe89cde9c431'),
      ('public.mes_avantages()',                            '07094cb08f982e1232561997397fc512'),
      ('public.offres_qr_club(uuid)',                       '863145689ae0e01a8de8c973ecd9a820'),
      ('public.sauver_offre_qr(uuid,text,numeric,text,date,date,boolean,boolean)', '0ab06a5fb82f4a58a00908c95b6bf04e'),
      ('public.soumettre_offre_qr(uuid)',                   'a4df6dd8a05620a26b70f8565c3842a9'),
      ('public.retirer_offre_qr(uuid)',                     '89de400bf565fe577010c1e27845c420'),
      ('public.confirmer_contrat_sponsor(uuid,integer)',    'bdf4ac27ffce820dfba87021b9d05184'),
      ('public.accepter_invitation_sponsor(uuid)',          '7c0f1aeed267d33818b1fcb17dbc769e'),
      ('public.retirer_acces_sponsor(uuid)',                'adccf669925252424330fb3a6567c3ce')
    ) t(f, h)
  loop
    if to_regprocedure(v_f) is null then
      raise exception 'ARRÊT : fonction % absente. Rien n''a été modifié.', v_f;
    end if;
    if md5(pg_get_functiondef(to_regprocedure(v_f))) <> v_h then
      raise exception 'ARRÊT : la fonction % a changé depuis sa lecture du 2026-12-29. Rien n''a été modifié.', v_f;
    end if;
  end loop;
end $$;

-- Photo de l'état avant, pour les contrôles de sortie.
create temporary table b4_fiches_avant on commit drop as
  select s.id, to_jsonb(s) as ligne from public.sponsors s;
create temporary table b4_offres_avant on commit drop as
  select o.id, to_jsonb(o) as ligne, public.offre_qr_en_vigueur(o.id) as en_vigueur from public.sponsor_offres_qr o;
create temporary table b4_encarts_avant on commit drop as
  select e.id, to_jsonb(e) as ligne from public.sponsor_encarts e;

-- ─────────────────────────────────────────────────────────────────────────
-- 1. Termes du contrat d'une fiche (interne) : ceux que suit le déclencheur
--    des versions (montant, dates, niveau, contreparties, encarts). Aucune
--    note, aucun contact, aucun paiement.
-- ─────────────────────────────────────────────────────────────────────────
create function public.sponsor_termes_contrat(p public.sponsors)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'montant_contrat', p.montant_contrat,
    'date_signature',  p.date_signature,
    'date_fin',        p.date_fin,
    'niveau_id',       p.niveau_id,
    'niveau_nom',      (select n.nom from public.niveaux_partenariat n where n.id = p.niveau_id),
    'encarts_mode',    p.encarts_mode,
    'encarts_montant', p.encarts_montant,
    -- Même lecture et même ordre que le déclencheur des versions.
    'contreparties',   (select coalesce(jsonb_agg(jsonb_build_object('id', e->'id', 'label', e->'label', 'echeance', e->'echeance')
                                                  order by coalesce(e->>'id', ''), coalesce(e->>'label', ''), coalesce(e->>'echeance', '')),
                                        '[]'::jsonb)
                        from jsonb_array_elements(case when jsonb_typeof(p.contreparties_suivi) = 'array'
                                                       then p.contreparties_suivi else '[]'::jsonb end) e)
  )
$$;
revoke all on function public.sponsor_termes_contrat(public.sponsors) from public, anon, authenticated, service_role;
comment on function public.sponsor_termes_contrat(public.sponsors) is 'digital-football:espace-sponsor-etape3 (interne)';

-- ─────────────────────────────────────────────────────────────────────────
-- 2. Versions du contrat (R14) : quand une modification fait passer le
--    contrat à la version suivante alors que le sponsor avait confirmé la
--    précédente, la version confirmée est gardée telle qu'il l'a vue.
--    Une fiche clôturée ne change jamais de version (verrou du bloc 3) :
--    rien n'est gardé pour elle.
-- ─────────────────────────────────────────────────────────────────────────
create function public.sponsors_photo_version()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.sponsor_contrat_versions (sponsor_id, version, termes, cree_par, confirmee_le)
  values (old.id, old.contrat_version,
          -- '_compte' : compte qui a confirmé, pour ne montrer à un sponsor
          -- que ses propres versions (jamais renvoyé).
          public.sponsor_termes_contrat(old) || jsonb_build_object('_compte', old.compte_sponsor_id),
          auth.uid(), old.contrat_confirme_le)
  on conflict (sponsor_id, version) do nothing;
  return null;
end;
$$;
revoke all on function public.sponsors_photo_version() from public, anon, authenticated, service_role;
comment on function public.sponsors_photo_version() is 'digital-football:espace-sponsor-etape3 (interne)';

-- Après les déclencheurs « avant » (versions puis verrou de clôture) : ne
-- s'exécute que si la modification a été acceptée.
create trigger sponsors_versions_photo
  after update on public.sponsors
  for each row
  when (new.contrat_version > old.contrat_version
        and old.contrat_confirme_le is not null
        and old.compte_sponsor_id is not null
        and old.cloture_le is null)
  execute function public.sponsors_photo_version();

-- ─────────────────────────────────────────────────────────────────────────
-- 3. versions_contrat_fiche : même lecture pour le club (rôles autorisés à
--    voir les sponsors) et pour le gérant du sponsor rattaché. Une ligne par
--    version gardée, plus la version actuelle ; « changements » compare
--    chaque version à la précédente gardée.
--    modifiee_le : date à laquelle les termes ont quitté la version gardée
--    précédente (création de la fiche pour la version 1).
-- ─────────────────────────────────────────────────────────────────────────
create function public.versions_contrat_fiche(p_sponsor_id uuid)
returns table(version integer, actuelle boolean, termes jsonb, confirmee_le timestamptz,
              modifiee_le timestamptz, remplacee_le timestamptz, changements jsonb)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_fiche  uuid;
  v_compte uuid;
  v_cote   text;
  v_cree   timestamptz;
begin
  -- Mêmes droits que les chiffres partagés (refus : NON_CONNECTE, ACCES_REFUSE).
  select x.fiche, x.compte, x.cote into v_fiche, v_compte, v_cote
  from public.stats_fiche_acces(p_sponsor_id) x;
  select s.created_at into v_cree from public.sponsors s where s.id = v_fiche;

  return query
  with
  lignes as (
    select v.version, false as actuelle, v.termes - '_compte' as termes,
           v.confirmee_le, v.cree_le as remplacee_le
    from public.sponsor_contrat_versions v
    where v.sponsor_id = v_fiche
      and (v_cote = 'club' or v.termes ->> '_compte' = v_compte::text)
    union all
    select s.contrat_version, true, public.sponsor_termes_contrat(s),
           s.contrat_confirme_le, null::timestamptz
    from public.sponsors s
    where s.id = v_fiche
  ),
  suite as (
    select l.*,
           lag(l.termes)       over w as prec,
           lag(l.remplacee_le) over w as prec_remplacee,
           row_number()        over w as rang
    from lignes l
    window w as (order by l.version, l.actuelle)
  )
  select x.version, x.actuelle, x.termes, x.confirmee_le,
         case when x.rang > 1 then x.prec_remplacee
              when x.version = 1 then v_cree end,
         x.remplacee_le,
         case when x.prec is null then '[]'::jsonb else (
           select coalesce(jsonb_agg(jsonb_build_object(
                    'terme', case when k = 'niveau_id' then 'niveau' else k end,
                    'avant', case when k = 'niveau_id' then x.prec -> 'niveau_nom' else x.prec -> k end,
                    'apres', case when k = 'niveau_id' then x.termes -> 'niveau_nom' else x.termes -> k end)
                    order by k), '[]'::jsonb)
           from (select jsonb_object_keys(x.termes || x.prec) as k) c
           where k <> 'niveau_nom'
             and (x.termes -> k) is distinct from (x.prec -> k))
         end
  from suite x
  order by x.version desc, x.actuelle desc;
end;
$$;
revoke all on function public.versions_contrat_fiche(uuid) from public, anon, authenticated, service_role;
grant execute on function public.versions_contrat_fiche(uuid) to authenticated;
comment on function public.versions_contrat_fiche(uuid) is 'digital-football:espace-sponsor-etape3';

-- ─────────────────────────────────────────────────────────────────────────
-- 4. reconduire_partenariat : la fiche de la saison suivante, sponsor
--    gardé, termes à reconfirmer. Double clic : renvoie la fiche déjà créée.
-- ─────────────────────────────────────────────────────────────────────────
create function public.reconduire_partenariat(p_sponsor_id uuid)
returns table(sponsor_id uuid, saison text, encart_recopie boolean, offre_recopiee boolean, deja_reconduit boolean)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid    uuid := auth.uid();
  v_s      public.sponsors%rowtype;
  v_id     uuid;
  v_saison text;
  v_y1     integer;
  v_y2     integer;
  v_e      public.sponsor_encarts%rowtype;
  v_o      public.sponsor_offres_qr%rowtype;
  v_auj    date := public.avantages_aujourdhui();
  v_debut  date;
  v_fin    date;
  v_enc    boolean := false;
  v_off    boolean := false;
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;

  select * into v_s from public.sponsors s
  where p_sponsor_id is not null and s.id = p_sponsor_id
  for update;
  if v_s.id is null or not public.sponsors_peut_acceder(v_s.club_id, true) then
    raise exception using message = 'ACCES_REFUSE', detail = 'Vous ne pouvez pas reconduire ce partenariat.';
  end if;
  if public.outil_ferme('{}'::text[], '{finances}'::text[]) then
    raise exception using message = 'OUTIL_FERME', detail = 'L''outil Finances n''est pas inclus dans votre formule.';
  end if;

  -- Déjà reconduite (double clic) : la fiche créée la première fois.
  select s.id, s.saison into v_id, v_saison from public.sponsors s where s.reconduit_depuis = v_s.id;
  if v_id is not null then
    return query select v_id, v_saison::text, false, false, true;
    return;
  end if;

  if v_s.cloture_le is not null then
    raise exception using message = 'PARTENARIAT_CLOTURE',
      detail = 'Ce partenariat est clôturé : il ne peut pas être reconduit. Créez une nouvelle fiche et invitez le sponsor.';
  end if;
  if v_s.compte_sponsor_id is null then
    raise exception using message = 'SANS_COMPTE_SPONSOR',
      detail = 'Aucun compte sponsor n''est rattaché à cette fiche : utilisez le renouvellement habituel.';
  end if;

  -- Saison suivante : « 2026-2027 » donne « 2027-2028 ».
  if v_s.saison !~ '^[0-9]{4}-[0-9]{4}$' then
    raise exception using message = 'SAISON_INVALIDE', detail = 'La saison de cette fiche n''est pas reconnue.';
  end if;
  v_y1 := split_part(v_s.saison, '-', 1)::integer;
  v_y2 := split_part(v_s.saison, '-', 2)::integer;
  if v_y2 <> v_y1 + 1 or v_y1 < 2000 or v_y1 > 2100 then
    raise exception using message = 'SAISON_INVALIDE', detail = 'La saison de cette fiche n''est pas reconnue.';
  end if;
  v_saison := (v_y1 + 1)::text || '-' || (v_y2 + 1)::text;

  -- Ce sponsor a déjà une fiche dans ce club pour cette saison ou une plus
  -- récente, ou une fiche du même nom existe déjà pour la saison suivante
  -- (par exemple créée avec le renouvellement habituel).
  if exists (select 1 from public.sponsors s
             where s.club_id = v_s.club_id
               and s.id <> v_s.id
               and ((s.compte_sponsor_id = v_s.compte_sponsor_id and s.saison >= v_saison)
                    or (s.saison = v_saison
                        and lower(btrim(s.entreprise)) = lower(btrim(v_s.entreprise))))) then
    raise exception using message = 'SAISON_DEJA_PRESENTE',
      detail = 'Ce sponsor a déjà une fiche pour la saison ' || v_saison || ' ou une saison plus récente.';
  end if;

  -- Nouvelle fiche : version 1, à confirmer par le sponsor.
  insert into public.sponsors
    (club_id, saison, entreprise, contact_nom, contact_email, contact_telephone, contact_role, role,
     niveau_id, montant_contrat, paiements,
     logo_url, banniere_url, lien_url, afficher_bandeau, ordre_bandeau,
     compte_sponsor_id, encarts_autorises, encarts_mode, encarts_montant, reconduit_depuis)
  values
    (v_s.club_id, v_saison, v_s.entreprise, v_s.contact_nom, v_s.contact_email, v_s.contact_telephone,
     v_s.contact_role, v_s.role,
     v_s.niveau_id, v_s.montant_contrat, '[]'::jsonb,
     v_s.logo_url, v_s.banniere_url, v_s.lien_url, v_s.afficher_bandeau, v_s.ordre_bandeau,
     v_s.compte_sponsor_id, v_s.encarts_autorises, v_s.encarts_mode, v_s.encarts_montant, v_s.id)
  returning id into v_id;

  -- Encart en ligne (déjà validé par le club) : recopié en ligne (R12).
  -- Un encart soumis non validé n'est pas recopié.
  select * into v_e from public.sponsor_encarts e
  where e.sponsor_id = v_s.id and e.statut = 'en_ligne';
  if v_e.id is not null then
    insert into public.sponsor_encarts
      (sponsor_id, logo_url, banniere_url, accroche, lien_url, declaration_non_alcool, statut,
       soumis_par, soumis_le, traite_par, traite_le, recopie_de)
    values
      (v_id, v_e.logo_url, v_e.banniere_url, v_e.accroche, v_e.lien_url, v_e.declaration_non_alcool, 'en_ligne',
       v_e.soumis_par, v_e.soumis_le, v_e.traite_par, v_e.traite_le, v_e.id);
    v_enc := true;
  end if;

  -- Offre QR : recopiée sans être publiée. Publiée ou envoyée : elle arrive
  -- « à publier » chez le club ; brouillon : reste un brouillon du sponsor.
  -- L'ancienne reste en vigueur jusqu'à la publication de la nouvelle.
  select * into v_o from public.sponsor_offres_qr o
  where o.sponsor_id = v_s.id and o.statut <> 'retiree';
  if v_o.id is not null then
    v_debut := greatest(v_o.date_debut, v_auj);
    v_fin   := (v_o.date_fin + interval '1 year')::date;
    if v_fin is not null and v_fin < v_debut then
      v_fin := null;
    end if;
    insert into public.sponsor_offres_qr
      (sponsor_id, type_remise, valeur, conditions, date_debut, date_fin, statut,
       reservee_majeurs, declaration_non_alcool, cree_par, soumise_le)
    values
      (v_id, v_o.type_remise, v_o.valeur, v_o.conditions, v_debut, v_fin,
       case when v_o.statut = 'brouillon' then 'brouillon' else 'soumise' end,
       v_o.reservee_majeurs, v_o.declaration_non_alcool, v_o.cree_par,
       case when v_o.statut = 'brouillon' then null else now() end);
    v_off := true;
  end if;

  return query select v_id, v_saison, v_enc, v_off, false;
end;
$$;
revoke all on function public.reconduire_partenariat(uuid) from public, anon, authenticated, service_role;
grant execute on function public.reconduire_partenariat(uuid) to authenticated;
comment on function public.reconduire_partenariat(uuid) is 'digital-football:espace-sponsor-etape3';

-- ─────────────────────────────────────────────────────────────────────────
-- 5. publier_offre_qr (reprise) : même signature, mêmes droits. Seul ajout :
--    les offres des saisons précédentes du même sponsor dans ce club sont
--    retirées quand celle-ci est publiée.
-- ─────────────────────────────────────────────────────────────────────────
create or replace function public.publier_offre_qr(p_offre_id uuid)
 returns table(offre_id uuid, statut text, publiee_le timestamp with time zone)
 language plpgsql
 security definer
 set search_path to ''
as $function$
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

  -- bloc 4 : une offre de ce sponsor est déjà publiée pour une saison plus
  -- récente dans ce club : l'ancienne saison ne peut plus être publiée.
  if exists (select 1
             from public.sponsors f
             join public.sponsors s on s.club_id = f.club_id and s.compte_sponsor_id = f.compte_sponsor_id and s.id <> f.id
             join public.sponsor_offres_qr o on o.sponsor_id = s.id and o.statut = 'publiee'
             where f.id = v_fiche
               and (s.saison, coalesce(s.created_at, '-infinity'::timestamptz), s.id)
                   > (f.saison, coalesce(f.created_at, '-infinity'::timestamptz), f.id)) then
    raise exception using message = 'OFFRE_SAISON_SUIVANTE',
      detail = 'Une offre de ce sponsor est déjà publiée pour une saison plus récente : c''est elle que voient les adhérents.';
  end if;

  update public.sponsor_offres_qr o
     set statut = 'publiee', publiee_le = now(), publiee_par = v_uid, modifie_le = now()
   where o.id = p_offre_id;

  -- bloc 4 : reconduction. Les offres des fiches plus anciennes du même
  -- sponsor dans ce club sont retirées (une seule offre par sponsor sur la
  -- carte de l'adhérent).
  update public.sponsor_offres_qr o
     set statut = 'retiree', retiree_le = now(), retiree_par = v_uid, modifie_le = now()
    from public.sponsors f, public.sponsors s
   where f.id = v_fiche
     and f.compte_sponsor_id is not null
     and s.id = o.sponsor_id
     and s.id <> f.id
     and s.club_id = f.club_id
     and s.compte_sponsor_id = f.compte_sponsor_id
     and (s.saison, coalesce(s.created_at, '-infinity'::timestamptz), s.id)
         < (f.saison, coalesce(f.created_at, '-infinity'::timestamptz), f.id)
     and o.statut <> 'retiree';

  return query select p_offre_id, 'publiee'::text, now();
end;
$function$;

-- ─────────────────────────────────────────────────────────────────────────
-- 6. Contrôles de sortie.
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_f text;
begin
  -- 4 fonctions marquées étape 3 en plus (2 appelées par l'appli, 2 internes).
  if (select count(*) from pg_proc
      where obj_description(oid, 'pg_proc') like 'digital-football:espace-sponsor-etape3%') <> 18 then
    raise exception 'ARRÊT : 18 fonctions marquées étape 3 attendues (12 du bloc 2, 2 du bloc 3, 4 du bloc 4).';
  end if;
  foreach v_f in array array[
    'public.reconduire_partenariat(uuid)', 'public.versions_contrat_fiche(uuid)',
    'public.sponsors_photo_version()', 'public.sponsor_termes_contrat(public.sponsors)'] loop
    if not exists (select 1 from pg_proc where oid = to_regprocedure(v_f)
                     and prosecdef and coalesce('search_path=""' = any (proconfig), false)) then
      raise exception 'ARRÊT : % doit être SECURITY DEFINER avec search_path vide.', v_f;
    end if;
    if has_function_privilege('anon', to_regprocedure(v_f), 'EXECUTE')
       or exists (select 1 from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                  where p.oid = to_regprocedure(v_f) and a.grantee = 0) then
      raise exception 'ARRÊT : % est ouverte aux visiteurs ou à tout le monde.', v_f;
    end if;
  end loop;
  if not has_function_privilege('authenticated', 'public.reconduire_partenariat(uuid)', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.versions_contrat_fiche(uuid)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.sponsors_photo_version()', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.sponsor_termes_contrat(public.sponsors)', 'EXECUTE') then
    raise exception 'ARRÊT : droits des fonctions du bloc 4 incorrects.';
  end if;

  -- Déclencheurs : versions et verrou « avant », photo « après ».
  if (select string_agg(tgname, ',' order by tgname) from pg_trigger
      where tgrelid = 'public.sponsors'::regclass and not tgisinternal)
     <> 'sponsors_contrat_version,sponsors_verrou_cloture,sponsors_versions_photo'
     or not exists (select 1 from pg_trigger t
                    where t.tgrelid = 'public.sponsors'::regclass and t.tgname = 'sponsors_versions_photo'
                      and t.tgenabled = 'O' and t.tgfoid = 'public.sponsors_photo_version()'::regprocedure
                      and (t.tgtype & 1) = 1 and (t.tgtype & 2) = 0 and (t.tgtype & 16) = 16
                      and (t.tgtype & 4) = 0 and (t.tgtype & 8) = 0) then
    raise exception 'ARRÊT : déclencheurs de sponsors incorrects.';
  end if;

  -- publier_offre_qr : mêmes droits, mêmes colonnes, même marqueur.
  if not has_function_privilege('authenticated', 'public.publier_offre_qr(uuid)', 'EXECUTE')
     or has_function_privilege('anon', 'public.publier_offre_qr(uuid)', 'EXECUTE')
     or pg_get_function_result('public.publier_offre_qr(uuid)'::regprocedure)
        <> 'TABLE(offre_id uuid, statut text, publiee_le timestamp with time zone)'
     or obj_description('public.publier_offre_qr(uuid)'::regprocedure, 'pg_proc') is distinct from 'digital-football:espace-sponsor-etape2'
     or not (select prosecdef from pg_proc where oid = 'public.publier_offre_qr(uuid)'::regprocedure) then
    raise exception 'ARRÊT : publier_offre_qr a perdu ses droits ou ses colonnes.';
  end if;

  -- Colonnes renvoyées : rien de privé.
  if pg_get_function_result('public.reconduire_partenariat(uuid)'::regprocedure)
       <> 'TABLE(sponsor_id uuid, saison text, encart_recopie boolean, offre_recopiee boolean, deja_reconduit boolean)'
     or pg_get_function_result('public.versions_contrat_fiche(uuid)'::regprocedure)
       <> 'TABLE(version integer, actuelle boolean, termes jsonb, confirmee_le timestamp with time zone, modifiee_le timestamp with time zone, remplacee_le timestamp with time zone, changements jsonb)' then
    raise exception 'ARRÊT : colonnes renvoyées inattendues.';
  end if;
  if exists (select 1 from pg_proc
             where oid in ('public.versions_contrat_fiche(uuid)'::regprocedure, 'public.sponsors_photo_version()'::regprocedure,
                           'public.sponsor_termes_contrat(public.sponsors)'::regprocedure)
               and prosrc ~* '(\.notes|acces_token|contact_|paiements|documents)') then
    raise exception 'ARRÊT : une fonction des versions lit une donnée privée.';
  end if;
  if (select prosrc from pg_proc where oid = 'public.reconduire_partenariat(uuid)'::regprocedure) ~* '(\.notes|acces_token)' then
    raise exception 'ARRÊT : la reconduction lit les notes ou le jeton du club.';
  end if;

  -- Contrôles automatiques du bloc 3, toujours vrais.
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
  select string_agg(p.proname, ', ') into v_f
  from pg_proc p
  where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
    and p.prosrc ~* '(insert\s+into|update|delete\s+from)\s+public\.(sponsor_offres_qr|sponsor_passages|sponsor_encarts)\y'
    and p.prosrc !~* '(cloture_le|offre_qr_verifier_regles|caisse_analyser)'
    and p.proname not in ('retirer_offre_qr', 'annuler_passage', 'purger_liens_passages');
  if v_f is not null then
    raise exception 'ARRÊT : fonction(s) qui écrivent sans contrôle de clôture : %.', v_f;
  end if;

  -- Rien n'a bougé dans les données.
  if exists (select 1 from b4_fiches_avant a left join public.sponsors s on s.id = a.id
             where s.id is null or to_jsonb(s) <> a.ligne)
     or (select count(*) from public.sponsors) <> (select count(*) from b4_fiches_avant) then
    raise exception 'ARRÊT : une fiche a changé.';
  end if;
  if exists (select 1 from b4_offres_avant a left join public.sponsor_offres_qr o on o.id = a.id
             where o.id is null or to_jsonb(o) <> a.ligne or public.offre_qr_en_vigueur(o.id) is distinct from a.en_vigueur)
     or (select count(*) from public.sponsor_offres_qr) <> (select count(*) from b4_offres_avant) then
    raise exception 'ARRÊT : une offre a changé.';
  end if;
  if exists (select 1 from b4_encarts_avant a left join public.sponsor_encarts e on e.id = a.id
             where e.id is null or to_jsonb(e) <> a.ligne)
     or (select count(*) from public.sponsor_encarts) <> (select count(*) from b4_encarts_avant) then
    raise exception 'ARRÊT : un encart a changé.';
  end if;
  if exists (select 1 from public.sponsor_contrat_versions) then
    raise exception 'ARRÊT : une version a été écrite par le script.';
  end if;
end $$;

commit;
