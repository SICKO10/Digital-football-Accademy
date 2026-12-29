-- Espace sponsor, étape 3 — TESTS SQL (bloc 5). Aucun effet durable.
--
-- À lancer APRÈS les blocs 1 à 4 (vérification à 47 sur 47). Si l'un manque,
-- le fichier s'arrête au contrôle F0 sans rien faire.
--
-- Comment ça marche :
--  * Chaque test (T01 à T12) tourne dans un bloc qui se termine TOUJOURS par
--    une erreur volontaire « FIN_TEST » : tout ce que le test a créé ou
--    modifié (comptes sponsors, fiches, encarts, offres, versions, cartes,
--    QR, achats, affichages, liens de club, date de naissance) est annulé.
--  * Seuls restent, le temps de la session, quelques tables et fonctions
--    TEMPORAIRES (pg_temp), effacées à la déconnexion, visibles par personne
--    d'autre.
--  * Aucun utilisateur n'est créé, aucun fichier n'est envoyé, aucun e-mail
--    n'est envoyé. Des comptes de test existants servent de « figurants » le
--    temps d'un test. Les vraies fiches du club test ne sont pas touchées.
--
-- Résultat : la dernière requête affiche une ligne par test (ok = true),
-- une ligne R00 « rien ne reste en base » et une ligne TOTAL
-- « 13 tests sur 13 réussis ». En cas d'échec, la colonne detail donne le
-- contrôle exact qui a échoué (ECHEC Txx.y ...).
--
-- Figurants (mêmes comptes qu'à l'étape 2, relus en prod le 2026-12-29) :
--   club      = club de test (plan club, outil Finances ouvert)
--   club_2    = second club de test (« autre club »)
--   adherent  = joueur de test (le test le rattache au club et lui donne
--               un âge, puis tout est annulé)
--   gerant    = éducateur de test du club : gérant du sponsor A
--   vendeur   = second éducateur de test (staff du club_2) : vendeur du
--               sponsor A, ou gérant du sponsor B selon le test

-- ═════════════════════════════════════════════════════════════════════════
-- 0. Préparation de la session (objets temporaires uniquement)
-- ═════════════════════════════════════════════════════════════════════════
drop table if exists pg_temp.t3_resultats;
drop table if exists pg_temp.t3_fixtures;
drop table if exists pg_temp.t3_avant;
create temp table t3_resultats (n serial, test text not null, ok boolean not null, detail text);
create temp table t3_fixtures (nom text primary key, id uuid not null);
-- FIGURANTS_DEBUT
insert into t3_fixtures (nom, id) values
  ('club',     '0e341547-f2de-4ac2-9229-4a2b2711652b'),
  ('club_2',   'af8db5d3-ea32-4d9b-b5bf-fb6062505826'),
  ('adherent', '7caeb888-e2d7-4c5c-baf5-62f69217cc32'),
  ('gerant',   '75df7fba-40e1-4c93-8902-91d7239c404c'),
  ('vendeur',  '9f30757b-0125-4206-8218-22d8743d9029');
-- FIGURANTS_FIN

create or replace function pg_temp.t3_fx(p_nom text) returns uuid
language sql stable as $f$ select id from pg_temp.t3_fixtures where nom = p_nom $f$;

-- Identité courante : null → rôle d'origine, sinon utilisateur connecté.
create or replace function pg_temp.t3_qui(p_uid uuid) returns void
language plpgsql as $f$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claim.sub', coalesce(p_uid::text, ''), true);
  perform set_config('request.jwt.claims',
    case when p_uid is null then '' else json_build_object('sub', p_uid, 'role', 'authenticated')::text end, true);
  if p_uid is not null then
    perform set_config('role', 'authenticated', true);
  end if;
end $f$;

create or replace function pg_temp.t3_anon() returns void
language plpgsql as $f$
begin
  perform pg_temp.t3_qui(null);
  perform set_config('role', 'anon', true);
end $f$;

-- 'OK' ou 'SQLSTATE|message' (erreurs métier : 'P0001|CODE').
create or replace function pg_temp.t3_erreur(p_sql text) returns text
language plpgsql as $f$
begin
  execute p_sql;
  return 'OK';
exception when others then
  return sqlstate || '|' || sqlerrm;
end $f$;

-- Même chose, mais en tant qu'un utilisateur (null : visiteur anonyme).
create or replace function pg_temp.t3_erreur_de(p_uid uuid, p_sql text) returns text
language plpgsql as $f$
declare v text;
begin
  if p_uid is null then perform pg_temp.t3_anon(); else perform pg_temp.t3_qui(p_uid); end if;
  v := pg_temp.t3_erreur(p_sql);
  perform pg_temp.t3_qui(null);
  return v;
end $f$;

-- Toutes les lignes d'une requête en JSON, en tant qu'un utilisateur.
create or replace function pg_temp.t3_json(p_uid uuid, p_sql text) returns jsonb
language plpgsql as $f$
declare v jsonb;
begin
  perform pg_temp.t3_qui(p_uid);
  execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from (%s) x', p_sql) into v;
  perform pg_temp.t3_qui(null);
  return v;
end $f$;

create or replace function pg_temp.t3_verif(p_ok boolean, p_libelle text) returns void
language plpgsql as $f$
begin
  if p_ok is not true then
    raise exception 'ECHEC %', p_libelle;
  end if;
end $f$;

-- Compte sponsor actif, CGU acceptées, avec son gérant.
create or replace function pg_temp.t3_compte(p_gerant uuid, p_raison text, p_secteur text) returns uuid
language plpgsql as $f$
declare v_c uuid;
begin
  perform pg_temp.t3_qui(null);
  insert into public.comptes_sponsors (raison_sociale, siret, secteur, statut, cree_par, cgu_acceptees_le, contact_email)
  values (p_raison, '12345678901234', p_secteur, 'actif', p_gerant, now(), 't3-contact-prive@exemple.invalid')
  returning id into v_c;
  insert into public.sponsor_membres_compte (compte_id, user_id, role) values (v_c, p_gerant, 'gerant');
  return v_c;
end $f$;

create or replace function pg_temp.t3_vendeur(p_compte uuid, p_uid uuid) returns void
language plpgsql as $f$
begin
  perform pg_temp.t3_qui(null);
  insert into public.sponsor_membres_compte (compte_id, user_id, role) values (p_compte, p_uid, 'vendeur');
end $f$;

-- Fiche d'un club, contrat en cours, au bandeau, avec des données privées
-- reconnaissables (pour vérifier qu'elles ne fuient pas).
create or replace function pg_temp.t3_fiche(p_club uuid, p_compte uuid, p_entreprise text, p_saison text default '2026-2027')
returns uuid
language plpgsql as $f$
declare v_f uuid;
begin
  perform pg_temp.t3_qui(null);
  insert into public.sponsors (club_id, saison, entreprise, compte_sponsor_id, montant_contrat, date_signature, date_fin,
                               notes, contact_nom, contact_email, afficher_bandeau, ordre_bandeau, logo_url, lien_url)
  values (p_club, p_saison, p_entreprise, p_compte, 1000, current_date - 30, current_date + 200,
          'T3-NOTE-PRIVEE', 'T3-CONTACT-PRIVE', 't3-prive@exemple.invalid', true, 90,
          'https://exemple.invalid/t3-logo-club.png', 'https://exemple.invalid/t3-lien-club')
  returning id into v_f;
  return v_f;
end $f$;

-- Le gérant confirme les termes actuels.
create or replace function pg_temp.t3_confirmer(p_gerant uuid, p_fiche uuid) returns void
language plpgsql as $f$
declare v_v integer;
begin
  perform pg_temp.t3_qui(null);
  select contrat_version into v_v from public.sponsors where id = p_fiche;
  perform pg_temp.t3_qui(p_gerant);
  perform public.confirmer_contrat_sponsor(p_fiche, v_v);
  perform pg_temp.t3_qui(null);
end $f$;

-- Le club autorise les encarts (offerts).
create or replace function pg_temp.t3_encarts_on(p_club uuid, p_fiche uuid) returns void
language plpgsql as $f$
begin
  perform pg_temp.t3_qui(p_club);
  perform public.regler_encarts_sponsor(p_fiche, true, 'offert', null);
  perform pg_temp.t3_qui(null);
end $f$;

-- Le gérant soumet un encart (accroche et lien seulement : aucun fichier).
create or replace function pg_temp.t3_soumettre(p_gerant uuid, p_fiche uuid, p_accroche text, p_decl boolean default false)
returns uuid
language plpgsql as $f$
declare v uuid;
begin
  perform pg_temp.t3_qui(p_gerant);
  select x.encart_id into v
  from public.soumettre_encart(p_fiche, null, null, p_accroche, 'https://exemple.invalid/t3-encart', p_decl) x;
  perform pg_temp.t3_qui(null);
  return v;
end $f$;

-- Le club valide un encart.
create or replace function pg_temp.t3_valider(p_club uuid, p_encart uuid) returns void
language plpgsql as $f$
begin
  perform pg_temp.t3_qui(p_club);
  perform public.valider_encart(p_encart);
  perform pg_temp.t3_qui(null);
end $f$;

-- Offre déjà publiée (10 %), en vigueur depuis 10 jours.
create or replace function pg_temp.t3_offre(p_fiche uuid) returns uuid
language plpgsql as $f$
declare v_o uuid;
begin
  perform pg_temp.t3_qui(null);
  insert into public.sponsor_offres_qr (sponsor_id, type_remise, valeur, date_debut, date_fin, statut, publiee_le)
  values (p_fiche, 'pourcentage', 10, current_date - 10, current_date + 100, 'publiee', now())
  returning id into v_o;
  return v_o;
end $f$;

-- L'adhérent rejoint le club (affiliation acceptée chez le gérant,
-- éducateur du club) et devient majeur.
create or replace function pg_temp.t3_rejoindre() returns void
language plpgsql as $f$
begin
  perform pg_temp.t3_qui(null);
  update public.affiliations set statut = 'accepte'
   where joueur_id = pg_temp.t3_fx('adherent') and educateur_id = pg_temp.t3_fx('gerant');
  insert into public.affiliations (joueur_id, educateur_id, statut)
  select pg_temp.t3_fx('adherent'), pg_temp.t3_fx('gerant'), 'accepte'
  where not exists (select 1 from public.affiliations
                    where joueur_id = pg_temp.t3_fx('adherent') and educateur_id = pg_temp.t3_fx('gerant'));
  -- AGE_DEBUT
  insert into public.equipe_joueurs (joueur_id, prenom, nom, date_naissance)
  values (pg_temp.t3_fx('adherent'), 'T3-PRENOM-ADHERENT', 'T3-NOM-ADHERENT',
          ((now() at time zone 'Europe/Paris')::date - make_interval(years => 20))::date);
  -- AGE_FIN
