-- Espace sponsor, étape 2 — TESTS SQL (bloc 6). Aucun effet durable.
--
-- À lancer APRÈS les blocs 1 à 5. Si l'un manque, le fichier s'arrête au
-- contrôle F0 sans rien faire.
--
-- Comment ça marche :
--  * Chaque test (T01 à T15) tourne dans un bloc qui se termine TOUJOURS par
--    une erreur volontaire « FIN_TEST » : tout ce que le test a créé ou
--    modifié (comptes sponsors, fiches, offres, cartes, QR, achats,
--    interrupteur, liens de club, dates de naissance) est annulé.
--  * Seuls restent, le temps de la session, deux tables et quelques
--    fonctions TEMPORAIRES (pg_temp), effacées à la déconnexion, visibles
--    par personne d'autre.
--  * Aucun utilisateur n'est créé et aucun e-mail n'est envoyé (une
--    invitation de vendeur ne fait qu'enregistrer une ligne). Des comptes de
--    test existants servent de « figurants » le temps d'un test.
--  * L'interrupteur est allumé ou éteint À L'INTÉRIEUR des tests seulement :
--    à la fin, il est exactement comme avant.
--
-- Résultat : la dernière requête affiche une ligne par test (ok = true),
-- une ligne R00 « rien ne reste en base » et une ligne TOTAL
-- « 16 tests sur 16 réussis ». En cas d'échec, la colonne detail donne le
-- contrôle exact qui a échoué (ECHEC Txx.y ...).
--
-- Figurants (relevés en prod le 2026-12-16, lecture seule) :
--   club      = club de test (plan club, outil Finances ouvert)
--   club_2    = second club de test (« autre club »)
--   adherent  = joueur de test (le test le rattache au club et lui donne
--               un âge, puis tout est annulé)
--   gerant    = éducateur de test du club : gérant du sponsor A, et
--               « éducateur » de l'adhérent dans le club
--   vendeur   = second éducateur de test (staff du club_2) : vendeur du
--               sponsor A, ou gérant du sponsor B selon le test

-- ═════════════════════════════════════════════════════════════════════════
-- 0. Préparation de la session (objets temporaires uniquement)
-- ═════════════════════════════════════════════════════════════════════════
drop table if exists pg_temp.t2_resultats;
drop table if exists pg_temp.t2_fixtures;
drop table if exists pg_temp.t2_avant;
create temp table t2_resultats (n serial, test text not null, ok boolean not null, detail text);
create temp table t2_fixtures (nom text primary key, id uuid not null);
insert into t2_fixtures (nom, id) values
  ('club',     '0e341547-f2de-4ac2-9229-4a2b2711652b'),
  ('club_2',   'af8db5d3-ea32-4d9b-b5bf-fb6062505826'),
  ('adherent', '7caeb888-e2d7-4c5c-baf5-62f69217cc32'),
  ('gerant',   '75df7fba-40e1-4c93-8902-91d7239c404c'),
  ('vendeur',  '9f30757b-0125-4206-8218-22d8743d9029');

-- Identifiant d'un figurant.
create or replace function pg_temp.t2_fx(p_nom text) returns uuid
language sql stable as $f$ select id from pg_temp.t2_fixtures where nom = p_nom $f$;

-- Change l'identité courante : null → rôle d'origine (postgres), sinon
-- utilisateur connecté p_uid (rôle authenticated).
create or replace function pg_temp.t2_qui(p_uid uuid) returns void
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

-- Visiteur non connecté (rôle anon).
create or replace function pg_temp.t2_anon() returns void
language plpgsql as $f$
begin
  perform pg_temp.t2_qui(null);
  perform set_config('role', 'anon', true);
end $f$;

-- Lance une instruction et renvoie 'OK' ou 'SQLSTATE|message' (annulée si
-- elle échoue). Les erreurs métier donnent 'P0001|CODE'.
create or replace function pg_temp.t2_erreur(p_sql text) returns text
language plpgsql as $f$
begin
  execute p_sql;
  return 'OK';
exception when others then
  return sqlstate || '|' || sqlerrm;
end $f$;

-- Toutes les lignes d'une requête, en JSON (rôle courant).
create or replace function pg_temp.t2_json(p_sql text) returns jsonb
language plpgsql as $f$
declare v jsonb;
begin
  execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from (%s) x', p_sql) into v;
  return v;
end $f$;

-- Contrôle : arrête le test avec le libellé si la condition est fausse.
create or replace function pg_temp.t2_verif(p_ok boolean, p_libelle text) returns void
language plpgsql as $f$
begin
  if p_ok is not true then
    raise exception 'ECHEC %', p_libelle;
  end if;
end $f$;

-- Interrupteur et testeurs (le temps du test).
create or replace function pg_temp.t2_interrupteur(p_actif boolean, p_testeurs uuid[]) returns void
language plpgsql as $f$
begin
  perform pg_temp.t2_qui(null);
  update public.sponsor_reglages set avantages_actifs = p_actif, testeurs = p_testeurs where id;
end $f$;

-- Compte sponsor actif, CGU acceptées, avec son gérant.
create or replace function pg_temp.t2_compte(p_gerant uuid, p_raison text, p_secteur text) returns uuid
language plpgsql as $f$
declare v_c uuid;
begin
  perform pg_temp.t2_qui(null);
  insert into public.comptes_sponsors (raison_sociale, siret, secteur, statut, cree_par, cgu_acceptees_le, contact_email)
  values (p_raison, '12345678901234', p_secteur, 'actif', p_gerant, now(), 't2-contact-prive@exemple.invalid')
  returning id into v_c;
  insert into public.sponsor_membres_compte (compte_id, user_id, role) values (v_c, p_gerant, 'gerant');
  return v_c;
end $f$;

-- Vendeur ajouté directement (le parcours d'invitation est testé en T08).
create or replace function pg_temp.t2_vendeur(p_compte uuid, p_uid uuid) returns uuid
language plpgsql as $f$
declare v_m uuid;
begin
  perform pg_temp.t2_qui(null);
  insert into public.sponsor_membres_compte (compte_id, user_id, role) values (p_compte, p_uid, 'vendeur')
  returning id into v_m;
  return v_m;
end $f$;

-- Fiche sponsor d'un club, contrat en cours, données « privées »
-- reconnaissables (pour vérifier qu'elles ne fuient pas).
create or replace function pg_temp.t2_fiche(p_club uuid, p_compte uuid, p_entreprise text) returns uuid
language plpgsql as $f$
declare v_f uuid;
begin
  perform pg_temp.t2_qui(null);
  insert into public.sponsors (club_id, saison, entreprise, compte_sponsor_id, montant_contrat, date_signature, date_fin,
                               notes, contact_nom, contact_email)
  values (p_club, '2026-2027', p_entreprise, p_compte, 1000, current_date - 30, current_date + 200,
          'T2-NOTE-PRIVEE', 'T2-CONTACT-PRIVE', 't2-prive@exemple.invalid')
  returning id into v_f;
  return v_f;
end $f$;

-- Offre déjà publiée (10 % par défaut), en vigueur depuis 10 jours.
create or replace function pg_temp.t2_offre(p_fiche uuid, p_type text default 'pourcentage', p_valeur numeric default 10)
returns uuid
language plpgsql as $f$
declare v_o uuid;
begin
  perform pg_temp.t2_qui(null);
  insert into public.sponsor_offres_qr (sponsor_id, type_remise, valeur, date_debut, statut, publiee_le)
  values (p_fiche, p_type, case when p_type = 'aucune' then null else p_valeur end, current_date - 10, 'publiee', now())
  returning id into v_o;
  return v_o;
end $f$;

-- L'adhérent rejoint le club (affiliation acceptée chez le gérant, éducateur
-- du club) et reçoit un âge. p_age null : date de naissance inconnue.
create or replace function pg_temp.t2_age(p_age integer) returns void
language plpgsql as $f$
begin
  perform pg_temp.t2_qui(null);
  delete from public.equipe_joueurs where joueur_id = pg_temp.t2_fx('adherent') and prenom = 'T2-PRENOM-ADHERENT';
  if p_age is not null then
    insert into public.equipe_joueurs (joueur_id, prenom, nom, date_naissance)
    values (pg_temp.t2_fx('adherent'), 'T2-PRENOM-ADHERENT', 'T2-NOM-ADHERENT',
            ((now() at time zone 'Europe/Paris')::date - make_interval(years => p_age))::date);
  end if;
end $f$;

create or replace function pg_temp.t2_rejoindre(p_age integer default 20) returns void
language plpgsql as $f$
begin
  perform pg_temp.t2_qui(null);
  insert into public.affiliations (joueur_id, educateur_id, statut)
  values (pg_temp.t2_fx('adherent'), pg_temp.t2_fx('gerant'), 'accepte')
  on conflict (educateur_id, joueur_id) do update set statut = 'accepte';
  perform pg_temp.t2_age(p_age);
end $f$;

-- L'adhérent active ses avantages (fonction ouverte pour lui).
create or replace function pg_temp.t2_activer() returns void
language plpgsql as $f$
begin
  perform pg_temp.t2_qui(pg_temp.t2_fx('adherent'));
  perform public.activer_avantages();
  perform pg_temp.t2_qui(null);
end $f$;

-- Un QR de l'adhérent pour un club : (jeton de 64 caractères, code court).
create or replace function pg_temp.t2_qr(p_club uuid, out jeton text, out code text)
language plpgsql as $f$
begin
  perform pg_temp.t2_qui(pg_temp.t2_fx('adherent'));
  select j.jeton, j.code_court into jeton, code from public.jeton_carte(p_club) j;
  perform pg_temp.t2_qui(null);
end $f$;

-- Résultat de verifier_carte pour un utilisateur ('ERREUR:...' si elle lève).
create or replace function pg_temp.t2_verifier(p_uid uuid, p_code text) returns text
language plpgsql as $f$
declare v text;
begin
  perform pg_temp.t2_qui(p_uid);
  v := pg_temp.t2_erreur(format('select 1 from public.verifier_carte(%L)', p_code));
  if v = 'OK' then
    select c.resultat into v from public.verifier_carte(p_code) c;
  else
    v := 'ERREUR:' || split_part(v, '|', 2);
  end if;
  perform pg_temp.t2_qui(null);
  return v;
end $f$;

-- Achat inséré directement (jeux de données des chiffres et annulations).
create or replace function pg_temp.t2_achat(p_offre uuid, p_fiche uuid, p_compte uuid, p_club uuid, p_montant numeric,
                                           p_adherent uuid, p_saisi_par uuid, p_le timestamptz default now())
returns uuid
language plpgsql as $f$
declare v uuid;
begin
  perform pg_temp.t2_qui(null);
  insert into public.sponsor_passages (offre_id, sponsor_id, compte_sponsor_id, club_id, saison, montant, remise_appliquee,
                                       saisi_par, adherent_id, cree_le)
  values (p_offre, p_fiche, p_compte, p_club, '2026-2027', p_montant, round(p_montant / 10, 2), p_saisi_par, p_adherent, p_le)
  returning id into v;
  return v;
end $f$;

-- Les tests passent par les rôles anon et authenticated : ils doivent
-- pouvoir utiliser ces objets temporaires (sans effet hors de cette session).
grant select on pg_temp.t2_fixtures to anon, authenticated;
grant execute on function pg_temp.t2_fx(text), pg_temp.t2_qui(uuid), pg_temp.t2_anon(), pg_temp.t2_erreur(text),
  pg_temp.t2_json(text), pg_temp.t2_verif(boolean, text), pg_temp.t2_interrupteur(boolean, uuid[]),
  pg_temp.t2_compte(uuid, text, text), pg_temp.t2_vendeur(uuid, uuid), pg_temp.t2_fiche(uuid, uuid, text),
  pg_temp.t2_offre(uuid, text, numeric), pg_temp.t2_age(integer), pg_temp.t2_rejoindre(integer),
  pg_temp.t2_activer(), pg_temp.t2_qr(uuid), pg_temp.t2_verifier(uuid, text),
  pg_temp.t2_achat(uuid, uuid, uuid, uuid, numeric, uuid, uuid, timestamptz)
  to anon, authenticated;

-- ═════════════════════════════════════════════════════════════════════════
-- F0. Prérequis (lecture seule). Arrête tout si quelque chose ne va pas.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_f text;
begin
  foreach v_f in array array[
    'public.avantages_actifs()', 'public.accepter_cgu_sponsor()', 'public.offre_qr_de_fiche(uuid)',
    'public.sauver_offre_qr(uuid, text, numeric, text, date, date, boolean, boolean)', 'public.soumettre_offre_qr(uuid)',
    'public.offres_qr_club(uuid)', 'public.publier_offre_qr(uuid)', 'public.retirer_offre_qr(uuid)',
    'public.activer_avantages()', 'public.desactiver_avantages()', 'public.mes_avantages()', 'public.jeton_carte(uuid)',
    'public.verifier_carte(text)', 'public.valider_passage(text, numeric, boolean)', 'public.annuler_passage(uuid)',
    'public.mes_passages_recents()', 'public.inviter_vendeur(text)', 'public.apercu_invitation_vendeur(uuid)',
    'public.accepter_invitation_vendeur(uuid)', 'public.retirer_vendeur(uuid)', 'public.lister_vendeurs()',
    'public.stats_partenariat(uuid, text, date, date)', 'public.stats_comparaison_clubs(text, date, date)',
    'public.export_passages_partenariat(uuid, text, date, date)', 'public.purger_liens_passages(boolean)'] loop
    if to_regprocedure(v_f) is null then
      raise exception 'ARRÊT F0 : la fonction % n''existe pas (blocs 1 à 5 à lancer d''abord). Aucun test lancé.', v_f;
    end if;
  end loop;
  if (select count(*) from public.profiles
      where (id = pg_temp.t2_fx('club') or id = pg_temp.t2_fx('club_2')) and plan = 'club') <> 2 then
    raise exception 'ARRÊT F0 : un des deux clubs de test n''est plus un compte club.';
  end if;
  if (select count(*) from public.profiles
      where id in (pg_temp.t2_fx('adherent'), pg_temp.t2_fx('gerant'), pg_temp.t2_fx('vendeur'))
        and plan not in ('club', 'sponsor')) <> 3 then
    raise exception 'ARRÊT F0 : un figurant n''existe plus, ou il est devenu club ou sponsor : choisir un autre compte de test.';
  end if;
  if exists (select 1 from public.sponsor_membres_compte
             where user_id in (select id from pg_temp.t2_fixtures)) then
    raise exception 'ARRÊT F0 : un figurant appartient déjà à un compte sponsor.';
  end if;
  if not exists (select 1 from public.club_educateurs
                 where club_id = pg_temp.t2_fx('club') and educateur_id = pg_temp.t2_fx('gerant') and statut = 'accepte') then
    raise exception 'ARRÊT F0 : le figurant « gerant » n''est plus éducateur accepté du club de test.';
  end if;
  if exists (select 1 from public.affiliations a join public.club_educateurs ce on ce.educateur_id = a.educateur_id
             where a.joueur_id = pg_temp.t2_fx('adherent') and a.statut = 'accepte' and ce.statut = 'accepte'
               and ce.club_id = pg_temp.t2_fx('club_2')) then
    raise exception 'ARRÊT F0 : l''adhérent de test est membre du second club (le test « autre club » ne serait pas probant).';
  end if;
  if exists (select 1 from public.equipe_joueurs
             where joueur_id = pg_temp.t2_fx('adherent') and date_naissance is not null) then
    raise exception 'ARRÊT F0 : l''adhérent de test a déjà une date de naissance dans un effectif (les tests d''âge ne seraient pas probants).';
  end if;
  if exists (select 1 from public.avantages_consentements where user_id in (select id from pg_temp.t2_fixtures))
     or exists (select 1 from public.cartes_avantage where user_id in (select id from pg_temp.t2_fixtures)) then
    raise exception 'ARRÊT F0 : un figurant a déjà activé ses avantages ou possède une carte.';
  end if;
  if not exists (select 1 from auth.users where id = pg_temp.t2_fx('vendeur') and email_confirmed_at is not null) then
    raise exception 'ARRÊT F0 : l''adresse e-mail du figurant « vendeur » n''est pas confirmée (T08 ne serait pas probant).';
  end if;
  if exists (select 1 from public.sponsors where entreprise like 'T2-TEST %')
     or exists (select 1 from public.comptes_sponsors where raison_sociale like 'T2-TEST %') then
    raise exception 'ARRÊT F0 : des données T2-TEST existent déjà dans la base (anormal, à signaler).';
  end if;
end $$;

-- État de départ (comparé à la fin : rien ne doit rester).
create temp table t2_avant as
select 'reglages'::text as quoi, (select md5(string_agg(to_jsonb(r)::text, '')) from public.sponsor_reglages r) as v
union all select 'offres',        (select count(*)::text from public.sponsor_offres_qr)
union all select 'consentements', (select count(*)::text from public.avantages_consentements)
union all select 'cartes',        (select count(*)::text from public.cartes_avantage)
union all select 'qr',            (select count(*)::text from public.jetons_carte)
union all select 'achats',        (select md5(coalesce(string_agg(id::text || coalesce(adherent_id::text, '-') || coalesce(annule_le::text, '-'), '' order by id), '')) from public.sponsor_passages)
union all select 'invitations',   (select count(*)::text from public.sponsor_invitations_vendeurs)
union all select 'membres',       (select count(*)::text from public.sponsor_membres_compte)
union all select 'comptes',       (select count(*)::text from public.comptes_sponsors)
union all select 'fiches',        (select count(*)::text from public.sponsors)
union all select 'affiliations',  (select md5(coalesce(string_agg(id::text || coalesce(statut, '-'), '' order by id), '')) from public.affiliations where joueur_id = pg_temp.t2_fx('adherent'))
union all select 'effectifs',     (select count(*)::text from public.equipe_joueurs where joueur_id = pg_temp.t2_fx('adherent'))
union all select 'plans',         (select string_agg(id::text || plan, ',' order by id) from public.profiles where id in (select id from pg_temp.t2_fixtures));

-- ═════════════════════════════════════════════════════════════════════════
-- T01. Interrupteur éteint : tout ce qui touche un adhérent est refusé.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_j uuid := pg_temp.t2_fx('adherent'); v_g uuid := pg_temp.t2_fx('gerant');
  v_club uuid := pg_temp.t2_fx('club');
  v_ca uuid; v_fa uuid; q record; v_n int;
  v_res text; v_det text;
begin
  begin
    v_ca := pg_temp.t2_compte(v_g, 'T2-TEST Entreprise A', 'restauration');
    v_fa := pg_temp.t2_fiche(v_club, v_ca, 'T2-TEST Fiche A');
    perform pg_temp.t2_offre(v_fa);
    perform pg_temp.t2_rejoindre(20);
    perform pg_temp.t2_interrupteur(false, '{}');

    perform pg_temp.t2_qui(v_j);
    perform pg_temp.t2_verif(public.avantages_actifs() is false, 'T01.1 avantages_actifs() = false pour l''adhérent');
    perform pg_temp.t2_verif((select etat from public.mes_avantages()) = 'fonction_fermee', 'T01.2 mes_avantages : fonction_fermee');
    perform pg_temp.t2_verif(pg_temp.t2_erreur('select * from public.activer_avantages()') = 'P0001|FONCTION_FERMEE', 'T01.3 activer refusé');
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.jeton_carte(%L)', v_club)) = 'P0001|FONCTION_FERMEE', 'T01.4 QR refusé');

    -- Un QR obtenu pendant que la fonction est ouverte meurt à l'extinction.
    perform pg_temp.t2_interrupteur(false, array[v_j, v_g]);
    perform pg_temp.t2_activer();
    select * into q from pg_temp.t2_qr(v_club);
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.code) = 'valide', 'T01.5 testeurs (adhérent + gérant) : carte valable');
    perform pg_temp.t2_interrupteur(false, '{}');
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.code) = 'ERREUR:FONCTION_FERMEE', 'T01.6 éteint : vérification refusée');
    perform pg_temp.t2_qui(v_g);
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.valider_passage(%L, 20)', q.code)) = 'P0001|FONCTION_FERMEE',
                             'T01.7 éteint : achat refusé');
    perform pg_temp.t2_qui(v_j);
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.jeton_carte(%L)', v_club)) = 'P0001|FONCTION_FERMEE', 'T01.8 éteint : plus de QR');
    -- Testeur côté caisse seulement : l'adhérent non testeur est refusé.
    perform pg_temp.t2_interrupteur(false, array[v_g]);
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.code) = 'carte_non_valable', 'T01.9 adhérent non testeur : carte non valable');
    -- Allumé pour tous.
    perform pg_temp.t2_interrupteur(true, '{}');
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.code) = 'valide', 'T01.10 interrupteur allumé : carte valable');
    perform pg_temp.t2_qui(null);
    select count(*) into v_n from public.sponsor_passages where compte_sponsor_id = v_ca;
    perform pg_temp.t2_verif(v_n = 0, 'T01.11 aucun achat enregistré');

    raise exception 'FIN_TEST' using detail = '11 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into t2_resultats (test, ok, detail)
  values ('T01 interrupteur éteint = tout refusé', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T02. Âge : moins de 15 ans, date inconnue ou future, 15 ans pile, offre
--      réservée aux majeurs.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_j uuid := pg_temp.t2_fx('adherent'); v_g uuid := pg_temp.t2_fx('gerant');
  v_club uuid := pg_temp.t2_fx('club');
  v_ca uuid; v_fa uuid; v_oa uuid; q record; v_m jsonb;
  v_res text; v_det text;
begin
  begin
    v_ca := pg_temp.t2_compte(v_g, 'T2-TEST Entreprise A', 'restauration');
    v_fa := pg_temp.t2_fiche(v_club, v_ca, 'T2-TEST Fiche A');
    v_oa := pg_temp.t2_offre(v_fa);
    perform pg_temp.t2_rejoindre(null);
    perform pg_temp.t2_interrupteur(true, '{}');

    perform pg_temp.t2_qui(v_j);
    perform pg_temp.t2_verif((select etat from public.mes_avantages()) = 'date_naissance_inconnue', 'T02.1 date inconnue : état');
    perform pg_temp.t2_verif(pg_temp.t2_erreur('select * from public.activer_avantages()') = 'P0001|DATE_NAISSANCE_INCONNUE', 'T02.2 date inconnue : activation refusée');

    perform pg_temp.t2_qui(null);
    insert into public.equipe_joueurs (joueur_id, prenom, date_naissance)
    values (v_j, 'T2-PRENOM-ADHERENT', current_date + 400);
    perform pg_temp.t2_qui(v_j);
    perform pg_temp.t2_verif((select etat from public.mes_avantages()) = 'date_naissance_inconnue', 'T02.3 date future = inconnue');

    perform pg_temp.t2_age(14);
    perform pg_temp.t2_qui(v_j);
    perform pg_temp.t2_verif((select etat from public.mes_avantages()) = 'moins_de_15_ans', 'T02.4 14 ans : état');
    perform pg_temp.t2_verif(pg_temp.t2_erreur('select * from public.activer_avantages()') = 'P0001|AGE_INSUFFISANT', 'T02.5 14 ans : activation refusée');
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.jeton_carte(%L)', v_club)) = 'P0001|AGE_INSUFFISANT', 'T02.6 14 ans : pas de QR');

    perform pg_temp.t2_age(15);   -- 15 ans aujourd'hui même
    perform pg_temp.t2_qui(v_j);
    perform pg_temp.t2_verif(pg_temp.t2_erreur('select * from public.activer_avantages()') = 'OK', 'T02.7 15 ans pile : activation acceptée');
    perform pg_temp.t2_verif((select etat from public.mes_avantages()) = 'actif', 'T02.8 15 ans : état actif');
    select * into q from pg_temp.t2_qr(v_club);
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.code) = 'valide', 'T02.9 15 ans : carte valable');

    -- L'âge est relu au moment du scan.
    perform pg_temp.t2_age(14);
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.code) = 'carte_non_valable', 'T02.10 redevenu « moins de 15 ans » : refusé au scan');
    perform pg_temp.t2_age(null);
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.code) = 'carte_non_valable', 'T02.11 date effacée : refusé au scan');

    -- Offre réservée aux majeurs : invisible et refusée à 16 ans, valable à 20.
    perform pg_temp.t2_qui(null);
    update public.sponsor_offres_qr set reservee_majeurs = true where id = v_oa;
    perform pg_temp.t2_age(16);
    perform pg_temp.t2_qui(v_j);
    select clubs into v_m from public.mes_avantages();
    perform pg_temp.t2_verif(jsonb_array_length(v_m -> 0 -> 'offres') = 0, 'T02.12 16 ans : offre « majeurs » invisible');
    select * into q from pg_temp.t2_qr(v_club);
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.code) = 'carte_non_valable', 'T02.13 16 ans : offre « majeurs » refusée');
    perform pg_temp.t2_qui(v_g);
    perform pg_temp.t2_verif((select resultat from public.valider_passage(q.code, 20)) = 'carte_non_valable', 'T02.14 16 ans : aucun achat');
    perform pg_temp.t2_age(20);
    perform pg_temp.t2_qui(v_j);
    select clubs into v_m from public.mes_avantages();
    perform pg_temp.t2_verif(jsonb_array_length(v_m -> 0 -> 'offres') = 1, 'T02.15 20 ans : offre « majeurs » visible');
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.code) = 'valide', 'T02.16 20 ans : offre « majeurs » valable');

    raise exception 'FIN_TEST' using detail = '16 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into t2_resultats (test, ok, detail)
  values ('T02 âge : 15 ans, date inconnue, majeurs', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T03. Consentement retiré : carte et QR effacés, scan refusé aussitôt.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_j uuid := pg_temp.t2_fx('adherent'); v_g uuid := pg_temp.t2_fx('gerant');
  v_club uuid := pg_temp.t2_fx('club');
  v_ca uuid; v_fa uuid; q record; q2 record;
  v_res text; v_det text;
begin
  begin
    v_ca := pg_temp.t2_compte(v_g, 'T2-TEST Entreprise A', 'restauration');
    v_fa := pg_temp.t2_fiche(v_club, v_ca, 'T2-TEST Fiche A');
    perform pg_temp.t2_offre(v_fa);
    perform pg_temp.t2_rejoindre(20);
    perform pg_temp.t2_interrupteur(true, '{}');

    perform pg_temp.t2_qui(v_j);
    perform pg_temp.t2_verif((select etat from public.mes_avantages()) = 'a_activer', 'T03.1 avant activation : a_activer');
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.jeton_carte(%L)', v_club)) = 'P0001|AVANTAGES_NON_ACTIVES',
                             'T03.2 pas de QR sans consentement');
    perform pg_temp.t2_activer();
    select * into q from pg_temp.t2_qr(v_club);
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.code) = 'valide', 'T03.3 activé : carte valable');

    perform pg_temp.t2_qui(v_j);
    perform public.desactiver_avantages();
    perform pg_temp.t2_verif((select etat from public.mes_avantages()) = 'a_activer', 'T03.4 désactivé : a_activer');
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.code) = 'carte_non_valable', 'T03.5 désactivé : ancien QR refusé');
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.jeton) = 'carte_non_valable', 'T03.6 désactivé : jeton complet refusé');
    perform pg_temp.t2_qui(v_j);
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.jeton_carte(%L)', v_club)) = 'P0001|AVANTAGES_NON_ACTIVES',
                             'T03.7 désactivé : plus de QR');
    perform pg_temp.t2_qui(null);
    perform pg_temp.t2_verif(not exists (select 1 from public.cartes_avantage where user_id = v_j), 'T03.8 carte effacée');
    perform pg_temp.t2_verif((select not actif and desactive_le is not null from public.avantages_consentements where user_id = v_j),
                             'T03.9 retrait daté');

    perform pg_temp.t2_activer();
    select * into q2 from pg_temp.t2_qr(v_club);
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q2.code) = 'valide', 'T03.10 réactivé : nouveau QR valable');
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.code) = 'carte_non_valable', 'T03.11 réactivé : l''ancien QR reste mort');
    -- Second verrou : consentement retiré sans que la carte soit effacée
    -- (modification directe en base) : le scan est quand même refusé.
    perform pg_temp.t2_qui(null);
    update public.avantages_consentements set actif = false, desactive_le = now() where user_id = v_j;
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q2.code) = 'carte_non_valable', 'T03.12 consentement relu au moment du scan');

    raise exception 'FIN_TEST' using detail = '12 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into t2_resultats (test, ok, detail)
  values ('T03 consentement retiré', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T04. QR : illisible, expiré, rejoué, renvoyé, autre club, club quitté,
--      propre carte.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_j uuid := pg_temp.t2_fx('adherent'); v_g uuid := pg_temp.t2_fx('gerant'); v_h uuid := pg_temp.t2_fx('vendeur');
  v_club uuid := pg_temp.t2_fx('club'); v_club2 uuid := pg_temp.t2_fx('club_2');
  v_ca uuid; v_cb uuid; v_fa uuid; v_fb uuid; q record; r record; v_n int;
  v_res text; v_det text;
begin
  begin
    v_ca := pg_temp.t2_compte(v_g, 'T2-TEST Entreprise A', 'restauration');
    v_fa := pg_temp.t2_fiche(v_club, v_ca, 'T2-TEST Fiche A');
    perform pg_temp.t2_offre(v_fa);
    -- Sponsor B : offre seulement dans le second club.
    v_cb := pg_temp.t2_compte(v_h, 'T2-TEST Entreprise B', 'automobile');
    v_fb := pg_temp.t2_fiche(v_club2, v_cb, 'T2-TEST Fiche B');
    perform pg_temp.t2_offre(v_fb);
    perform pg_temp.t2_rejoindre(20);
    perform pg_temp.t2_interrupteur(true, '{}');
    perform pg_temp.t2_activer();
    select * into q from pg_temp.t2_qr(v_club);

    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, 'ABC') = 'code_illisible', 'T04.1 code illisible');
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, 'ABCDEFGH') = 'carte_non_valable', 'T04.2 code inconnu');
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, lower(left(q.code, 4) || '-' || right(q.code, 4))) = 'valide',
                             'T04.3 code court en minuscules avec tiret');
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.jeton) = 'valide', 'T04.4 jeton complet (64 caractères)');

    -- Autre club : la carte du club 1 ne vaut rien chez un sponsor du club 2.
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_h, q.code) = 'pas_d_offre', 'T04.5 sponsor d''un autre club : pas d''offre');
    perform pg_temp.t2_qui(v_j);
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.jeton_carte(%L)', v_club2)) = 'P0001|ACCES_REFUSE',
                             'T04.6 pas de carte pour un club dont on n''est pas membre');

    -- Rejoué : usage unique ; même vendeur, même montant = achat renvoyé.
    perform pg_temp.t2_qui(v_g);
    select * into r from public.valider_passage(q.code, 20);
    perform pg_temp.t2_verif(r.resultat = 'valide' and not r.deja_enregistre, 'T04.7 premier passage enregistré');
    select * into r from public.valider_passage(q.code, 20);
    perform pg_temp.t2_verif(r.resultat = 'valide' and r.deja_enregistre, 'T04.8 second envoi identique : achat renvoyé, pas recompté');
    select * into r from public.valider_passage(q.code, 35);
    perform pg_temp.t2_verif(r.resultat = 'qr_expire', 'T04.9 QR rejoué avec un autre montant : refusé');
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.code) = 'qr_expire', 'T04.10 QR déjà servi : « expiré » à la vérification');
    perform pg_temp.t2_qui(null);
    select count(*) into v_n from public.sponsor_passages where compte_sponsor_id = v_ca;
    perform pg_temp.t2_verif(v_n = 1, 'T04.11 un seul achat en base');

    -- Expiré (5 minutes).
    select * into q from pg_temp.t2_qr(v_club);
    update public.jetons_carte set created_at = now() - interval '8 minutes', expire_le = now() - interval '3 minutes'
     where code_court = q.code;
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.code) = 'qr_expire', 'T04.12 QR de plus de 5 minutes : expiré');
    perform pg_temp.t2_qui(v_g);
    perform pg_temp.t2_verif((select resultat from public.valider_passage(q.code, 20)) = 'qr_expire', 'T04.13 QR expiré : aucun achat');

    -- Club quitté : la carte tombe.
    select * into q from pg_temp.t2_qr(v_club);
    update public.affiliations set statut = 'refuse' where joueur_id = v_j and educateur_id = v_g;
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.code) = 'carte_non_valable', 'T04.14 club quitté : refusé');
    update public.affiliations set statut = 'accepte' where joueur_id = v_j and educateur_id = v_g;

    -- Propre carte : l'adhérent, devenu vendeur du sponsor A, ne se scanne pas.
    perform pg_temp.t2_vendeur(v_ca, v_j);
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_j, q.code) = 'carte_non_valable', 'T04.15 sa propre carte : refusée');

    raise exception 'FIN_TEST' using detail = '15 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into t2_resultats (test, ok, detail)
  values ('T04 QR expiré, rejoué, autre club, propre carte', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T05. Offre et contrat : non publiée, hors dates, retirée, contrat terminé
--      (clôture manuelle simulée), CGU absentes, compte non actif.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_j uuid := pg_temp.t2_fx('adherent'); v_g uuid := pg_temp.t2_fx('gerant');
  v_club uuid := pg_temp.t2_fx('club');
  v_ca uuid; v_fa uuid; v_oa uuid; q record; v_n int;
  v_res text; v_det text;
begin
  begin
    v_ca := pg_temp.t2_compte(v_g, 'T2-TEST Entreprise A', 'restauration');
    v_fa := pg_temp.t2_fiche(v_club, v_ca, 'T2-TEST Fiche A');
    v_oa := pg_temp.t2_offre(v_fa);
    perform pg_temp.t2_rejoindre(20);
    perform pg_temp.t2_interrupteur(true, '{}');
    perform pg_temp.t2_activer();
    select * into q from pg_temp.t2_qr(v_club);
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.code) = 'valide', 'T05.0 situation de départ valable');

    update public.sponsor_offres_qr set statut = 'brouillon' where id = v_oa;
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.code) = 'pas_d_offre', 'T05.1 brouillon : pas d''offre');
    update public.sponsor_offres_qr set statut = 'soumise', soumise_le = now() where id = v_oa;
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.code) = 'pas_d_offre', 'T05.2 soumise mais pas publiée : pas d''offre');
    update public.sponsor_offres_qr set statut = 'publiee' where id = v_oa;

    update public.sponsor_offres_qr set date_debut = current_date + 2 where id = v_oa;
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.code) = 'pas_d_offre', 'T05.3 offre pas encore commencée');
    update public.sponsor_offres_qr set date_debut = current_date - 10, date_fin = current_date - 2 where id = v_oa;
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.code) = 'pas_d_offre', 'T05.4 offre terminée');
    update public.sponsor_offres_qr set date_fin = null where id = v_oa;

    -- Clôture manuelle simulée : date de fin du contrat dépassée.
    update public.sponsors set date_fin = current_date - 2 where id = v_fa;
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.code) = 'pas_d_offre', 'T05.5 contrat terminé : scan coupé');
    perform pg_temp.t2_qui(v_g);
    perform pg_temp.t2_verif((select resultat from public.valider_passage(q.code, 20)) = 'pas_d_offre', 'T05.6 contrat terminé : aucun achat');
    perform pg_temp.t2_qui(v_j);
    perform pg_temp.t2_verif(jsonb_array_length((select clubs from public.mes_avantages()) -> 0 -> 'offres') = 0,
                             'T05.7 contrat terminé : offre retirée de la carte');
    perform pg_temp.t2_qui(null);
    update public.sponsors set date_fin = current_date + 200 where id = v_fa;

    update public.comptes_sponsors set cgu_acceptees_le = null where id = v_ca;
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.code) = 'pas_d_offre', 'T05.8 CGU non acceptées : pas d''offre');
    update public.comptes_sponsors set cgu_acceptees_le = now() where id = v_ca;

    update public.comptes_sponsors set statut = 'en_attente_validation' where id = v_ca;
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.code) = 'ERREUR:ACCES_REFUSE', 'T05.9 compte sponsor non actif : caisse fermée');
    update public.comptes_sponsors set statut = 'actif' where id = v_ca;

    perform pg_temp.t2_qui(v_g);
    perform public.retirer_offre_qr(v_oa);
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.code) = 'pas_d_offre', 'T05.10 offre retirée par le gérant : coupée aussitôt');
    perform pg_temp.t2_qui(null);
    select count(*) into v_n from public.sponsor_passages where compte_sponsor_id = v_ca;
    perform pg_temp.t2_verif(v_n = 0, 'T05.11 aucun achat enregistré');

    raise exception 'FIN_TEST' using detail = '12 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into t2_resultats (test, ok, detail)
  values ('T05 offre non publiée, hors dates, contrat terminé', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T06. Secteurs : jeux d'argent refusés, alcool encadré.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_g uuid := pg_temp.t2_fx('gerant');
  v_club uuid := pg_temp.t2_fx('club');
  v_ca uuid; v_fa uuid; v_oa uuid; q record; o record;
  v_res text; v_det text;
begin
  begin
    v_ca := pg_temp.t2_compte(v_g, 'T2-TEST Entreprise A', 'jeux_argent');
    v_fa := pg_temp.t2_fiche(v_club, v_ca, 'T2-TEST Fiche A');
    perform pg_temp.t2_rejoindre(20);
    perform pg_temp.t2_interrupteur(true, '{}');

    perform pg_temp.t2_qui(v_g);
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format(
      'select * from public.sauver_offre_qr(%L, ''pourcentage'', 10, null, null, null, true, false)', v_fa)) = 'P0001|SECTEUR_JEUX_ARGENT',
      'T06.1 jeux d''argent : offre refusée');
    perform pg_temp.t2_verif((select not offre_possible from public.offre_qr_de_fiche(v_fa)), 'T06.2 jeux d''argent : « offre impossible » affiché');
    -- Même publiée à la main en base, elle ne vaut rien en caisse.
    v_oa := pg_temp.t2_offre(v_fa);
    perform pg_temp.t2_activer();
    select * into q from pg_temp.t2_qr(v_club);
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.code) = 'pas_d_offre', 'T06.3 jeux d''argent : jamais valable en caisse');
    update public.sponsor_offres_qr set statut = 'soumise', soumise_le = now() where id = v_oa;
    perform pg_temp.t2_qui(pg_temp.t2_fx('club'));
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.publier_offre_qr(%L)', v_oa)) = 'P0001|SECTEUR_JEUX_ARGENT',
                             'T06.4 jeux d''argent : le club ne peut pas publier');

    -- Alcool : déclaration exigée, majeurs forcé.
    perform pg_temp.t2_qui(null);
    delete from public.sponsor_offres_qr where id = v_oa;
    update public.comptes_sponsors set secteur = 'alcool' where id = v_ca;
    perform pg_temp.t2_qui(v_g);
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format(
      'select * from public.sauver_offre_qr(%L, ''pourcentage'', 10, null, null, null, false, false)', v_fa)) = 'P0001|DECLARATION_ALCOOL_REQUISE',
      'T06.5 alcool sans déclaration : refusé');
    select * into o from public.sauver_offre_qr(v_fa, 'pourcentage', 10, null, null, null, false, true);
    perform pg_temp.t2_verif(o.statut = 'brouillon', 'T06.6 alcool avec déclaration : accepté');
    perform pg_temp.t2_qui(null);
    perform pg_temp.t2_verif((select reservee_majeurs from public.sponsor_offres_qr where id = o.offre_id), 'T06.7 alcool : réservée aux majeurs d''office');
    -- Publiée à la main sans « majeurs » : jamais en vigueur.
    update public.sponsor_offres_qr set reservee_majeurs = false, statut = 'publiee', publiee_le = now() where id = o.offre_id;
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.code) = 'pas_d_offre', 'T06.8 alcool sans « majeurs » : jamais valable');

    raise exception 'FIN_TEST' using detail = '8 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into t2_resultats (test, ok, detail)
  values ('T06 jeux d''argent refusés, alcool encadré', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T07. Isolation : le sponsor B ne voit ni ne touche rien du sponsor A.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_j uuid := pg_temp.t2_fx('adherent'); v_g uuid := pg_temp.t2_fx('gerant'); v_h uuid := pg_temp.t2_fx('vendeur');
  v_club uuid := pg_temp.t2_fx('club');
  v_ca uuid; v_cb uuid; v_fa uuid; v_fb uuid; v_oa uuid; v_ob uuid; v_pa uuid; v_x jsonb;
  v_res text; v_det text;
begin
  begin
    v_ca := pg_temp.t2_compte(v_g, 'T2-TEST Entreprise A', 'restauration');
    v_cb := pg_temp.t2_compte(v_h, 'T2-TEST Entreprise B', 'automobile');
    v_fa := pg_temp.t2_fiche(v_club, v_ca, 'T2-TEST Fiche A');
    v_fb := pg_temp.t2_fiche(v_club, v_cb, 'T2-TEST Fiche B');
    v_oa := pg_temp.t2_offre(v_fa);
    v_ob := pg_temp.t2_offre(v_fb);
    v_pa := pg_temp.t2_achat(v_oa, v_fa, v_ca, v_club, 40, v_j, v_g);
    perform pg_temp.t2_achat(v_oa, v_fa, v_ca, v_club, 60, v_j, v_g);
    perform pg_temp.t2_achat(v_ob, v_fb, v_cb, v_club, 25, v_j, v_h);

    perform pg_temp.t2_qui(v_h);
    perform pg_temp.t2_verif((select count(*) from public.offre_qr_de_fiche(v_fa)) = 0, 'T07.1 B ne lit pas l''offre de A');
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format(
      'select * from public.sauver_offre_qr(%L, ''pourcentage'', 50, null, null, null, false, false)', v_fa)) = 'P0001|ACCES_REFUSE',
      'T07.2 B ne modifie pas l''offre de A');
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.retirer_offre_qr(%L)', v_oa)) = 'P0001|ACCES_REFUSE',
                             'T07.3 B ne retire pas l''offre de A');
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.stats_partenariat(%L, ''30j'')', v_fa)) = 'P0001|ACCES_REFUSE',
                             'T07.4 B ne voit pas les chiffres de A');
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.export_passages_partenariat(%L, ''30j'')', v_fa)) = 'P0001|ACCES_REFUSE',
                             'T07.5 B n''exporte pas les achats de A');
    v_x := pg_temp.t2_json('select * from public.stats_comparaison_clubs(''30j'')');
    perform pg_temp.t2_verif(jsonb_array_length(v_x) = 1 and v_x -> 0 ->> 'sponsor_id' = v_fb::text and (v_x -> 0 ->> 'ca')::numeric = 25,
                             'T07.6 comparaison de B : sa seule fiche, son seul CA');
    v_x := pg_temp.t2_json('select * from public.mes_passages_recents()');
    perform pg_temp.t2_verif(jsonb_array_length(v_x) = 1 and (v_x -> 0 ->> 'montant')::numeric = 25, 'T07.7 B ne liste que ses achats');
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.annuler_passage(%L)', v_pa)) = 'P0001|PASSAGE_INCONNU',
                             'T07.8 B n''annule pas un achat de A');
    perform pg_temp.t2_verif((select count(*) from public.stats_partenariat(v_fb, '30j') s where s.ca = 25 and s.passages = 1) = 1,
                             'T07.9 B voit ses propres chiffres');

    perform pg_temp.t2_qui(v_g);
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.stats_partenariat(%L, ''30j'')', v_fb)) = 'P0001|ACCES_REFUSE',
                             'T07.10 A ne voit pas les chiffres de B');
    perform pg_temp.t2_verif((select count(*) from public.stats_partenariat(v_fa, '30j') s where s.ca = 100 and s.passages = 2) = 1,
                             'T07.11 A voit ses propres chiffres (sans ceux de B, même club)');

    perform pg_temp.t2_qui(null);
    perform pg_temp.t2_verif(exists (select 1 from public.sponsor_offres_qr where id = v_oa and statut = 'publiee' and valeur = 10),
                             'T07.12 l''offre de A est intacte');

    raise exception 'FIN_TEST' using detail = '12 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into t2_resultats (test, ok, detail)
  values ('T07 isolation entre sponsors A et B', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T08. Vendeur : invitation liée à l'adresse, caisse seulement, aucun
--      contrat ni montant cumulé, retrait immédiat.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_j uuid := pg_temp.t2_fx('adherent'); v_g uuid := pg_temp.t2_fx('gerant'); v_v uuid := pg_temp.t2_fx('vendeur');
  v_club uuid := pg_temp.t2_fx('club');
  v_ca uuid; v_fa uuid; v_oa uuid; v_jeton uuid; v_m uuid; q record; r record; v_x jsonb; v_email text; v_plan text;
  v_res text; v_det text;
begin
  begin
    v_ca := pg_temp.t2_compte(v_g, 'T2-TEST Entreprise A', 'restauration');
    v_fa := pg_temp.t2_fiche(v_club, v_ca, 'T2-TEST Fiche A');
    v_oa := pg_temp.t2_offre(v_fa);
    perform pg_temp.t2_rejoindre(20);
    perform pg_temp.t2_interrupteur(true, '{}');
    perform pg_temp.t2_activer();
    select email into v_email from auth.users where id = v_v;

    -- Invitation : lien lié à l'adresse saisie par le gérant.
    perform pg_temp.t2_qui(v_g);
    select i.jeton into v_jeton from public.inviter_vendeur(v_email) i;
    -- Lien transféré à un autre compte sponsor (l'adhérent, déguisé en
    -- sponsor le temps de ce contrôle).
    perform pg_temp.t2_qui(null);
    select plan into v_plan from public.profiles where id = v_j;
    update public.profiles set plan = 'sponsor' where id = v_j;
    perform pg_temp.t2_qui(v_j);
    perform pg_temp.t2_verif((select not adresse_ok from public.apercu_invitation_vendeur(v_jeton)), 'T08.1 lien transféré : adresse non reconnue');
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.accepter_invitation_vendeur(%L)', v_jeton)) = 'P0001|ADRESSE_DIFFERENTE',
                             'T08.2 lien transféré : refusé');
    perform pg_temp.t2_qui(null);
    update public.profiles set plan = v_plan where id = v_j;
    update public.profiles set plan = 'sponsor' where id = v_v;
    perform pg_temp.t2_qui(v_v);
    perform pg_temp.t2_verif((select adresse_ok from public.apercu_invitation_vendeur(v_jeton)), 'T08.3 bonne adresse reconnue');
    perform public.accepter_invitation_vendeur(v_jeton);
    perform pg_temp.t2_verif((select role from public.mon_compte_sponsor()) = 'vendeur', 'T08.4 le vendeur est rattaché');

    -- Ce que le vendeur ne voit pas.
    perform pg_temp.t2_verif((select siret is null and contact_email is null from public.mon_compte_sponsor()), 'T08.5 ni SIRET ni contacts');
    perform pg_temp.t2_verif((select count(*) from public.mes_clubs_sponsor()) = 0, 'T08.6 aucun contrat (Mes clubs)');
    perform pg_temp.t2_verif((select count(*) from public.fiche_club_sponsor(v_fa)) = 0, 'T08.7 aucune fiche de contrat');
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.confirmer_contrat_sponsor(%L, 1)', v_fa)) like 'P0001|RESERVE_GERANT%',
                             'T08.8 ne confirme pas un contrat');
    perform pg_temp.t2_verif((select count(*) from public.offre_qr_de_fiche(v_fa)) = 0, 'T08.9 ne lit pas les offres');
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format(
      'select * from public.sauver_offre_qr(%L, ''pourcentage'', 50, null, null, null, false, false)', v_fa)) = 'P0001|RESERVE_GERANT',
      'T08.10 ne modifie pas l''offre');
    perform pg_temp.t2_verif(pg_temp.t2_erreur('select * from public.accepter_cgu_sponsor()') = 'P0001|RESERVE_GERANT', 'T08.11 n''accepte pas les CGU');
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.stats_partenariat(%L, ''saison'')', v_fa)) = 'P0001|ACCES_REFUSE',
                             'T08.12 aucun chiffre');
    perform pg_temp.t2_verif(pg_temp.t2_erreur('select * from public.stats_comparaison_clubs(''saison'')') = 'P0001|ACCES_REFUSE', 'T08.13 aucune comparaison');
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.export_passages_partenariat(%L, ''saison'')', v_fa)) = 'P0001|ACCES_REFUSE',
                             'T08.14 aucun export');
    perform pg_temp.t2_verif(pg_temp.t2_erreur('select * from public.lister_vendeurs()') = 'P0001|ACCES_REFUSE', 'T08.15 ne liste pas les vendeurs');
    perform pg_temp.t2_verif(pg_temp.t2_erreur('select * from public.inviter_vendeur(''autre@exemple.invalid'')') = 'P0001|ACCES_REFUSE',
                             'T08.16 n''invite personne');

    -- La caisse : il scanne, il ne voit que ses achats.
    select * into q from pg_temp.t2_qr(v_club);
    perform pg_temp.t2_qui(v_v);
    select * into r from public.valider_passage(q.code, 30);
    perform pg_temp.t2_verif(r.resultat = 'valide' and r.remise_appliquee = 3 and r.montant_a_payer = 27, 'T08.17 le vendeur enregistre un achat');
    perform pg_temp.t2_achat(v_oa, v_fa, v_ca, v_club, 80, v_j, v_g);
    perform pg_temp.t2_qui(v_v);
    v_x := pg_temp.t2_json('select * from public.mes_passages_recents()');
    perform pg_temp.t2_verif(jsonb_array_length(v_x) = 1 and (v_x -> 0 ->> 'saisi_par_moi')::boolean, 'T08.18 vendeur : seulement ses achats');
    perform pg_temp.t2_qui(v_g);
    perform pg_temp.t2_verif((select count(*) from public.mes_passages_recents()) = 2, 'T08.19 gérant : tous les achats du compte');

    -- Retrait : plus de caisse, tout de suite ; l'achat reste.
    select l.ligne_id into v_m from public.lister_vendeurs() l where l.nature = 'vendeur';
    perform public.retirer_vendeur(v_m);
    select * into q from pg_temp.t2_qr(v_club);
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_v, q.code) = 'ERREUR:ACCES_REFUSE', 'T08.20 vendeur retiré : caisse fermée');
    perform pg_temp.t2_qui(null);
    perform pg_temp.t2_verif((select count(*) from public.sponsor_passages where compte_sponsor_id = v_ca and annule_le is null) = 2,
                             'T08.21 ses achats restent comptés');

    raise exception 'FIN_TEST' using detail = '21 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into t2_resultats (test, ok, detail)
  values ('T08 vendeur : caisse seulement, sans contrats', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T09. Visiteur non connecté et accès directs aux tables : tout est fermé.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_g uuid := pg_temp.t2_fx('gerant');
  v_club uuid := pg_temp.t2_fx('club');
  v_n int; v_t text;
  v_res text; v_det text;
begin
  begin
    -- Catalogue : anon n'exécute aucune fonction de l'étape 2 ; authenticated
    -- n'exécute ni les fonctions internes ni la purge.
    select count(*) into v_n
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and coalesce(obj_description(p.oid, 'pg_proc'), '') like 'digital-football:espace-sponsor-etape2%';
    perform pg_temp.t2_verif(v_n = 36, format('T09.1 36 fonctions de l''étape 2 trouvées (%s)', v_n));
    perform pg_temp.t2_verif(not exists (
      select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and coalesce(obj_description(p.oid, 'pg_proc'), '') like 'digital-football:espace-sponsor-etape2%'
        and has_function_privilege('anon', p.oid, 'EXECUTE')), 'T09.2 anon n''exécute aucune fonction');
    perform pg_temp.t2_verif(not exists (
      select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public'
        and (coalesce(obj_description(p.oid, 'pg_proc'), '') like 'digital-football:espace-sponsor-etape2 (interne)%'
             or p.proname = 'purger_liens_passages')
        and has_function_privilege('authenticated', p.oid, 'EXECUTE')), 'T09.3 internes et purge fermées à l''appli');

    perform pg_temp.t2_interrupteur(true, '{}');
    perform pg_temp.t2_anon();
    foreach v_t in array array[
      'select * from public.mes_avantages()', 'select * from public.activer_avantages()',
      format('select * from public.jeton_carte(%L)', v_club), 'select * from public.verifier_carte(''ABCDEFGH'')',
      'select * from public.valider_passage(''ABCDEFGH'', 10)', format('select * from public.offres_qr_club(%L)', v_club),
      'select * from public.stats_comparaison_clubs(''30j'')', 'select * from public.lister_vendeurs()',
      format('select * from public.apercu_invitation_vendeur(%L)', gen_random_uuid())] loop
      perform pg_temp.t2_verif(pg_temp.t2_erreur(v_t) like '42501|%', 'T09.4 anon refusé : ' || v_t);
    end loop;
    foreach v_t in array array['sponsor_reglages','sponsor_offres_qr','avantages_consentements','cartes_avantage',
                               'jetons_carte','sponsor_passages','sponsor_invitations_vendeurs'] loop
      perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select count(*) from public.%I', v_t)) like '42501|%', 'T09.5 anon : table fermée ' || v_t);
    end loop;

    perform pg_temp.t2_qui(v_g);
    foreach v_t in array array['sponsor_reglages','sponsor_offres_qr','avantages_consentements','cartes_avantage',
                               'jetons_carte','sponsor_passages','sponsor_invitations_vendeurs'] loop
      perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select count(*) from public.%I', v_t)) like '42501|%', 'T09.6 connecté : lecture fermée ' || v_t);
    end loop;
    perform pg_temp.t2_verif(pg_temp.t2_erreur('update public.sponsor_reglages set avantages_actifs = true') like '42501|%',
                             'T09.7 connecté : interrupteur intouchable');
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format(
      'insert into public.sponsor_passages (club_id, montant) values (%L, 10)', v_club)) like '42501|%', 'T09.8 connecté : pas d''achat inventé');
    perform pg_temp.t2_verif(pg_temp.t2_erreur('select * from public.purger_liens_passages(false)') like '42501|%', 'T09.9 connecté : pas de purge');
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select public.avantages_tranche_age(%L)', v_g)) like '42501|%', 'T09.10 connecté : fonctions internes fermées');

    raise exception 'FIN_TEST' using detail = '30 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into t2_resultats (test, ok, detail)
  values ('T09 anon et tables fermés', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T10. Seuil de 5 adhérents ; mêmes chiffres pour le club et le sponsor.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_g uuid := pg_temp.t2_fx('gerant');
  v_club uuid := pg_temp.t2_fx('club');
  v_ca uuid; v_fa uuid; v_oa uuid; s record; v_xc jsonb; v_xs jsonb; v_a uuid; v_p uuid;
  v_res text; v_det text;
begin
  begin
    v_ca := pg_temp.t2_compte(v_g, 'T2-TEST Entreprise A', 'restauration');
    v_fa := pg_temp.t2_fiche(v_club, v_ca, 'T2-TEST Fiche A');
    v_oa := pg_temp.t2_offre(v_fa);
    -- 4 adhérents différents (les figurants servent d'identifiants).
    foreach v_a in array array[pg_temp.t2_fx('adherent'), pg_temp.t2_fx('gerant'), pg_temp.t2_fx('vendeur'), pg_temp.t2_fx('club_2')] loop
      perform pg_temp.t2_achat(v_oa, v_fa, v_ca, v_club, 50, v_a, v_g, now() - interval '2 days');
    end loop;

    perform pg_temp.t2_qui(v_g);
    select * into s from public.stats_partenariat(v_fa, '30j');
    perform pg_temp.t2_verif(s.adherents_moins_de_5 and s.adherents_au_moins is null, 'T10.1 4 adhérents : « moins de 5 », aucun nombre');
    perform pg_temp.t2_verif(s.ca = 200 and s.passages = 4, 'T10.2 sous le seuil, CA et passages restent affichés (E11)');
    v_xs := pg_temp.t2_json(format('select * from public.stats_partenariat(%L, ''30j'')', v_fa));
    perform pg_temp.t2_qui(v_club);
    v_xc := pg_temp.t2_json(format('select * from public.stats_partenariat(%L, ''30j'')', v_fa));
    perform pg_temp.t2_verif(v_xs = v_xc, 'T10.3 club et sponsor : chiffres identiques');

    perform pg_temp.t2_achat(v_oa, v_fa, v_ca, v_club, 50, v_club, v_g, now() - interval '1 day');
    perform pg_temp.t2_qui(v_g);
    select * into s from public.stats_partenariat(v_fa, '30j');
    perform pg_temp.t2_verif(not s.adherents_moins_de_5 and s.adherents_au_moins = 5, 'T10.4 5 adhérents : tranche « 5 à 9 »');
    perform pg_temp.t2_achat(v_oa, v_fa, v_ca, v_club, 50, pg_temp.t2_fx('adherent'), v_g, now() - interval '1 day');
    perform pg_temp.t2_qui(v_g);
    select * into s from public.stats_partenariat(v_fa, '30j');
    perform pg_temp.t2_verif(s.adherents_au_moins = 5 and s.passages = 6, 'T10.5 un passage de plus : même tranche');

    -- Achat annulé : hors chiffres, compté à part.
    v_p := pg_temp.t2_achat(v_oa, v_fa, v_ca, v_club, 999, pg_temp.t2_fx('adherent'), v_g, now() - interval '1 hour');
    update public.sponsor_passages set annule_le = now(), annule_par = v_g where id = v_p;
    perform pg_temp.t2_qui(v_g);
    select * into s from public.stats_partenariat(v_fa, '30j');
    perform pg_temp.t2_verif(s.ca = 300 and s.passages = 6 and s.passages_annules = 1, 'T10.6 achat annulé hors chiffres');

    -- Ni la comparaison ni l'export ne parlent d'adhérents.
    v_xs := pg_temp.t2_json('select * from public.stats_comparaison_clubs(''30j'')')
         || pg_temp.t2_json(format('select * from public.export_passages_partenariat(%L, ''30j'')', v_fa));
    perform pg_temp.t2_verif(v_xs::text not like '%adherent%', 'T10.7 comparaison et export sans adhérents');
    perform pg_temp.t2_verif(jsonb_array_length(pg_temp.t2_json(format('select * from public.export_passages_partenariat(%L, ''30j'')', v_fa))) = 7,
                             'T10.8 export : une ligne par achat (annulé compris)');

    -- Un autre club ne lit pas ces chiffres.
    perform pg_temp.t2_qui(pg_temp.t2_fx('club_2'));
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.stats_partenariat(%L, ''30j'')', v_fa)) = 'P0001|ACCES_REFUSE',
                             'T10.9 autre club : refusé');

    raise exception 'FIN_TEST' using detail = '9 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into t2_resultats (test, ok, detail)
  values ('T10 seuil de 5 adhérents, mêmes chiffres', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T11. Aucune identité : rien de ce que reçoivent le sponsor, le vendeur
--      ou le club ne désigne l'adhérent.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_j uuid := pg_temp.t2_fx('adherent'); v_g uuid := pg_temp.t2_fx('gerant'); v_v uuid := pg_temp.t2_fx('vendeur');
  v_club uuid := pg_temp.t2_fx('club');
  v_ca uuid; v_fa uuid; q record; v_txt text; v_email text; v_carte text; v_prenom text; v_nom text; v_k text;
  v_res text; v_det text;
begin
  begin
    v_ca := pg_temp.t2_compte(v_g, 'T2-TEST Entreprise A', 'restauration');
    v_fa := pg_temp.t2_fiche(v_club, v_ca, 'T2-TEST Fiche A');
    perform pg_temp.t2_offre(v_fa);
    perform pg_temp.t2_vendeur(v_ca, v_v);
    perform pg_temp.t2_rejoindre(20);
    perform pg_temp.t2_interrupteur(true, '{}');
    perform pg_temp.t2_activer();
    select email into v_email from auth.users where id = v_j;
    select nullif(btrim(coalesce(prenom, '')), ''), nullif(btrim(coalesce(nom, '')), '') into v_prenom, v_nom
    from public.profiles where id = v_j;

    select * into q from pg_temp.t2_qr(v_club);
    perform pg_temp.t2_qui(v_g);
    v_txt := pg_temp.t2_json(format('select * from public.verifier_carte(%L)', q.code))::text
          || pg_temp.t2_json(format('select * from public.valider_passage(%L, 42)', q.code))::text;
    select * into q from pg_temp.t2_qr(v_club);
    perform pg_temp.t2_qui(v_v);
    v_txt := v_txt
          || pg_temp.t2_json(format('select * from public.valider_passage(%L, 17)', q.code))::text
          || pg_temp.t2_json('select * from public.mes_passages_recents()')::text
          || pg_temp.t2_json('select * from public.mon_compte_sponsor()')::text;
    perform pg_temp.t2_qui(v_g);
    v_txt := v_txt
          || pg_temp.t2_json('select * from public.mes_passages_recents()')::text
          || pg_temp.t2_json(format('select * from public.stats_partenariat(%L, ''saison'')', v_fa))::text
          || pg_temp.t2_json('select * from public.stats_comparaison_clubs(''saison'')')::text
          || pg_temp.t2_json(format('select * from public.export_passages_partenariat(%L, ''saison'')', v_fa))::text
          || pg_temp.t2_json(format('select * from public.offre_qr_de_fiche(%L)', v_fa))::text;
    perform pg_temp.t2_qui(v_club);
    v_txt := v_txt
          || pg_temp.t2_json(format('select * from public.offres_qr_club(%L)', v_club))::text
          || pg_temp.t2_json(format('select * from public.stats_partenariat(%L, ''saison'')', v_fa))::text
          || pg_temp.t2_json(format('select * from public.export_passages_partenariat(%L, ''saison'')', v_fa))::text;
    perform pg_temp.t2_qui(null);
    select string_agg(code_carte::text || ' ' || id::text, ' ') into v_carte from public.cartes_avantage where user_id = v_j;

    perform pg_temp.t2_verif(v_txt like '%T2-TEST Fiche A%' and v_txt like '%42%', 'T11.1 les réponses sont bien lues (contrôle non vide)');
    perform pg_temp.t2_verif(v_txt not like '%' || v_j::text || '%', 'T11.2 aucun identifiant de l''adhérent');
    perform pg_temp.t2_verif(v_txt not like '%' || v_email || '%', 'T11.3 aucune adresse e-mail de l''adhérent');
    perform pg_temp.t2_verif(v_txt not like '%T2-PRENOM-ADHERENT%' and v_txt not like '%T2-NOM-ADHERENT%', 'T11.4 aucun nom tiré de l''effectif');
    perform pg_temp.t2_verif((v_prenom is null or char_length(v_prenom) < 3 or v_txt not like '%"' || v_prenom || '%')
                             and (v_nom is null or char_length(v_nom) < 3 or v_txt not like '%"' || v_nom || '%'), 'T11.5 aucun nom du profil');
    perform pg_temp.t2_verif(v_carte is not null and v_txt not like '%' || split_part(v_carte, ' ', 1) || '%'
                             and v_txt not like '%' || split_part(v_carte, ' ', 2) || '%', 'T11.6 ni la carte ni son code');
    perform pg_temp.t2_verif(v_txt not like '%' || v_g::text || '%' and v_txt not like '%' || v_v::text || '%', 'T11.7 aucun identifiant de vendeur');
    perform pg_temp.t2_verif(v_txt not like '%T2-NOTE-PRIVEE%' and v_txt not like '%T2-CONTACT-PRIVE%' and v_txt not like '%t2-prive@%',
                             'T11.8 aucune donnée privée du club');
    foreach v_k in array array['"adherent"', '"adherent_id"', '"user_id"', '"saisi_par"', '"annule_par"', '"carte_id"', '"jeton"', '"code_court"'] loop
      perform pg_temp.t2_verif(v_txt not like '%' || v_k || '%', 'T11.9 aucune clé ' || v_k);
    end loop;

    raise exception 'FIN_TEST' using detail = '16 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into t2_resultats (test, ok, detail)
  values ('T11 aucun champ d''identité renvoyé', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T12. Annulation d'un achat : 24 h, par le gérant ou le vendeur qui l'a
--      saisi ; l'achat reste tracé et sort des chiffres.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_j uuid := pg_temp.t2_fx('adherent'); v_g uuid := pg_temp.t2_fx('gerant'); v_v uuid := pg_temp.t2_fx('vendeur');
  v_club uuid := pg_temp.t2_fx('club');
  v_ca uuid; v_fa uuid; v_oa uuid; v_p1 uuid; v_p2 uuid; v_p3 uuid; s record;
  v_res text; v_det text;
begin
  begin
    v_ca := pg_temp.t2_compte(v_g, 'T2-TEST Entreprise A', 'restauration');
    v_fa := pg_temp.t2_fiche(v_club, v_ca, 'T2-TEST Fiche A');
    v_oa := pg_temp.t2_offre(v_fa);
    perform pg_temp.t2_vendeur(v_ca, v_v);
    v_p1 := pg_temp.t2_achat(v_oa, v_fa, v_ca, v_club, 10, v_j, v_v, now() - interval '2 hours');
    v_p2 := pg_temp.t2_achat(v_oa, v_fa, v_ca, v_club, 20, v_j, v_g, now() - interval '2 hours');
    v_p3 := pg_temp.t2_achat(v_oa, v_fa, v_ca, v_club, 40, v_j, v_v, now() - interval '25 hours');
    perform pg_temp.t2_interrupteur(false, '{}');   -- l'annulation reste possible éteint

    perform pg_temp.t2_qui(v_v);
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.annuler_passage(%L)', v_p2)) = 'P0001|ACCES_REFUSE',
                             'T12.1 vendeur : pas l''achat d''un autre');
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.annuler_passage(%L)', v_p1)) = 'OK', 'T12.2 vendeur : son achat de moins de 24 h');
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.annuler_passage(%L)', v_p1)) = 'OK', 'T12.3 seconde annulation : sans effet');
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.annuler_passage(%L)', v_p3)) = 'P0001|ANNULATION_EXPIREE',
                             'T12.4 vendeur : plus de 24 h refusé');
    perform pg_temp.t2_verif(not exists (select 1 from public.mes_passages_recents() m where m.passage_id = v_p3),
                             'T12.5 vendeur : achats de plus de 24 h hors de sa liste');
    perform pg_temp.t2_qui(v_g);
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.annuler_passage(%L)', v_p2)) = 'OK', 'T12.6 gérant : annule un achat');
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.annuler_passage(%L)', v_p3)) = 'P0001|ANNULATION_EXPIREE',
                             'T12.7 gérant : plus de 24 h refusé');

    perform pg_temp.t2_qui(null);
    perform pg_temp.t2_verif((select count(*) from public.sponsor_passages where id in (v_p1, v_p2) and annule_le is not null) = 2
                             and (select annule_par from public.sponsor_passages where id = v_p1) = v_v, 'T12.8 achats tracés « annulés » (qui, quand)');
    perform pg_temp.t2_qui(v_g);
    select * into s from public.stats_partenariat(v_fa, '30j');
    perform pg_temp.t2_verif(s.ca = 40 and s.passages = 1 and s.passages_annules = 2, 'T12.9 annulés hors des chiffres');

    raise exception 'FIN_TEST' using detail = '9 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into t2_resultats (test, ok, detail)
  values ('T12 annulation dans les 24 h et au-delà', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T13. Montants : bornes, confirmation au-dessus de 500 €, remise calculée
--      par la base.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_g uuid := pg_temp.t2_fx('gerant');
  v_club uuid := pg_temp.t2_fx('club');
  v_ca uuid; v_fa uuid; v_oa uuid; q record; r record; v_m text;
  v_res text; v_det text;
begin
  begin
    v_ca := pg_temp.t2_compte(v_g, 'T2-TEST Entreprise A', 'restauration');
    v_fa := pg_temp.t2_fiche(v_club, v_ca, 'T2-TEST Fiche A');
    v_oa := pg_temp.t2_offre(v_fa);
    perform pg_temp.t2_rejoindre(20);
    perform pg_temp.t2_interrupteur(true, '{}');
    perform pg_temp.t2_activer();
    select * into q from pg_temp.t2_qr(v_club);

    perform pg_temp.t2_qui(v_g);
    foreach v_m in array array['0', '-5', '10.001', '10000.01', 'null'] loop
      perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.valider_passage(%L, %s)', q.code, v_m)) = 'P0001|MONTANT_INVALIDE',
                               'T13.1 montant refusé : ' || v_m);
    end loop;
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.valider_passage(%L, 600)', q.code)) = 'P0001|MONTANT_A_CONFIRMER',
                             'T13.2 600 € : confirmation demandée');
    perform pg_temp.t2_verif(pg_temp.t2_verifier(v_g, q.code) = 'valide', 'T13.3 QR pas consommé tant que l''achat n''est pas fait');
    perform pg_temp.t2_qui(v_g);
    select * into r from public.valider_passage(q.code, 600, true);
    perform pg_temp.t2_verif(r.resultat = 'valide' and r.remise_appliquee = 60 and r.montant_a_payer = 540, 'T13.4 confirmé : 10 % calculés par la base');

    -- Remise en euros : jamais plus que le ticket.
    perform pg_temp.t2_qui(null);
    update public.sponsor_offres_qr set type_remise = 'montant', valeur = 15 where id = v_oa;
    select * into q from pg_temp.t2_qr(v_club);
    perform pg_temp.t2_qui(v_g);
    select * into r from public.valider_passage(q.code, 12.5);
    perform pg_temp.t2_verif(r.remise_appliquee = 12.5 and r.montant_a_payer = 0, 'T13.5 remise de 15 € sur 12,50 € : 12,50 €');
    perform pg_temp.t2_qui(null);
    update public.sponsor_offres_qr set type_remise = 'aucune', valeur = null where id = v_oa;
    select * into q from pg_temp.t2_qr(v_club);
    perform pg_temp.t2_qui(v_g);
    select * into r from public.valider_passage(q.code, 30);
    perform pg_temp.t2_verif(r.resultat = 'valide' and r.remise_appliquee = 0, 'T13.6 offre sans remise : achat compté, remise 0');

    raise exception 'FIN_TEST' using detail = '10 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into t2_resultats (test, ok, detail)
  values ('T13 montants, confirmation, remise', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T14. Parcours d'une offre : le sponsor propose, le club publie ; toute
--      modification repasse en brouillon (E1) ; une seule offre par fiche.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_g uuid := pg_temp.t2_fx('gerant');
  v_club uuid := pg_temp.t2_fx('club'); v_club2 uuid := pg_temp.t2_fx('club_2');
  v_ca uuid; v_fa uuid; o record;
  v_res text; v_det text;
begin
  begin
    v_ca := pg_temp.t2_compte(v_g, 'T2-TEST Entreprise A', 'restauration');
    v_fa := pg_temp.t2_fiche(v_club, v_ca, 'T2-TEST Fiche A');
    update public.comptes_sponsors set cgu_acceptees_le = null where id = v_ca;

    perform pg_temp.t2_qui(v_g);
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format(
      'select * from public.sauver_offre_qr(%L, ''pourcentage'', 10, null, null, null, false, false)', v_fa)) = 'P0001|CGU_A_ACCEPTER',
      'T14.1 sans CGU : pas d''offre');
    perform public.accepter_cgu_sponsor();
    select * into o from public.sauver_offre_qr(v_fa, 'pourcentage', 10, 'T2 conditions', null, null, false, false);
    perform pg_temp.t2_verif(o.statut = 'brouillon', 'T14.2 offre créée en brouillon');

    perform pg_temp.t2_qui(v_club);
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.publier_offre_qr(%L)', o.offre_id)) = 'P0001|OFFRE_NON_SOUMISE',
                             'T14.3 le club ne publie pas un brouillon');
    perform pg_temp.t2_qui(v_g);
    perform public.soumettre_offre_qr(o.offre_id);
    perform pg_temp.t2_qui(v_club2);
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.publier_offre_qr(%L)', o.offre_id)) = 'P0001|ACCES_REFUSE',
                             'T14.4 un autre club ne publie pas');
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.offres_qr_club(%L)', v_club)) = 'P0001|ACCES_REFUSE',
                             'T14.5 un autre club ne lit pas les offres');
    perform pg_temp.t2_qui(v_g);
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format('select * from public.publier_offre_qr(%L)', o.offre_id)) = 'P0001|ACCES_REFUSE',
                             'T14.6 le sponsor ne publie pas lui-même');
    perform pg_temp.t2_qui(v_club);
    perform pg_temp.t2_verif((select count(*) from public.offres_qr_club(v_club) x where x.offre_id = o.offre_id and x.statut = 'soumise') = 1,
                             'T14.7 le club voit l''offre à relire');
    perform pg_temp.t2_verif((select statut from public.publier_offre_qr(o.offre_id)) = 'publiee', 'T14.8 le club publie (outil Finances ouvert)');

    perform pg_temp.t2_qui(v_g);
    perform pg_temp.t2_verif((select statut from public.sauver_offre_qr(v_fa, 'pourcentage', 10, 'T2 conditions', null, null, false, false)) = 'publiee',
                             'T14.9 renvoyée à l''identique : reste publiée');
    perform pg_temp.t2_verif((select statut from public.sauver_offre_qr(v_fa, 'pourcentage', 50, 'T2 conditions', null, null, false, false)) = 'brouillon',
                             'T14.10 remise modifiée : repasse en brouillon');
    perform pg_temp.t2_verif((select not en_vigueur from public.offre_qr_de_fiche(v_fa)), 'T14.11 plus en vigueur tant que le club n''a pas relu');

    perform pg_temp.t2_qui(null);
    perform pg_temp.t2_verif(pg_temp.t2_erreur(format(
      'insert into public.sponsor_offres_qr (sponsor_id, type_remise, valeur, date_debut) values (%L, ''pourcentage'', 5, current_date)', v_fa))
      like '23505|%', 'T14.12 une seule offre active par fiche (E1)');

    raise exception 'FIN_TEST' using detail = '12 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into t2_resultats (test, ok, detail)
  values ('T14 parcours d''une offre (sponsor, club, E1)', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T15. Purge de fin de saison (E12) : simulation par défaut, puis lien
--      achat-adhérent effacé, montants gardés.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_j uuid := pg_temp.t2_fx('adherent'); v_g uuid := pg_temp.t2_fx('gerant');
  v_club uuid := pg_temp.t2_fx('club');
  v_ca uuid; v_fa uuid; v_oa uuid; v_vieux uuid; v_recent uuid; v_n0 int; v_n1 int; v_n2 int;
  v_res text; v_det text;
begin
  begin
    v_ca := pg_temp.t2_compte(v_g, 'T2-TEST Entreprise A', 'restauration');
    v_fa := pg_temp.t2_fiche(v_club, v_ca, 'T2-TEST Fiche A');
    v_oa := pg_temp.t2_offre(v_fa);
    select achats_concernes into v_n0 from public.purger_liens_passages();
    v_vieux  := pg_temp.t2_achat(v_oa, v_fa, v_ca, v_club, 30, v_j, v_g, now() - interval '3 years');
    v_recent := pg_temp.t2_achat(v_oa, v_fa, v_ca, v_club, 30, v_j, v_g, now() - interval '1 day');

    select achats_concernes into v_n1 from public.purger_liens_passages();
    perform pg_temp.t2_verif(v_n1 = v_n0 + 1, 'T15.1 simulation : l''achat ancien est compté');
    perform pg_temp.t2_verif((select adherent_id from public.sponsor_passages where id = v_vieux) = v_j, 'T15.2 simulation : rien n''est effacé');
    perform public.purger_liens_passages(false);
    perform pg_temp.t2_verif((select adherent_id is null and montant = 30 from public.sponsor_passages where id = v_vieux),
                             'T15.3 purge : lien effacé, montant gardé');
    perform pg_temp.t2_verif((select adherent_id from public.sponsor_passages where id = v_recent) = v_j, 'T15.4 achat récent intact');
    select achats_concernes into v_n2 from public.purger_liens_passages();
    perform pg_temp.t2_verif(v_n2 = 0, 'T15.5 relancée : plus rien à purger');

    raise exception 'FIN_TEST' using detail = '5 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into t2_resultats (test, ok, detail)
  values ('T15 purge de fin de saison', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- R00. Rien ne reste : la base est exactement comme au départ.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_diff text;
begin
  select string_agg(a.quoi, ', ') into v_diff
  from pg_temp.t2_avant a
  join (
    select 'reglages'::text as quoi, (select md5(string_agg(to_jsonb(r)::text, '')) from public.sponsor_reglages r) as v
    union all select 'offres',        (select count(*)::text from public.sponsor_offres_qr)
    union all select 'consentements', (select count(*)::text from public.avantages_consentements)
    union all select 'cartes',        (select count(*)::text from public.cartes_avantage)
    union all select 'qr',            (select count(*)::text from public.jetons_carte)
    union all select 'achats',        (select md5(coalesce(string_agg(id::text || coalesce(adherent_id::text, '-') || coalesce(annule_le::text, '-'), '' order by id), '')) from public.sponsor_passages)
    union all select 'invitations',   (select count(*)::text from public.sponsor_invitations_vendeurs)
    union all select 'membres',       (select count(*)::text from public.sponsor_membres_compte)
    union all select 'comptes',       (select count(*)::text from public.comptes_sponsors)
    union all select 'fiches',        (select count(*)::text from public.sponsors)
    union all select 'affiliations',  (select md5(coalesce(string_agg(id::text || coalesce(statut, '-'), '' order by id), '')) from public.affiliations where joueur_id = pg_temp.t2_fx('adherent'))
    union all select 'effectifs',     (select count(*)::text from public.equipe_joueurs where joueur_id = pg_temp.t2_fx('adherent'))
    union all select 'plans',         (select string_agg(id::text || plan, ',' order by id) from public.profiles where id in (select id from pg_temp.t2_fixtures))
  ) m on m.quoi = a.quoi
  where a.v is distinct from m.v;
  insert into t2_resultats (test, ok, detail)
  values ('R00 rien ne reste en base', v_diff is null,
          coalesce('ECHEC : ' || v_diff || ' a changé', 'interrupteur, offres, cartes, QR, achats, comptes, fiches, liens, plans : identiques'));
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- Résultat
-- ═════════════════════════════════════════════════════════════════════════
select test, ok, detail from (
  select n, test, ok, detail from t2_resultats
  union all
  select 1000, 'TOTAL', bool_and(ok),
         count(*) filter (where ok) || ' tests sur ' || count(*) || ' réussis'
  from t2_resultats
) x
order by n;