end $f$;

-- Carte de l'adhérent pour un club et un QR valable 5 minutes (code court).
create or replace function pg_temp.t3_qr(p_club uuid, p_code text) returns void
language plpgsql as $f$
declare v_k uuid;
begin
  perform pg_temp.t3_qui(null);
  delete from public.avantages_consentements where user_id = pg_temp.t3_fx('adherent');
  insert into public.avantages_consentements (user_id, actif, active_le) values (pg_temp.t3_fx('adherent'), true, now());
  select id into v_k from public.cartes_avantage where user_id = pg_temp.t3_fx('adherent') and club_id = p_club;
  if v_k is null then
    insert into public.cartes_avantage (user_id, club_id) values (pg_temp.t3_fx('adherent'), p_club) returning id into v_k;
  end if;
  insert into public.jetons_carte (carte_id, jeton, code_court, expire_le)
  values (v_k, md5(p_code || 't3a') || md5(p_code || 't3b'), p_code, now() + interval '5 minutes');
end $f$;

-- Offres de la carte de l'adhérent pour un club (identifiants triés).
create or replace function pg_temp.t3_offres_carte(p_club uuid) returns text
language plpgsql as $f$
declare v text;
begin
  select string_agg(o ->> 'offre_id', ',' order by o ->> 'offre_id') into v
  from jsonb_array_elements(pg_temp.t3_json(pg_temp.t3_fx('adherent'), 'select * from public.mes_avantages()') -> 0 -> 'clubs') c,
       jsonb_array_elements(c -> 'offres') o
  where (c ->> 'club_id')::uuid = p_club;
  return coalesce(v, '');
end $f$;

-- Ligne du bandeau d'une fiche, vue par l'adhérent (null si absente).
create or replace function pg_temp.t3_bandeau(p_club uuid, p_fiche uuid, p_saison text default '2026-2027') returns jsonb
language plpgsql as $f$
begin
  return (select x from jsonb_array_elements(pg_temp.t3_json(pg_temp.t3_fx('adherent'),
            format('select * from public.sponsors_bandeau(%L, %L)', p_club, p_saison))) x
          where (x ->> 'id')::uuid = p_fiche);
end $f$;

grant select on pg_temp.t3_fixtures to anon, authenticated;
grant execute on function pg_temp.t3_fx(text), pg_temp.t3_qui(uuid), pg_temp.t3_anon(), pg_temp.t3_erreur(text),
  pg_temp.t3_erreur_de(uuid, text), pg_temp.t3_json(uuid, text), pg_temp.t3_verif(boolean, text),
  pg_temp.t3_compte(uuid, text, text), pg_temp.t3_vendeur(uuid, uuid), pg_temp.t3_fiche(uuid, uuid, text, text),
  pg_temp.t3_confirmer(uuid, uuid), pg_temp.t3_encarts_on(uuid, uuid), pg_temp.t3_soumettre(uuid, uuid, text, boolean),
  pg_temp.t3_valider(uuid, uuid), pg_temp.t3_offre(uuid), pg_temp.t3_rejoindre(), pg_temp.t3_qr(uuid, text),
  pg_temp.t3_offres_carte(uuid), pg_temp.t3_bandeau(uuid, uuid, text)
  to anon, authenticated;

-- ═════════════════════════════════════════════════════════════════════════
-- F0. Prérequis (lecture seule). Arrête tout si quelque chose ne va pas.
-- ═════════════════════════════════════════════════════════════════════════
do $$
begin
  if (select count(*) from pg_proc where obj_description(oid, 'pg_proc') like 'digital-football:espace-sponsor-etape3%') <> 18
     or to_regprocedure('public.reconduire_partenariat(uuid)') is null
     or to_regprocedure('public.cloturer_partenariat(uuid,text)') is null
     or to_regprocedure('public.soumettre_encart(uuid,text,text,text,text,boolean)') is null
     or (select string_agg(tgname, ',' order by tgname) from pg_trigger
         where tgrelid = 'public.sponsors'::regclass and not tgisinternal)
        is distinct from 'sponsors_contrat_version,sponsors_verrou_cloture,sponsors_versions_photo' then
    raise exception 'ARRÊT F0 : les blocs 1 à 4 ne sont pas tous appliqués. Rien n''a été fait.';
  end if;
  if (select count(*) from public.profiles where id in (select id from pg_temp.t3_fixtures)) <> 5
     or (select plan from public.profiles where id = pg_temp.t3_fx('club')) <> 'club'
     or (select plan from public.profiles where id = pg_temp.t3_fx('club_2')) <> 'club' then
    raise exception 'ARRÊT F0 : un compte de test (figurant) manque ou a changé de formule. Rien n''a été fait.';
  end if;
  if exists (select 1 from public.sponsor_membres_compte
             where user_id in (pg_temp.t3_fx('gerant'), pg_temp.t3_fx('vendeur'), pg_temp.t3_fx('club'), pg_temp.t3_fx('adherent'))) then
    raise exception 'ARRÊT F0 : un figurant est déjà membre d''un compte sponsor. Rien n''a été fait.';
  end if;
  if not exists (select 1 from public.club_educateurs
                 where club_id = pg_temp.t3_fx('club') and educateur_id = pg_temp.t3_fx('gerant') and statut = 'accepte') then
    raise exception 'ARRÊT F0 : l''éducateur de test n''est plus rattaché au club test. Rien n''a été fait.';
  end if;
  if exists (select 1 from public.sponsors where entreprise like 'T3-TEST%')
     or exists (select 1 from public.comptes_sponsors where raison_sociale like 'T3-TEST%') then
    raise exception 'ARRÊT F0 : des données de test T3 existent déjà en base. Rien n''a été fait.';
  end if;
  if exists (select 1 from public.jetons_carte where code_court in ('T3AAAAAA', 'T3BBBBBB', 'T3CCCCCC')) then
    raise exception 'ARRÊT F0 : un code QR réservé aux tests existe déjà. Rien n''a été fait.';
  end if;
  if not coalesce((select avantages_actifs from public.sponsor_reglages limit 1), false) then
    raise exception 'ARRÊT F0 : l''interrupteur des avantages est éteint (les tests de caisse en ont besoin). Rien n''a été fait.';
  end if;
  perform pg_temp.t3_qui(pg_temp.t3_fx('club'));
  if public.outil_ferme('{}'::text[], '{finances}'::text[]) then
    raise exception 'ARRÊT F0 : l''outil Finances est fermé pour le club test. Rien n''a été fait.';
  end if;
  perform pg_temp.t3_qui(null);
end $$;

-- Photo de départ pour R00.
create temp table t3_avant as
select 'fiches'::text as quoi, (select md5(coalesce(string_agg(to_jsonb(s)::text, '' order by id), '')) from public.sponsors s) as v
union all select 'comptes',     (select md5(coalesce(string_agg(to_jsonb(c)::text, '' order by id), '')) from public.comptes_sponsors c)
union all select 'membres',     (select count(*)::text from public.sponsor_membres_compte)
union all select 'encarts',     (select md5(coalesce(string_agg(to_jsonb(e)::text, '' order by id), '')) from public.sponsor_encarts e)
union all select 'offres',      (select md5(coalesce(string_agg(to_jsonb(o)::text, '' order by id), '')) from public.sponsor_offres_qr o)
union all select 'versions',    (select count(*)::text from public.sponsor_contrat_versions)
union all select 'affichages',  (select md5(coalesce(string_agg(to_jsonb(a)::text, '' order by sponsor_id, jour), '')) from public.sponsor_affichages_jour a)
union all select 'clics',       (select count(*)::text from public.sponsor_clics_log)
union all select 'achats',      (select count(*)::text from public.sponsor_passages)
union all select 'cartes',      (select count(*)::text from public.cartes_avantage)
union all select 'qr',          (select count(*)::text from public.jetons_carte)
union all select 'consentements', (select md5(coalesce(string_agg(to_jsonb(a)::text, '' order by user_id), '')) from public.avantages_consentements a)
union all select 'affiliations', (select md5(coalesce(string_agg(joueur_id::text || educateur_id::text || coalesce(statut, '-'), '' order by educateur_id), '')) from public.affiliations where joueur_id = pg_temp.t3_fx('adherent'))
union all select 'effectifs',   (select count(*)::text from public.equipe_joueurs where joueur_id = pg_temp.t3_fx('adherent'))
union all select 'plans',       (select string_agg(id::text || plan, ',' order by id) from public.profiles where id in (select id from pg_temp.t3_fixtures));

-- ═════════════════════════════════════════════════════════════════════════
-- T01. Réglage des encarts par le club (interrupteur, offert, payant).
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_club uuid := pg_temp.t3_fx('club'); v_club2 uuid := pg_temp.t3_fx('club_2');
  v_g uuid := pg_temp.t3_fx('gerant'); v_v uuid := pg_temp.t3_fx('vendeur'); v_j uuid := pg_temp.t3_fx('adherent');
  v_ca uuid; v_fa uuid; v_sql text; v_r jsonb;
  v_res text; v_det text;
begin
  begin
    v_ca := pg_temp.t3_compte(v_g, 'T3-TEST Entreprise A', 'restauration');
    perform pg_temp.t3_vendeur(v_ca, v_v);
    v_fa := pg_temp.t3_fiche(v_club, v_ca, 'T3-TEST Fiche A');
    perform pg_temp.t3_confirmer(v_g, v_fa);
    v_sql := format('select * from public.regler_encarts_sponsor(%L, true, ''offert'', null)', v_fa);

    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_club2, v_sql) = 'P0001|ACCES_REFUSE', 'T01.1 un autre club ne règle pas les encarts');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_g, v_sql) = 'P0001|ACCES_REFUSE', 'T01.2 le gérant sponsor ne règle pas les encarts');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_v, v_sql) = 'P0001|ACCES_REFUSE', 'T01.3 le vendeur ne règle pas les encarts');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_j, v_sql) = 'P0001|ACCES_REFUSE', 'T01.4 l''adhérent ne règle pas les encarts');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(null, v_sql) like '42501|%', 'T01.5 un visiteur non connecté ne règle pas les encarts');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_club, format('select * from public.regler_encarts_sponsor(%L, true, ''gratuit'', null)', v_fa))
                             = 'P0001|MODE_INVALIDE', 'T01.6 mode inconnu refusé');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_club, format('select * from public.regler_encarts_sponsor(%L, true, ''payant'', -5)', v_fa))
                             = 'P0001|MONTANT_INVALIDE', 'T01.7 montant négatif refusé');

    v_r := pg_temp.t3_json(v_club, v_sql) -> 0;
    perform pg_temp.t3_verif((v_r ->> 'encarts_autorises')::boolean and v_r ->> 'encarts_mode' = 'offert'
                             and not (v_r ->> 'termes_a_confirmer')::boolean, 'T01.8 offert : interrupteur allumé, termes toujours confirmés');
    v_r := pg_temp.t3_json(v_club, format('select * from public.regler_encarts_sponsor(%L, null, ''payant'', 100)', v_fa)) -> 0;
    perform pg_temp.t3_verif(v_r ->> 'encarts_mode' = 'payant' and (v_r ->> 'termes_a_confirmer')::boolean
                             and (v_r ->> 'contrat_version')::int = 2, 'T01.9 payant : version 2, termes à reconfirmer (R7)');
    v_r := pg_temp.t3_json(v_g, format('select * from public.fiche_club_sponsor(%L)', v_fa)) -> 0;
    perform pg_temp.t3_verif((v_r ->> 'total_du')::numeric = 1100 and (v_r ->> 'encarts_montant')::numeric = 100,
                             'T01.10 total dû côté sponsor = contrat + encarts (1 100)');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_club, format('update public.sponsors set encarts_autorises = false where id = %L', v_fa))
                             like '42501|%', 'T01.11 le club ne modifie pas l''interrupteur en direct');

    raise exception 'FIN_TEST' using detail = '11 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into t3_resultats (test, ok, detail)
  values ('T01 réglage des encarts par le club', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T02. Soumission d'un encart par le sponsor (gérant seul, liens, R2).
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_club uuid := pg_temp.t3_fx('club'); v_club2 uuid := pg_temp.t3_fx('club_2');
  v_g uuid := pg_temp.t3_fx('gerant'); v_v uuid := pg_temp.t3_fx('vendeur'); v_j uuid := pg_temp.t3_fx('adherent');
  v_ca uuid; v_fa uuid; v_e1 uuid; v_e2 uuid; v_r jsonb;
  v_res text; v_det text;
  function_sql constant text := 'select * from public.soumettre_encart(%L, %L, null, %L, %L, false)';
begin
  begin
    v_ca := pg_temp.t3_compte(v_g, 'T3-TEST Entreprise A', 'restauration');
    perform pg_temp.t3_vendeur(v_ca, v_v);
    v_fa := pg_temp.t3_fiche(v_club, v_ca, 'T3-TEST Fiche A');

    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_g, format(function_sql, v_fa, null, 'T3 accroche', 'https://exemple.invalid/a'))
                             = 'P0001|ENCARTS_NON_AUTORISES', 'T02.1 interrupteur éteint : soumission refusée (R6)');
    perform pg_temp.t3_encarts_on(v_club, v_fa);
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_v, format(function_sql, v_fa, null, 'T3 accroche', 'https://exemple.invalid/a'))
                             = 'P0001|RESERVE_GERANT', 'T02.2 le vendeur ne soumet pas (R3)');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_club, format(function_sql, v_fa, null, 'T3 accroche', 'https://exemple.invalid/a'))
                             like 'P0001|%', 'T02.3 le club ne soumet pas à la place du sponsor');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_j, format(function_sql, v_fa, null, 'T3 accroche', 'https://exemple.invalid/a'))
                             like 'P0001|%', 'T02.4 l''adhérent ne soumet pas');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(null, format(function_sql, v_fa, null, 'T3 accroche', 'https://exemple.invalid/a'))
                             like '42501|%', 'T02.5 un visiteur ne soumet pas');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_g, format(function_sql, v_fa, null, 'T3 accroche', 'http://exemple.invalid/a'))
                             = 'P0001|LIEN_INVALIDE', 'T02.6 lien http:// refusé');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_g, format(function_sql, v_fa, null, 'T3 accroche', 'javascript:alert(1)'))
                             = 'P0001|LIEN_INVALIDE', 'T02.7 lien javascript: refusé');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_g, format(function_sql, v_fa, null, 'T3 accroche', 'https://exemple.invalid/a b'))
                             = 'P0001|LIEN_INVALIDE', 'T02.8 lien avec espace refusé');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_g, format(function_sql, v_fa, 'https://exemple.invalid/image-ailleurs.png', 'T3 accroche', null))
                             = 'P0001|VISUEL_INVALIDE', 'T02.9 visuel hors du dossier du sponsor refusé');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_g, format(function_sql, v_fa, null, repeat('x', 81), null))
                             = 'P0001|ACCROCHE_INVALIDE', 'T02.10 accroche de 81 caractères refusée');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_g, format(function_sql, v_fa, null, null, null))
                             = 'P0001|ENCART_VIDE', 'T02.11 encart vide refusé');

    v_e1 := pg_temp.t3_soumettre(v_g, v_fa, 'T3 première accroche');
    v_e2 := pg_temp.t3_soumettre(v_g, v_fa, 'T3 seconde accroche');
    perform pg_temp.t3_verif((select count(*) from public.sponsor_encarts where sponsor_id = v_fa and statut = 'soumis') = 1
                             and not exists (select 1 from public.sponsor_encarts where id = v_e1 and statut = 'soumis'),
                             'T02.12 une seule soumission en attente : la nouvelle remplace l''ancienne (R2)');
    v_r := pg_temp.t3_json(v_g, format('select * from public.mon_encart_sponsor(%L)', v_fa)) -> 0;
    perform pg_temp.t3_verif(v_r -> 'soumis' ->> 'accroche' = 'T3 seconde accroche' and v_r -> 'en_ligne' = 'null'::jsonb,
                             'T02.13 le sponsor voit sa soumission en attente');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_v, format('select * from public.mon_encart_sponsor(%L)', v_fa)) = 'P0001|RESERVE_GERANT',
                             'T02.14 le vendeur ne lit pas l''encart');
    v_r := pg_temp.t3_json(v_club, format('select * from public.encarts_a_valider(%L)', v_club));
    perform pg_temp.t3_verif((select count(*) from jsonb_array_elements(v_r) x where (x ->> 'encart_id')::uuid = v_e2) = 1,
                             'T02.15 le club voit l''encart à valider');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_club2, format('select * from public.encarts_a_valider(%L)', v_club)) = 'P0001|ACCES_REFUSE',
                             'T02.16 un autre club ne voit pas la file à valider');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_g, format('insert into public.sponsor_encarts (sponsor_id, accroche, soumis_par, soumis_le) values (%L, ''T3'', %L, now())', v_fa, v_g))
                             like '42501|%', 'T02.17 écriture directe dans les encarts fermée');

    raise exception 'FIN_TEST' using detail = '17 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into t3_resultats (test, ok, detail)
  values ('T02 soumission d''un encart par le sponsor', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T03. Un autre sponsor ne touche pas à l'encart de A.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_club uuid := pg_temp.t3_fx('club');
  v_g uuid := pg_temp.t3_fx('gerant'); v_v uuid := pg_temp.t3_fx('vendeur');
  v_ca uuid; v_cb uuid; v_fa uuid;
  v_res text; v_det text;
begin
  begin
    v_ca := pg_temp.t3_compte(v_g, 'T3-TEST Entreprise A', 'restauration');
    v_cb := pg_temp.t3_compte(v_v, 'T3-TEST Entreprise B', 'commerce_detail');
    v_fa := pg_temp.t3_fiche(v_club, v_ca, 'T3-TEST Fiche A');
    perform pg_temp.t3_encarts_on(v_club, v_fa);
    perform pg_temp.t3_soumettre(v_g, v_fa, 'T3 accroche A');

    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_v, format('select * from public.soumettre_encart(%L, null, null, ''T3 pirate'', null, false)', v_fa))
                             = 'P0001|ACCES_REFUSE', 'T03.1 le gérant B ne soumet pas d''encart sur la fiche A');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_v, format('select * from public.mon_encart_sponsor(%L)', v_fa)) = 'P0001|ACCES_REFUSE',
                             'T03.2 le gérant B ne lit pas l''encart de A');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_v, format('select * from public.fiche_club_sponsor(%L)', v_fa)) like 'P0001|%'
                             or jsonb_array_length(pg_temp.t3_json(v_v, format('select * from public.fiche_club_sponsor(%L)', v_fa))) = 0,
                             'T03.3 le gérant B ne lit pas la fiche de A (erreur ou réponse vide)');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_v, format('select * from public.versions_contrat_fiche(%L)', v_fa)) = 'P0001|ACCES_REFUSE',
                             'T03.4 le gérant B ne lit pas les versions du contrat de A');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_v, format('select * from public.stats_audience_partenariat(%L, ''30j'')', v_fa)) = 'P0001|ACCES_REFUSE',
                             'T03.5 le gérant B ne lit pas l''audience de A');
    perform pg_temp.t3_verif((select accroche from public.sponsor_encarts where sponsor_id = v_fa and statut = 'soumis') = 'T3 accroche A',
                             'T03.6 l''encart de A est intact');

    raise exception 'FIN_TEST' using detail = '6 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into t3_resultats (test, ok, detail)
  values ('T03 un autre sponsor est tenu à l''écart', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T04. Validation et refus par le club, bandeau.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_club uuid := pg_temp.t3_fx('club'); v_club2 uuid := pg_temp.t3_fx('club_2');
  v_g uuid := pg_temp.t3_fx('gerant'); v_v uuid := pg_temp.t3_fx('vendeur');
  v_ca uuid; v_fa uuid; v_e1 uuid; v_e2 uuid; v_e3 uuid; v_r jsonb;
  v_res text; v_det text;
begin
  begin
    v_ca := pg_temp.t3_compte(v_g, 'T3-TEST Entreprise A', 'restauration');
    perform pg_temp.t3_vendeur(v_ca, v_v);
    v_fa := pg_temp.t3_fiche(v_club, v_ca, 'T3-TEST Fiche A');
    perform pg_temp.t3_rejoindre();
    perform pg_temp.t3_encarts_on(v_club, v_fa);

    perform pg_temp.t3_verif(pg_temp.t3_bandeau(v_club, v_fa) ->> 'lien_url' = 'https://exemple.invalid/t3-lien-club'
                             and pg_temp.t3_bandeau(v_club, v_fa) ->> 'accroche' is null, 'T04.1 sans encart validé : bandeau du club');
    v_e1 := pg_temp.t3_soumettre(v_g, v_fa, 'T3 accroche refusée');
    perform pg_temp.t3_verif(pg_temp.t3_bandeau(v_club, v_fa) ->> 'accroche' is null, 'T04.2 encart soumis : pas encore au bandeau');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_club, format('select * from public.refuser_encart(%L, '' '')', v_e1)) = 'P0001|MOTIF_REQUIS',
                             'T04.3 refus sans motif refusé');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_g, format('select * from public.refuser_encart(%L, ''motif'')', v_e1)) = 'P0001|ACCES_REFUSE',
                             'T04.4 le sponsor ne refuse pas lui-même');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_club2, format('select * from public.refuser_encart(%L, ''motif'')', v_e1)) = 'P0001|ACCES_REFUSE',
                             'T04.5 un autre club ne refuse pas');
    perform pg_temp.t3_verif((pg_temp.t3_json(v_club, format('select * from public.refuser_encart(%L, ''T3 motif du club'')', v_e1)) -> 0 ->> 'statut') = 'refuse',
                             'T04.6 le club refuse avec un motif');
    v_r := pg_temp.t3_json(v_g, format('select * from public.mon_encart_sponsor(%L)', v_fa)) -> 0;
    perform pg_temp.t3_verif(v_r::text like '%T3 motif du club%', 'T04.7 le sponsor voit le motif du refus');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_club, format('select * from public.valider_encart(%L)', v_e1)) = 'P0001|ENCART_DEJA_TRAITE',
                             'T04.8 un encart refusé ne se valide plus');

    v_e2 := pg_temp.t3_soumettre(v_g, v_fa, 'T3 accroche validée');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_g, format('select * from public.valider_encart(%L)', v_e2)) = 'P0001|ACCES_REFUSE',
                             'T04.9 le sponsor ne valide pas lui-même');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_v, format('select * from public.valider_encart(%L)', v_e2)) = 'P0001|ACCES_REFUSE',
                             'T04.10 le vendeur ne valide pas');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_club2, format('select * from public.valider_encart(%L)', v_e2)) = 'P0001|ACCES_REFUSE',
                             'T04.11 un autre club ne valide pas');
    perform pg_temp.t3_valider(v_club, v_e2);
    perform pg_temp.t3_verif(pg_temp.t3_bandeau(v_club, v_fa) ->> 'accroche' = 'T3 accroche validée'
                             and pg_temp.t3_bandeau(v_club, v_fa) ->> 'lien_url' = 'https://exemple.invalid/t3-encart'
                             and pg_temp.t3_bandeau(v_club, v_fa) ->> 'logo_url' = 'https://exemple.invalid/t3-logo-club.png',
                             'T04.12 validé : au bandeau (champ vide = celui de la fiche)');

    v_e3 := pg_temp.t3_soumettre(v_g, v_fa, 'T3 nouvelle accroche');
    perform pg_temp.t3_verif(pg_temp.t3_bandeau(v_club, v_fa) ->> 'accroche' = 'T3 accroche validée',
                             'T04.13 nouvelle soumission : l''ancien encart reste en ligne');
    perform pg_temp.t3_valider(v_club, v_e3);
    perform pg_temp.t3_verif(pg_temp.t3_bandeau(v_club, v_fa) ->> 'accroche' = 'T3 nouvelle accroche'
                             and (select statut from public.sponsor_encarts where id = v_e2) = 'archive'
                             and (select count(*) from public.sponsor_encarts where sponsor_id = v_fa and statut = 'en_ligne') = 1,
                             'T04.14 validée : la nouvelle en ligne, l''ancienne archivée');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(pg_temp.t3_fx('adherent'), format('select * from public.sponsors_bandeau(%L, ''2026-2027'')', v_club2))
                             = 'OK' and pg_temp.t3_bandeau(v_club2, v_fa) is null, 'T04.15 le bandeau d''un autre club ne montre pas la fiche');

    raise exception 'FIN_TEST' using detail = '15 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into t3_resultats (test, ok, detail)
  values ('T04 validation, refus et bandeau', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T05. Secteurs : alcool (déclaration obligatoire), jeux d'argent (exclu).
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_club uuid := pg_temp.t3_fx('club');
  v_g uuid := pg_temp.t3_fx('gerant'); v_v uuid := pg_temp.t3_fx('vendeur');
  v_cc uuid; v_cd uuid; v_fc uuid; v_fd uuid; v_e uuid;
  v_res text; v_det text;
begin
  begin
    v_cc := pg_temp.t3_compte(v_g, 'T3-TEST Cave', 'alcool');
    v_cd := pg_temp.t3_compte(v_v, 'T3-TEST Paris', 'jeux_argent');
    v_fc := pg_temp.t3_fiche(v_club, v_cc, 'T3-TEST Fiche Cave');
    v_fd := pg_temp.t3_fiche(v_club, v_cd, 'T3-TEST Fiche Paris');
    perform pg_temp.t3_encarts_on(v_club, v_fc);
    perform pg_temp.t3_encarts_on(v_club, v_fd);

    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_g, format('select * from public.soumettre_encart(%L, null, null, ''T3 cave'', null, false)', v_fc))
                             = 'P0001|DECLARATION_REQUISE', 'T05.1 alcool sans déclaration : refusé (R5)');
    v_e := pg_temp.t3_soumettre(v_g, v_fc, 'T3 cave', true);
    perform pg_temp.t3_verif(v_e is not null, 'T05.2 alcool avec déclaration : accepté');
    perform pg_temp.t3_valider(v_club, v_e);
    perform pg_temp.t3_verif((select statut from public.sponsor_encarts where id = v_e) = 'en_ligne', 'T05.3 le club valide l''encart déclaré');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_v, format('select * from public.soumettre_encart(%L, null, null, ''T3 paris'', null, false)', v_fd))
                             = 'P0001|SECTEUR_EXCLU', 'T05.4 jeux d''argent : aucun encart (R5)');

    raise exception 'FIN_TEST' using detail = '4 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into t3_resultats (test, ok, detail)
  values ('T05 secteurs alcool et jeux d''argent', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T06. Affichages et audience (même chiffre pour le club et le sponsor).
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_club uuid := pg_temp.t3_fx('club'); v_club2 uuid := pg_temp.t3_fx('club_2');
  v_g uuid := pg_temp.t3_fx('gerant'); v_v uuid := pg_temp.t3_fx('vendeur'); v_j uuid := pg_temp.t3_fx('adherent');
  v_ca uuid; v_fa uuid; v_n0 int; v_n1 int; v_plafond int; v_rc jsonb; v_rg jsonb; v_sql text;
  v_res text; v_det text;
begin
  begin
    v_ca := pg_temp.t3_compte(v_g, 'T3-TEST Entreprise A', 'restauration');
    perform pg_temp.t3_vendeur(v_ca, v_v);
    v_fa := pg_temp.t3_fiche(v_club, v_ca, 'T3-TEST Fiche A');
    perform pg_temp.t3_rejoindre();
    v_sql := format('select public.compter_affichages(%L, ''2026-2027'', array[%L]::uuid[]) as n', v_club, v_fa);

    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(null, v_sql) like '42501|%', 'T06.1 un visiteur ne compte pas d''affichage');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_v, v_sql) = 'P0001|ACCES_REFUSE', 'T06.2 une personne hors du club ne compte pas d''affichage');
    v_n0 := coalesce((select nombre from public.sponsor_affichages_jour where sponsor_id = v_fa), 0);
    perform pg_temp.t3_json(v_j, v_sql);
    v_n1 := (select nombre from public.sponsor_affichages_jour where sponsor_id = v_fa);
    perform pg_temp.t3_verif(v_n1 = v_n0 + 1, 'T06.3 l''adhérent du club compte un affichage');
    -- Plafond par fiche et par jour : 3 par membre du club (au moins 3).
    v_plafond := greatest(3, 3 * public.sponsors_nb_membres_club(v_club));
    if v_plafond <= 300 then
      for i in 1 .. v_plafond + 2 loop
        perform pg_temp.t3_json(v_j, v_sql);
      end loop;
      perform pg_temp.t3_verif((select nombre from public.sponsor_affichages_jour where sponsor_id = v_fa) = v_plafond,
                               'T06.4 plafond par fiche et par jour atteint, jamais dépassé : on ne gonfle pas les chiffres');
    end if;

    v_rc := pg_temp.t3_json(v_club, format('select affichages, clics, taux_clic from public.stats_audience_partenariat(%L, ''30j'')', v_fa));
    v_rg := pg_temp.t3_json(v_g, format('select affichages, clics, taux_clic from public.stats_audience_partenariat(%L, ''30j'')', v_fa));
    perform pg_temp.t3_verif(v_rc = v_rg and (v_rc -> 0 ->> 'affichages')::int >= 1, 'T06.5 audience identique pour le club et le gérant');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_v, format('select * from public.stats_audience_partenariat(%L, ''30j'')', v_fa)) = 'P0001|ACCES_REFUSE',
                             'T06.6 le vendeur ne lit pas l''audience');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_club2, format('select * from public.stats_audience_partenariat(%L, ''30j'')', v_fa)) = 'P0001|ACCES_REFUSE',
                             'T06.7 un autre club ne lit pas l''audience');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_j, 'select * from public.sponsor_affichages_jour') like '42501|%',
                             'T06.8 table des affichages fermée en lecture directe');

    raise exception 'FIN_TEST' using detail = '8 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into t3_resultats (test, ok, detail)
  values ('T06 affichages et audience', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T07. Clôture : qui peut clôturer, confirmation par le nom.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_club uuid := pg_temp.t3_fx('club'); v_club2 uuid := pg_temp.t3_fx('club_2');
  v_g uuid := pg_temp.t3_fx('gerant'); v_v uuid := pg_temp.t3_fx('vendeur'); v_j uuid := pg_temp.t3_fx('adherent');
  v_ca uuid; v_fa uuid; v_e uuid; v_r jsonb; v_sql text;
  v_res text; v_det text;
begin
  begin
    v_ca := pg_temp.t3_compte(v_g, 'T3-TEST Entreprise A', 'restauration');
    perform pg_temp.t3_vendeur(v_ca, v_v);
    v_fa := pg_temp.t3_fiche(v_club, v_ca, 'T3-TEST Fiche A');
    perform pg_temp.t3_offre(v_fa);
    perform pg_temp.t3_encarts_on(v_club, v_fa);
    v_e := pg_temp.t3_soumettre(v_g, v_fa, 'T3 accroche');
    perform pg_temp.t3_valider(v_club, v_e);
    v_sql := format('select * from public.cloturer_partenariat(%L, ''T3-TEST Fiche A'')', v_fa);

    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(null, v_sql) like '42501|%', 'T07.1 un visiteur ne clôture pas');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_g, v_sql) = 'P0001|ACCES_REFUSE', 'T07.2 le gérant sponsor ne clôture pas');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_v, v_sql) = 'P0001|ACCES_REFUSE', 'T07.3 le vendeur ne clôture pas');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_j, v_sql) = 'P0001|ACCES_REFUSE', 'T07.4 l''adhérent ne clôture pas');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_club2, v_sql) = 'P0001|ACCES_REFUSE', 'T07.5 un autre club ne clôture pas');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_club, format('select * from public.cloturer_partenariat(%L, ''Autre nom'')', v_fa))
                             = 'P0001|CONFIRMATION_INVALIDE', 'T07.6 nom mal tapé : refusé (R10)');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_club, format('update public.sponsors set cloture_le = now() where id = %L', v_fa)) like '42501|%',
                             'T07.7 le club ne clôture pas en direct (colonne fermée)');
    perform pg_temp.t3_verif((select cloture_le is null from public.sponsors where id = v_fa), 'T07.8 rien n''a été clôturé par les refus');

    v_r := pg_temp.t3_json(v_club, format('select * from public.cloturer_partenariat(%L, ''  t3-test fiche a '')', v_fa)) -> 0;
    perform pg_temp.t3_verif((v_r ->> 'offres_retirees')::int = 1 and (v_r ->> 'encarts_archives')::int = 1,
                             'T07.9 le club clôture (majuscules et espaces tolérés) : offre retirée, encart archivé');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_club, v_sql) = 'OK'
                             and (select count(*) from public.sponsor_offres_qr where sponsor_id = v_fa and statut = 'retiree') = 1,
                             'T07.10 double clic sans effet');

    raise exception 'FIN_TEST' using detail = '10 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into t3_resultats (test, ok, detail)
  values ('T07 clôture : droits et confirmation', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T08. Après la clôture : scan refusé, bandeau vide, lecture gardée,
--      écriture refusée.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_club uuid := pg_temp.t3_fx('club');
  v_g uuid := pg_temp.t3_fx('gerant'); v_v uuid := pg_temp.t3_fx('vendeur'); v_j uuid := pg_temp.t3_fx('adherent');
  v_ca uuid; v_fa uuid; v_oa uuid; v_e uuid; v_r jsonb; v_n int;
  v_res text; v_det text;
begin
  begin
    v_ca := pg_temp.t3_compte(v_g, 'T3-TEST Entreprise A', 'restauration');
    perform pg_temp.t3_vendeur(v_ca, v_v);
    v_fa := pg_temp.t3_fiche(v_club, v_ca, 'T3-TEST Fiche A');
    v_oa := pg_temp.t3_offre(v_fa);
    perform pg_temp.t3_confirmer(v_g, v_fa);
    perform pg_temp.t3_encarts_on(v_club, v_fa);
    v_e := pg_temp.t3_soumettre(v_g, v_fa, 'T3 accroche');
    perform pg_temp.t3_valider(v_club, v_e);
    perform pg_temp.t3_rejoindre();
    perform pg_temp.t3_qr(v_club, 'T3AAAAAA');
    perform pg_temp.t3_qr(v_club, 'T3BBBBBB');

    -- Avant : tout fonctionne.
    perform pg_temp.t3_verif(position(v_oa::text in pg_temp.t3_offres_carte(v_club)) > 0, 'T08.1 avant : l''offre est sur la carte de l''adhérent');
    perform pg_temp.t3_verif((pg_temp.t3_json(v_v, 'select * from public.verifier_carte(''T3AAAAAA'')') -> 0 ->> 'resultat') = 'valide',
                             'T08.2 avant : la caisse du sponsor reconnaît la carte');
    perform pg_temp.t3_verif(pg_temp.t3_bandeau(v_club, v_fa) is not null, 'T08.3 avant : la fiche est au bandeau');

    perform pg_temp.t3_json(v_club, format('select * from public.cloturer_partenariat(%L, ''T3-TEST Fiche A'')', v_fa));

    -- Effets coupés aussitôt.
    perform pg_temp.t3_verif(position(v_oa::text in pg_temp.t3_offres_carte(v_club)) = 0, 'T08.4 l''offre quitte la carte de l''adhérent');
    perform pg_temp.t3_verif((pg_temp.t3_json(v_v, 'select * from public.verifier_carte(''T3BBBBBB'')') -> 0 ->> 'resultat') = 'pas_d_offre',
                             'T08.5 caisse : « pas d''offre »');
    v_n := (select count(*) from public.sponsor_passages where sponsor_id = v_fa);
    perform pg_temp.t3_verif((pg_temp.t3_json(v_v, 'select * from public.valider_passage(''T3BBBBBB'', 20)') -> 0 ->> 'resultat') = 'pas_d_offre'
                             and (select count(*) from public.sponsor_passages where sponsor_id = v_fa) = v_n
                             and (select utilise_le is null from public.jetons_carte where code_court = 'T3BBBBBB'),
                             'T08.6 caisse : achat refusé, QR non consommé');
    perform pg_temp.t3_verif(pg_temp.t3_bandeau(v_club, v_fa) is null, 'T08.7 la fiche quitte le bandeau');
    perform pg_temp.t3_verif(coalesce((pg_temp.t3_json(v_j, format('select public.compter_affichages(%L, ''2026-2027'', array[%L]::uuid[]) as n', v_club, v_fa)) -> 0 ->> 'n')::int, 0) = 0,
                             'T08.8 aucun affichage compté');

    -- Lecture gardée des deux côtés.
    v_r := pg_temp.t3_json(v_g, format('select * from public.fiche_club_sponsor(%L)', v_fa)) -> 0;
    perform pg_temp.t3_verif(v_r ->> 'cloture_le' is not null and v_r ->> 'statut_contrat' = 'cloture'
                             and (v_r ->> 'montant_contrat')::numeric = 1000, 'T08.9 le sponsor lit toujours sa fiche (statut clôturé)');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_g, format('select * from public.stats_partenariat(%L, ''30j'')', v_fa)) = 'OK'
                             and pg_temp.t3_erreur_de(v_club, format('select * from public.stats_partenariat(%L, ''30j'')', v_fa)) = 'OK',
                             'T08.10 chiffres toujours lisibles (club et sponsor)');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_g, format('select * from public.versions_contrat_fiche(%L)', v_fa)) = 'OK',
                             'T08.11 versions du contrat toujours lisibles');

    -- Écriture refusée.
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_club, format('update public.sponsors set montant_contrat = 1 where id = %L', v_fa))
                             = 'P0001|PARTENARIAT_CLOTURE', 'T08.12 le club ne modifie plus les termes');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_club, format('update public.sponsors set notes = ''x'' where id = %L', v_fa))
                             = 'P0001|PARTENARIAT_CLOTURE', 'T08.13 ni les notes (fiche en lecture seule)');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_club, format('delete from public.sponsors where id = %L', v_fa))
                             = 'P0001|PARTENARIAT_CLOTURE', 'T08.14 le club ne supprime pas la fiche clôturée');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_g, format('select * from public.soumettre_encart(%L, null, null, ''T3 après'', null, false)', v_fa))
                             = 'P0001|PARTENARIAT_CLOTURE', 'T08.15 le sponsor ne soumet plus d''encart');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_club, format('select * from public.regler_encarts_sponsor(%L, true, ''payant'', 50)', v_fa))
                             = 'P0001|PARTENARIAT_CLOTURE', 'T08.16 le club ne règle plus les encarts');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_g, format('select * from public.sauver_offre_qr(%L, ''pourcentage'', 20, null, null, null, false, false)', v_fa))
                             like 'P0001|%', 'T08.17 le sponsor ne crée plus d''offre');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_club, format('select * from public.reconduire_partenariat(%L)', v_fa))
                             = 'P0001|PARTENARIAT_CLOTURE', 'T08.18 une fiche clôturée ne se reconduit pas');
    perform pg_temp.t3_verif((select notes = 'T3-NOTE-PRIVEE' and montant_contrat = 1000 from public.sponsors where id = v_fa),
                             'T08.19 la fiche est intacte');

    raise exception 'FIN_TEST' using detail = '19 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into t3_resultats (test, ok, detail)
  values ('T08 après la clôture', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T09. Reconduction : droits et refus.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_club uuid := pg_temp.t3_fx('club'); v_club2 uuid := pg_temp.t3_fx('club_2');
  v_g uuid := pg_temp.t3_fx('gerant'); v_v uuid := pg_temp.t3_fx('vendeur'); v_j uuid := pg_temp.t3_fx('adherent');
  v_ca uuid; v_fa uuid; v_fs uuid; v_fn uuid; v_sql text; v_nb int;
  v_res text; v_det text;
begin
  begin
    v_ca := pg_temp.t3_compte(v_g, 'T3-TEST Entreprise A', 'restauration');
    perform pg_temp.t3_vendeur(v_ca, v_v);
    v_fa := pg_temp.t3_fiche(v_club, v_ca, 'T3-TEST Fiche A');
    v_fs := pg_temp.t3_fiche(v_club, null, 'T3-TEST Sans compte');
    v_sql := format('select * from public.reconduire_partenariat(%L)', v_fa);
    v_nb := (select count(*) from public.sponsors);

    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(null, v_sql) like '42501|%', 'T09.1 un visiteur ne reconduit pas');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_g, v_sql) = 'P0001|ACCES_REFUSE', 'T09.2 le gérant sponsor ne reconduit pas');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_v, v_sql) = 'P0001|ACCES_REFUSE', 'T09.3 le vendeur ne reconduit pas');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_j, v_sql) = 'P0001|ACCES_REFUSE', 'T09.4 l''adhérent ne reconduit pas');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_club2, v_sql) = 'P0001|ACCES_REFUSE', 'T09.5 un autre club ne reconduit pas');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_club, format('select * from public.reconduire_partenariat(%L)', v_fs))
                             = 'P0001|SANS_COMPTE_SPONSOR', 'T09.6 fiche sans compte sponsor : renouvellement habituel (R13)');
    perform pg_temp.t3_verif((select count(*) from public.sponsors) = v_nb, 'T09.7 aucun refus n''a créé de fiche');

    -- Une fiche du même nom existe déjà pour la saison suivante.
    v_fn := pg_temp.t3_fiche(v_club, null, 'T3-TEST Fiche A', '2027-2028');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_club, v_sql) = 'P0001|SAISON_DEJA_PRESENTE',
                             'T09.8 saison suivante déjà créée (même nom) : refusé');
    perform pg_temp.t3_qui(null);
    delete from public.sponsors where id = v_fn;
    perform pg_temp.t3_qui(null);
    update public.sponsors set saison = '2026' where id = v_fa;
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_club, v_sql) = 'P0001|SAISON_INVALIDE', 'T09.9 saison illisible : refusé');

    raise exception 'FIN_TEST' using detail = '9 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into t3_resultats (test, ok, detail)
  values ('T09 reconduction : droits et refus', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T10. Reconduction réussie : nouvelle fiche, encart et offre recopiés,
--      ancienne fiche intacte, une seule offre sur la carte.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_club uuid := pg_temp.t3_fx('club');
  v_g uuid := pg_temp.t3_fx('gerant'); v_v uuid := pg_temp.t3_fx('vendeur');
  v_ca uuid; v_fa uuid; v_oa uuid; v_e uuid; v_r jsonb; v_r2 jsonb; v_new uuid; v_on uuid; v_avant text;
  v_res text; v_det text;
begin
  begin
    v_ca := pg_temp.t3_compte(v_g, 'T3-TEST Entreprise A', 'restauration');
    perform pg_temp.t3_vendeur(v_ca, v_v);
    v_fa := pg_temp.t3_fiche(v_club, v_ca, 'T3-TEST Fiche A');
    perform pg_temp.t3_qui(null);
    update public.sponsors set paiements = '[{"montant": 500, "date": "2026-10-01"}]'::jsonb where id = v_fa;
    v_oa := pg_temp.t3_offre(v_fa);
    perform pg_temp.t3_encarts_on(v_club, v_fa);
    v_e := pg_temp.t3_soumettre(v_g, v_fa, 'T3 accroche en ligne');
    perform pg_temp.t3_valider(v_club, v_e);
    perform pg_temp.t3_soumettre(v_g, v_fa, 'T3 accroche en attente');
    perform pg_temp.t3_confirmer(v_g, v_fa);
    perform pg_temp.t3_rejoindre();
    perform pg_temp.t3_qr(v_club, 'T3CCCCCC');
    v_avant := (select to_jsonb(s)::text from public.sponsors s where id = v_fa);

    v_r := pg_temp.t3_json(v_club, format('select * from public.reconduire_partenariat(%L)', v_fa)) -> 0;
    v_new := (v_r ->> 'sponsor_id')::uuid;
    perform pg_temp.t3_verif(v_r ->> 'saison' = '2027-2028' and (v_r ->> 'encart_recopie')::boolean
                             and (v_r ->> 'offre_recopiee')::boolean and not (v_r ->> 'deja_reconduit')::boolean,
                             'T10.1 le club reconduit : saison 2027-2028, encart et offre recopiés');
    perform pg_temp.t3_verif((select compte_sponsor_id = v_ca and reconduit_depuis = v_fa and contrat_confirme_le is null
                                     and paiements = '[]'::jsonb and notes is null and montant_contrat = 1000
                                     and encarts_autorises
                              from public.sponsors where id = v_new),
                             'T10.2 nouvelle fiche : même sponsor, à reconfirmer, paiements et notes vides, réglages gardés');
    perform pg_temp.t3_verif((select accroche from public.sponsor_encarts where sponsor_id = v_new and statut = 'en_ligne') = 'T3 accroche en ligne'
                             and not exists (select 1 from public.sponsor_encarts where sponsor_id = v_new and statut = 'soumis'),
                             'T10.3 encart en ligne recopié, encart en attente non recopié (R12)');
    perform pg_temp.t3_verif((select to_jsonb(s)::text from public.sponsors s where id = v_fa) = v_avant, 'T10.4 l''ancienne fiche est intacte');
    perform pg_temp.t3_verif(pg_temp.t3_bandeau(v_club, v_new, '2027-2028') ->> 'accroche' = 'T3 accroche en ligne',
                             'T10.5 bandeau de la saison suivante : l''encart y est déjà');

    v_r2 := pg_temp.t3_json(v_club, format('select * from public.reconduire_partenariat(%L)', v_fa)) -> 0;
    perform pg_temp.t3_verif((v_r2 ->> 'sponsor_id')::uuid = v_new and (v_r2 ->> 'deja_reconduit')::boolean
                             and (select count(*) from public.sponsors where reconduit_depuis = v_fa) = 1,
                             'T10.6 double clic : la même fiche, aucune en plus');

    v_on := (select id from public.sponsor_offres_qr where sponsor_id = v_new);
    perform pg_temp.t3_verif((select statut from public.sponsor_offres_qr where id = v_on) = 'soumise',
                             'T10.7 offre recopiée « à publier » chez le club');
    perform pg_temp.t3_verif(pg_temp.t3_offres_carte(v_club) like '%' || v_oa::text || '%'
                             and position(v_on::text in pg_temp.t3_offres_carte(v_club)) = 0,
                             'T10.8 tant qu''elle n''est pas publiée, l''adhérent garde l''ancienne offre (pas de trou)');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_g, format('select * from public.publier_offre_qr(%L)', v_on)) = 'P0001|ACCES_REFUSE',
                             'T10.9 le sponsor ne publie pas lui-même');
    perform pg_temp.t3_json(v_club, format('select * from public.publier_offre_qr(%L)', v_on));
    perform pg_temp.t3_verif((select statut from public.sponsor_offres_qr where id = v_oa) = 'retiree'
                             and pg_temp.t3_offres_carte(v_club) like '%' || v_on::text || '%'
                             and position(v_oa::text in pg_temp.t3_offres_carte(v_club)) = 0,
                             'T10.10 publiée : l''ancienne est retirée, une seule offre sur la carte');
    perform pg_temp.t3_verif((pg_temp.t3_json(v_v, 'select * from public.verifier_carte(''T3CCCCCC'')') -> 0 ->> 'resultat') = 'valide',
                             'T10.11 la caisse reconnaît toujours la même carte');

    v_r := pg_temp.t3_json(v_g, format('select * from public.fiche_club_sponsor(%L)', v_new)) -> 0;
    perform pg_temp.t3_verif(v_r ->> 'saison' = '2027-2028' and v_r ->> 'contrat_confirme_le' is null,
                             'T10.12 le sponsor voit la nouvelle saison, à confirmer');
    perform pg_temp.t3_confirmer(v_g, v_new);
    perform pg_temp.t3_verif((select contrat_confirme_le is not null from public.sponsors where id = v_new), 'T10.13 le sponsor reconfirme');

    raise exception 'FIN_TEST' using detail = '13 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into t3_resultats (test, ok, detail)
  values ('T10 reconduction réussie', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T11. Versions du contrat (R14).
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_club uuid := pg_temp.t3_fx('club'); v_club2 uuid := pg_temp.t3_fx('club_2');
  v_g uuid := pg_temp.t3_fx('gerant'); v_v uuid := pg_temp.t3_fx('vendeur'); v_j uuid := pg_temp.t3_fx('adherent');
  v_ca uuid; v_fa uuid; v_rc jsonb; v_rg jsonb; v_sql text;
  v_res text; v_det text;
begin
  begin
    v_ca := pg_temp.t3_compte(v_g, 'T3-TEST Entreprise A', 'restauration');
    perform pg_temp.t3_vendeur(v_ca, v_v);
    v_fa := pg_temp.t3_fiche(v_club, v_ca, 'T3-TEST Fiche A');
    v_sql := format('select * from public.versions_contrat_fiche(%L)', v_fa);

    -- Jamais confirmée : rien n'est gardé.
    perform pg_temp.t3_qui(v_club);
    update public.sponsors set montant_contrat = 1200 where id = v_fa;
    perform pg_temp.t3_qui(null);
    perform pg_temp.t3_verif(not exists (select 1 from public.sponsor_contrat_versions where sponsor_id = v_fa),
                             'T11.1 version jamais confirmée : pas gardée');

    perform pg_temp.t3_confirmer(v_g, v_fa);
    perform pg_temp.t3_qui(v_club);
    update public.sponsors set notes = 'T3-NOTE-MODIFIEE' where id = v_fa;
    update public.sponsors set paiements = '[{"montant": 100}]'::jsonb where id = v_fa;
    perform pg_temp.t3_qui(null);
    perform pg_temp.t3_verif(not exists (select 1 from public.sponsor_contrat_versions where sponsor_id = v_fa)
                             and (select contrat_confirme_le is not null from public.sponsors where id = v_fa),
                             'T11.2 notes et paiements : ni nouvelle version, ni reconfirmation');

    perform pg_temp.t3_qui(v_club);
    update public.sponsors set montant_contrat = 1500 where id = v_fa;
    update public.sponsors set date_fin = current_date + 300 where id = v_fa;
    perform pg_temp.t3_qui(null);
    perform pg_temp.t3_verif((select count(*) from public.sponsor_contrat_versions where sponsor_id = v_fa) = 1,
                             'T11.3 deux modifications sans confirmation entre elles : une seule version gardée');

    v_rc := pg_temp.t3_json(v_club, v_sql);
    v_rg := pg_temp.t3_json(v_g, v_sql);
    perform pg_temp.t3_verif(jsonb_array_length(v_rc) = 2 and (v_rc -> 0 ->> 'actuelle')::boolean
                             and v_rc -> 0 ->> 'confirmee_le' is null and v_rc -> 1 ->> 'confirmee_le' is not null,
                             'T11.4 club : version actuelle à confirmer + version confirmée gardée');
    perform pg_temp.t3_verif(v_rc = v_rg, 'T11.5 le gérant voit exactement la même chose que le club');
    perform pg_temp.t3_verif(exists (select 1 from jsonb_array_elements(v_rc -> 0 -> 'changements') c
                                     where c ->> 'terme' = 'montant_contrat' and (c ->> 'avant')::numeric = 1200 and (c ->> 'apres')::numeric = 1500)
                             and exists (select 1 from jsonb_array_elements(v_rc -> 0 -> 'changements') c where c ->> 'terme' = 'date_fin'),
                             'T11.6 changements : montant 1 200 → 1 500 et date de fin');
    perform pg_temp.t3_verif(v_rc::text not like '%T3-NOTE%' and v_rc::text not like '%T3-CONTACT%' and v_rc::text not like '%t3-prive%'
                             and v_rc::text not like '%_compte%', 'T11.7 aucune note, aucun contact, aucun compte dans les versions');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_v, v_sql) = 'P0001|ACCES_REFUSE', 'T11.8 le vendeur ne lit pas les versions');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_club2, v_sql) = 'P0001|ACCES_REFUSE', 'T11.9 un autre club ne lit pas les versions');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_j, v_sql) = 'P0001|ACCES_REFUSE', 'T11.10 l''adhérent ne lit pas les versions');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(null, v_sql) like '42501|%', 'T11.11 un visiteur ne lit pas les versions');
    perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_g, 'select * from public.sponsor_contrat_versions') like '42501|%'
                             and pg_temp.t3_erreur_de(v_club, format('delete from public.sponsor_contrat_versions where sponsor_id = %L', v_fa)) like '42501|%',
                             'T11.12 table des versions fermée (ni lecture, ni effacement directs)');

    perform pg_temp.t3_confirmer(v_g, v_fa);
    perform pg_temp.t3_qui(v_club);
    perform public.regler_encarts_sponsor(v_fa, true, 'payant', 80);
    perform pg_temp.t3_qui(null);
    v_rc := pg_temp.t3_json(v_club, v_sql);
    perform pg_temp.t3_verif(jsonb_array_length(v_rc) = 3
                             and exists (select 1 from jsonb_array_elements(v_rc -> 0 -> 'changements') c where c ->> 'terme' = 'encarts_montant'),
                             'T11.13 encarts payants après confirmation : nouvelle version gardée');

    raise exception 'FIN_TEST' using detail = '13 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into t3_resultats (test, ok, detail)
  values ('T11 versions du contrat', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T12. Fonctions internes et tables fermées à l'appli.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_g uuid := pg_temp.t3_fx('gerant'); v_club uuid := pg_temp.t3_fx('club');
  v_f text; v_u uuid; v_t text;
  v_res text; v_det text;
begin
  begin
    foreach v_f in array array[
      'select public.sponsor_termes_contrat(s) from public.sponsors s limit 1',
      'select public.sponsor_visuel_encart_ok(''https://exemple.invalid/x.png'', null)',
      'select public.sponsors_nb_membres_club(null)',
      'select * from public.sponsor_encart_visible(null)'] loop
      foreach v_u in array array[v_g, v_club] loop
        perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_u, v_f) like '42501|%', 'T12 fonction interne ouverte : ' || v_f);
      end loop;
      perform pg_temp.t3_verif(pg_temp.t3_erreur_de(null, v_f) like '42501|%', 'T12 fonction interne ouverte aux visiteurs : ' || v_f);
    end loop;
    foreach v_t in array array['sponsor_encarts', 'sponsor_affichages_jour', 'sponsor_contrat_versions'] loop
      perform pg_temp.t3_verif(pg_temp.t3_erreur_de(v_g, 'select 1 from public.' || v_t) like '42501|%'
                               and pg_temp.t3_erreur_de(v_club, 'select 1 from public.' || v_t) like '42501|%'
                               and pg_temp.t3_erreur_de(null, 'select 1 from public.' || v_t) like '42501|%',
                               'T12 table ouverte en lecture directe : ' || v_t);
    end loop;

    raise exception 'FIN_TEST' using detail = '15 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into t3_resultats (test, ok, detail)
  values ('T12 fonctions internes et tables fermées', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- R00. Rien ne reste : la base est exactement comme au départ.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_diff text;
begin
  perform pg_temp.t3_qui(null);
  select string_agg(a.quoi, ', ') into v_diff
  from pg_temp.t3_avant a
  join (
    select 'fiches'::text as quoi, (select md5(coalesce(string_agg(to_jsonb(s)::text, '' order by id), '')) from public.sponsors s) as v
    union all select 'comptes',     (select md5(coalesce(string_agg(to_jsonb(c)::text, '' order by id), '')) from public.comptes_sponsors c)
    union all select 'membres',     (select count(*)::text from public.sponsor_membres_compte)
    union all select 'encarts',     (select md5(coalesce(string_agg(to_jsonb(e)::text, '' order by id), '')) from public.sponsor_encarts e)
    union all select 'offres',      (select md5(coalesce(string_agg(to_jsonb(o)::text, '' order by id), '')) from public.sponsor_offres_qr o)
    union all select 'versions',    (select count(*)::text from public.sponsor_contrat_versions)
    union all select 'affichages',  (select md5(coalesce(string_agg(to_jsonb(a)::text, '' order by sponsor_id, jour), '')) from public.sponsor_affichages_jour a)
    union all select 'clics',       (select count(*)::text from public.sponsor_clics_log)
    union all select 'achats',      (select count(*)::text from public.sponsor_passages)
    union all select 'cartes',      (select count(*)::text from public.cartes_avantage)
    union all select 'qr',          (select count(*)::text from public.jetons_carte)
    union all select 'consentements', (select md5(coalesce(string_agg(to_jsonb(a)::text, '' order by user_id), '')) from public.avantages_consentements a)
    union all select 'affiliations', (select md5(coalesce(string_agg(joueur_id::text || educateur_id::text || coalesce(statut, '-'), '' order by educateur_id), '')) from public.affiliations where joueur_id = pg_temp.t3_fx('adherent'))
    union all select 'effectifs',   (select count(*)::text from public.equipe_joueurs where joueur_id = pg_temp.t3_fx('adherent'))
    union all select 'plans',       (select string_agg(id::text || plan, ',' order by id) from public.profiles where id in (select id from pg_temp.t3_fixtures))
  ) m on m.quoi = a.quoi
  where a.v is distinct from m.v;
  insert into t3_resultats (test, ok, detail)
  values ('R00 rien ne reste en base', v_diff is null,
          coalesce('ECHEC : ' || v_diff || ' a changé', 'fiches, comptes, encarts, offres, versions, affichages, cartes, QR, achats, liens : identiques'));
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- Résultat
-- ═════════════════════════════════════════════════════════════════════════
select test, ok, detail from (
  select n, test, ok, detail from t3_resultats
  union all
  select 1000, 'TOTAL', bool_and(ok),
         count(*) filter (where ok) || ' tests sur ' || count(*) || ' réussis'
  from t3_resultats
) x
order by n;
