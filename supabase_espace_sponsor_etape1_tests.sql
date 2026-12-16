-- Espace sponsor, étape 1 — TESTS SQL (bloc 4). Aucun effet durable.
--
-- À lancer APRÈS les blocs 1, 2 et 3. Si l'un manque, le fichier s'arrête
-- au contrôle F0 sans rien faire.
--
-- Comment ça marche :
--  * Chaque test (T01 à T10) tourne dans un bloc qui se termine TOUJOURS par
--    une erreur volontaire « FIN_TEST » : tout ce que le test a créé ou
--    modifié (comptes sponsors, fiches, invitations, plans des figurants)
--    est annulé. Rien n'est conservé dans la base.
--  * Seuls restent, le temps de la session, deux tables et quelques
--    fonctions TEMPORAIRES (pg_temp), effacées automatiquement à la
--    déconnexion. Elles ne sont visibles par personne d'autre.
--  * Aucun utilisateur n'est créé. Des comptes de test existants servent de
--    « figurants » : le temps d'un test, leur plan devient « sponsor » (ou
--    « club », ou ils deviennent staff), puis tout est annulé.
--  * Aucun e-mail n'est envoyé : les adresses utilisées sont en
--    « exemple.invalid » et l'invitation ne fait qu'enregistrer une ligne.
--
-- Résultat : la dernière requête affiche une ligne par test (ok = true) et
-- une ligne TOTAL « 10 tests sur 10 réussis ». En cas d'échec, la colonne
-- detail donne le contrôle exact qui a échoué (ECHEC Txx.y ...).
--
-- Figurants (relevés le 2026-12-11) :
--   club        = compte club de test (plan club, outil Finances ouvert)
--   figurant_1  = compte joueur de test : sponsor A (T01 à T09), « autre
--                 club » n'est jamais lui
--   figurant_2  = compte éducateur de test (rattaché au club de test) :
--                 sponsor B (T01 à T08), staff sans droit puis « autre club »
--                 (T09)

-- ═════════════════════════════════════════════════════════════════════════
-- 0. Préparation de la session (objets temporaires uniquement)
-- ═════════════════════════════════════════════════════════════════════════
drop table if exists pg_temp.es_resultats;
drop table if exists pg_temp.es_fixtures;
create temp table es_resultats (n serial, test text not null, ok boolean not null, detail text);
create temp table es_fixtures (nom text primary key, id uuid not null);
insert into es_fixtures (nom, id) values
  ('club',       '0e341547-f2de-4ac2-9229-4a2b2711652b'),
  ('figurant_1', '7caeb888-e2d7-4c5c-baf5-62f69217cc32'),
  ('figurant_2', '75df7fba-40e1-4c93-8902-91d7239c404c');

-- Identifiant d'un figurant.
create or replace function pg_temp.es_fx(p_nom text) returns uuid
language sql stable as $f$ select id from pg_temp.es_fixtures where nom = p_nom $f$;

-- Change l'identité courante : p_uid = null → rôle d'origine (postgres),
-- sinon → utilisateur connecté p_uid (rôle authenticated).
create or replace function pg_temp.es_qui(p_uid uuid) returns void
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
create or replace function pg_temp.es_anon() returns void
language plpgsql as $f$
begin
  perform pg_temp.es_qui(null);
  perform set_config('role', 'anon', true);
end $f$;

-- Lance une instruction et renvoie 'OK' ou 'SQLSTATE|message' (l'instruction
-- est annulée si elle échoue).
create or replace function pg_temp.es_erreur(p_sql text) returns text
language plpgsql as $f$
begin
  execute p_sql;
  return 'OK';
exception when others then
  return sqlstate || '|' || sqlerrm;
end $f$;

-- Contrôle : arrête le test avec le libellé si la condition est fausse.
create or replace function pg_temp.es_verif(p_ok boolean, p_libelle text) returns void
language plpgsql as $f$
begin
  if p_ok is not true then
    raise exception 'ECHEC %', p_libelle;
  end if;
end $f$;

-- Deux fiches sponsors de test sur le club de test (FA et FB), remplies de
-- données « privées » reconnaissables pour vérifier qu'elles ne fuient pas.
create or replace function pg_temp.es_fiches() returns table (fa uuid, fb uuid)
language plpgsql as $f$
declare
  v_club uuid := pg_temp.es_fx('club');
  v_fa uuid;
  v_fb uuid;
begin
  perform pg_temp.es_qui(null);
  insert into public.sponsors
    (club_id, saison, entreprise, contact_nom, contact_email, contact_telephone, notes,
     montant_contrat, date_signature, date_fin, paiements, contreparties_suivi, documents, lien_url)
  values
    (v_club, '2026-2027', 'ES-TEST Fiche A', 'ES-TEST Contact Prive A', 'prive.a@exemple.invalid', '0600000001',
     'ES-TEST NOTE PRIVEE A', 1000, '2026-09-01', '2027-06-30',
     '[{"date":"2026-10-01","mode":"virement","montant":300}]',
     '[{"id":"es1","label":"Logo maillot","echeance":"2027-01-15","statut":"a_faire","preuve_url":null}]',
     '[{"label":"Contrat","url":"https://exemple.invalid/contrat-a.pdf"}]', 'https://exemple.invalid/prive-a')
  returning id into v_fa;
  insert into public.sponsors
    (club_id, saison, entreprise, contact_nom, contact_email, notes, montant_contrat, date_fin)
  values
    (v_club, '2026-2027', 'ES-TEST Fiche B', 'ES-TEST Contact Prive B', 'prive.b@exemple.invalid',
     'ES-TEST NOTE PRIVEE B', 500, '2027-06-30')
  returning id into v_fb;
  return query select v_fa, v_fb;
end $f$;

-- Passe un figurant en plan sponsor et crée son compte entreprise.
create or replace function pg_temp.es_compte(p_uid uuid, p_raison text, p_siret text, p_secteur text) returns uuid
language plpgsql as $f$
declare v_c uuid;
begin
  perform pg_temp.es_qui(null);
  update public.profiles set plan = 'sponsor' where id = p_uid;
  perform pg_temp.es_qui(p_uid);
  select c.compte_id into v_c from public.creer_compte_sponsor(p_raison, p_siret, p_secteur, null, null, null, null) c;
  perform pg_temp.es_qui(null);
  return v_c;
end $f$;

-- Préparation standard : fiches FA et FB, sponsor A (figurant 1,
-- restauration ou secteur donné) et sponsor B (figurant 2, autre).
create or replace function pg_temp.es_preparer(p_secteur_a text default 'restauration')
returns table (fa uuid, fb uuid, ca uuid, cb uuid)
language plpgsql as $f$
declare
  v_f record;
  v_ca uuid;
  v_cb uuid;
begin
  select * into v_f from pg_temp.es_fiches();
  v_ca := pg_temp.es_compte(pg_temp.es_fx('figurant_1'), 'ES-TEST Entreprise A', '12345678901234', p_secteur_a);
  v_cb := pg_temp.es_compte(pg_temp.es_fx('figurant_2'), 'ES-TEST Entreprise B', '12345678901235', 'autre');
  return query select v_f.fa, v_f.fb, v_ca, v_cb;
end $f$;

-- Le club invite, puis le figurant accepte. Renvoie le jeton utilisé.
create or replace function pg_temp.es_rattacher(p_fiche uuid, p_uid uuid) returns uuid
language plpgsql as $f$
declare v_j uuid;
begin
  perform pg_temp.es_qui(pg_temp.es_fx('club'));
  select i.jeton into v_j from public.creer_invitation_sponsor(p_fiche, 'invite@exemple.invalid') i;
  perform pg_temp.es_qui(p_uid);
  perform public.accepter_invitation_sponsor(v_j);
  perform pg_temp.es_qui(null);
  return v_j;
end $f$;

-- Les tests passent par les rôles anon et authenticated : ils doivent pouvoir
-- utiliser ces fonctions temporaires (sans effet hors de cette session).
grant execute on function pg_temp.es_fx(text), pg_temp.es_qui(uuid), pg_temp.es_anon(),
  pg_temp.es_erreur(text), pg_temp.es_verif(boolean, text), pg_temp.es_fiches(),
  pg_temp.es_compte(uuid, text, text, text), pg_temp.es_preparer(text), pg_temp.es_rattacher(uuid, uuid)
  to anon, authenticated;

-- ═════════════════════════════════════════════════════════════════════════
-- F0. Prérequis (lecture seule). Arrête tout si quelque chose ne va pas.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_f text;
begin
  foreach v_f in array array[
    'public.creer_compte_sponsor(text, text, text, text, text, text, text)',
    'public.mon_compte_sponsor()', 'public.creer_invitation_sponsor(uuid, text)',
    'public.etats_acces_sponsors(uuid)', 'public.retirer_acces_sponsor(uuid)',
    'public.apercu_invitation_sponsor(uuid)', 'public.accepter_invitation_sponsor(uuid)',
    'public.mes_clubs_sponsor()', 'public.fiche_club_sponsor(uuid)',
    'public.confirmer_contrat_sponsor(uuid, integer)'] loop
    if to_regprocedure(v_f) is null then
      raise exception 'ARRÊT F0 : la fonction % n''existe pas (blocs 2 et 3 à lancer d''abord). Aucun test lancé.', v_f;
    end if;
  end loop;
  if not exists (select 1 from public.profiles where id = pg_temp.es_fx('club') and plan = 'club') then
    raise exception 'ARRÊT F0 : le figurant « club » n''est plus un compte club.';
  end if;
  if exists (select 1 from public.profiles
             where id in (pg_temp.es_fx('figurant_1'), pg_temp.es_fx('figurant_2'))
               and plan in ('club', 'sponsor')) then
    raise exception 'ARRÊT F0 : un figurant est déjà un compte club ou sponsor : choisir un autre compte de test.';
  end if;
  if (select count(*) from public.profiles
      where id in (pg_temp.es_fx('figurant_1'), pg_temp.es_fx('figurant_2'))) <> 2 then
    raise exception 'ARRÊT F0 : un figurant n''existe plus.';
  end if;
  if exists (select 1 from public.sponsor_membres_compte
             where user_id in (pg_temp.es_fx('figurant_1'), pg_temp.es_fx('figurant_2'))) then
    raise exception 'ARRÊT F0 : un figurant a déjà un compte sponsor.';
  end if;
  if exists (select 1 from public.staff_club
             where club_id = pg_temp.es_fx('club') and user_id = pg_temp.es_fx('figurant_2')) then
    raise exception 'ARRÊT F0 : figurant_2 est déjà staff du club de test (T09 ne serait pas probant).';
  end if;
  if exists (select 1 from public.sponsors where entreprise like 'ES-TEST %')
     or exists (select 1 from public.comptes_sponsors where raison_sociale like 'ES-TEST %') then
    raise exception 'ARRÊT F0 : des données ES-TEST existent déjà dans la base (anormal, à signaler).';
  end if;
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T01. Isolation : un sponsor ne voit que ses propres contrats.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  r record;
  v_f1 uuid := pg_temp.es_fx('figurant_1');
  v_f2 uuid := pg_temp.es_fx('figurant_2');
  v_res text; v_det text;
begin
  begin
    select * into r from pg_temp.es_preparer();
    perform pg_temp.es_rattacher(r.fa, v_f1);
    perform pg_temp.es_rattacher(r.fb, v_f2);

    perform pg_temp.es_qui(v_f1);
    perform pg_temp.es_verif((select count(*) from public.mes_clubs_sponsor()) = 1, 'T01.1 A : une seule carte dans Mes clubs');
    perform pg_temp.es_verif((select bool_and(m.sponsor_id = r.fa) from public.mes_clubs_sponsor() m), 'T01.2 A : la carte est bien sa fiche');
    perform pg_temp.es_verif((select count(*) from public.fiche_club_sponsor(r.fa)) = 1, 'T01.3 A lit sa fiche');
    perform pg_temp.es_verif((select count(*) from public.fiche_club_sponsor(r.fb)) = 0, 'T01.4 A ne lit pas la fiche de B');
    perform pg_temp.es_verif(pg_temp.es_erreur(format('select * from public.confirmer_contrat_sponsor(%L, 1)', r.fb)) = 'P0001|ACCES_REFUSE',
                             'T01.5 A ne peut pas confirmer le contrat de B');

    perform pg_temp.es_qui(v_f2);
    perform pg_temp.es_verif((select count(*) from public.mes_clubs_sponsor()) = 1
                             and (select bool_and(m.sponsor_id = r.fb) from public.mes_clubs_sponsor() m), 'T01.6 B ne voit que sa fiche');
    perform pg_temp.es_verif((select count(*) from public.fiche_club_sponsor(r.fa)) = 0, 'T01.7 B ne lit pas la fiche de A');
    perform pg_temp.es_verif((select count(*) from public.mon_compte_sponsor() c where c.compte_id = r.cb) = 1
                             and (select count(*) from public.mon_compte_sponsor()) = 1, 'T01.8 B ne voit que son propre compte');

    raise exception 'FIN_TEST' using detail = '8 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into es_resultats (test, ok, detail)
  values ('T01 isolation entre sponsors A et B', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T02. Données privées : ni notes, ni contacts du club, ni lien privé, ni
--      acces_token, ni jeton ; aucune lecture directe des tables.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  r record;
  v_f1 uuid := pg_temp.es_fx('figurant_1');
  v_club uuid := pg_temp.es_fx('club');
  v_token text; v_j_a uuid; v_j_b uuid; v_txt text; v_n int;
  v_res text; v_det text;
begin
  begin
    select * into r from pg_temp.es_preparer();
    v_j_a := pg_temp.es_rattacher(r.fa, v_f1);
    perform pg_temp.es_qui(v_club);
    select i.jeton into v_j_b from public.creer_invitation_sponsor(r.fb, 'b@exemple.invalid') i;
    perform pg_temp.es_qui(null);
    select acces_token::text into v_token from public.sponsors where id = r.fa;

    perform pg_temp.es_qui(v_f1);
    select coalesce((select string_agg(to_jsonb(f)::text, ' ') from public.fiche_club_sponsor(r.fa) f), '')
        || coalesce((select string_agg(to_jsonb(m)::text, ' ') from public.mes_clubs_sponsor() m), '')
        || coalesce((select string_agg(to_jsonb(p)::text, ' ') from public.apercu_invitation_sponsor(v_j_b) p), '')
      into v_txt;
    perform pg_temp.es_verif(v_txt like '%ES-TEST Fiche A%', 'T02.1 la fiche de A est bien lue (contrôle non vide)');
    perform pg_temp.es_verif(v_txt not like '%NOTE PRIVEE%', 'T02.2 aucune note du club');
    perform pg_temp.es_verif(v_txt not like '%Contact Prive%' and v_txt not like '%prive.a@%' and v_txt not like '%prive.b@%'
                             and v_txt not like '%0600000001%', 'T02.3 aucun contact saisi par le club');
    perform pg_temp.es_verif(v_txt not like '%exemple.invalid/prive%', 'T02.4 aucun lien privé (lien_url)');
    perform pg_temp.es_verif(v_txt not like '%' || v_token || '%', 'T02.5 aucun acces_token');
    perform pg_temp.es_verif(v_txt not like '%' || v_j_a::text || '%' and v_txt not like '%' || v_j_b::text || '%'
                             and v_txt not like '%exemple.invalid"%' , 'T02.6 aucun jeton ni e-mail invité');
    -- (le logo du club est exclu : l'adresse de l'image peut contenir son identifiant)
    perform pg_temp.es_verif(coalesce((select string_agg((to_jsonb(f) - 'club_avatar_url')::text, ' ') from public.fiche_club_sponsor(r.fa) f), '')
                             || coalesce((select string_agg((to_jsonb(m) - 'club_avatar_url')::text, ' ') from public.mes_clubs_sponsor() m), '')
                             not like '%' || v_club::text || '%', 'T02.7 aucun identifiant du club');

    perform pg_temp.es_verif((select count(*) from public.sponsors where id in (r.fa, r.fb)) = 0, 'T02.8 SELECT direct sur sponsors : 0 ligne');
    update public.sponsors set notes = 'pirate' where id = r.fa;
    get diagnostics v_n = row_count;
    perform pg_temp.es_verif(v_n = 0, 'T02.9 UPDATE direct sur sponsors : 0 ligne');
    perform pg_temp.es_verif(pg_temp.es_erreur('select 1 from public.comptes_sponsors') like '42501|%', 'T02.10 comptes_sponsors refusé');
    perform pg_temp.es_verif(pg_temp.es_erreur('select 1 from public.sponsor_membres_compte') like '42501|%', 'T02.11 sponsor_membres_compte refusé');
    perform pg_temp.es_verif(pg_temp.es_erreur('select 1 from public.sponsor_invitations') like '42501|%', 'T02.12 sponsor_invitations refusé');
    perform pg_temp.es_verif(pg_temp.es_erreur(format('select * from public.etats_acces_sponsors(%L)', v_club)) = 'P0001|ACCES_REFUSE',
                             'T02.13 le sponsor ne lit pas les états d''accès du club');

    raise exception 'FIN_TEST' using detail = '13 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into es_resultats (test, ok, detail)
  values ('T02 aucune donnée privée visible par le sponsor', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T03. Invitations : expirée, annulée, déjà utilisée, inconnue.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  r record;
  v_f1 uuid := pg_temp.es_fx('figurant_1');
  v_f2 uuid := pg_temp.es_fx('figurant_2');
  v_club uuid := pg_temp.es_fx('club');
  v_j1 uuid; v_j2 uuid; e record;
  v_res text; v_det text;
begin
  begin
    select * into r from pg_temp.es_preparer();
    perform pg_temp.es_qui(v_club);
    select i.jeton into v_j1 from public.creer_invitation_sponsor(r.fa, 'a@exemple.invalid') i;
    perform pg_temp.es_qui(null);
    update public.sponsor_invitations set expire_le = now() - interval '1 day' where jeton = v_j1;

    perform pg_temp.es_qui(v_f1);
    perform pg_temp.es_verif((select p.etat from public.apercu_invitation_sponsor(v_j1) p) = 'expiree', 'T03.1 aperçu : lien expiré');
    perform pg_temp.es_verif(pg_temp.es_erreur(format('select * from public.accepter_invitation_sponsor(%L)', v_j1)) = 'P0001|INVITATION_EXPIREE',
                             'T03.2 lien expiré refusé');
    perform pg_temp.es_qui(v_club);
    select * into e from public.etats_acces_sponsors(v_club) x where x.sponsor_id = r.fa;
    perform pg_temp.es_verif(e.etat = 'invitation_expiree' and e.jeton is null, 'T03.3 club : état « lien expiré », lien non redonné');

    select i.jeton into v_j2 from public.creer_invitation_sponsor(r.fa, 'a@exemple.invalid') i;
    perform pg_temp.es_qui(v_f1);
    perform pg_temp.es_verif(pg_temp.es_erreur(format('select * from public.accepter_invitation_sponsor(%L)', v_j1)) = 'P0001|INVITATION_ANNULEE',
                             'T03.4 ancien lien annulé par le nouveau');
    perform pg_temp.es_verif((select p.etat from public.apercu_invitation_sponsor(v_j2) p) = 'valide', 'T03.5 aperçu : nouveau lien valide');
    perform pg_temp.es_verif((select a.sponsor_id from public.accepter_invitation_sponsor(v_j2) a) = r.fa, 'T03.6 nouveau lien accepté');
    perform pg_temp.es_verif(pg_temp.es_erreur(format('select * from public.accepter_invitation_sponsor(%L)', v_j2)) = 'P0001|INVITATION_UTILISEE',
                             'T03.7 2e acceptation refusée');
    perform pg_temp.es_qui(v_f2);
    perform pg_temp.es_verif(pg_temp.es_erreur(format('select * from public.accepter_invitation_sponsor(%L)', v_j2)) = 'P0001|INVITATION_UTILISEE',
                             'T03.8 un autre sponsor ne peut pas réutiliser le lien');
    perform pg_temp.es_verif(pg_temp.es_erreur(format('select * from public.accepter_invitation_sponsor(%L)', gen_random_uuid())) = 'P0001|INVITATION_INCONNUE',
                             'T03.9 lien inventé refusé');
    perform pg_temp.es_verif((select count(*) from public.fiche_club_sponsor(r.fa)) = 0, 'T03.10 B ne lit toujours pas la fiche de A');

    perform pg_temp.es_qui(v_club);
    perform pg_temp.es_verif(pg_temp.es_erreur(format('select * from public.creer_invitation_sponsor(%L, %L)', r.fa, 'x@exemple.invalid')) = 'P0001|DEJA_RATTACHEE',
                             'T03.11 fiche déjà rattachée : pas de nouveau lien');
    select * into e from public.etats_acces_sponsors(v_club) x where x.sponsor_id = r.fa;
    perform pg_temp.es_verif(e.etat = 'rattache' and e.compte_raison_sociale = 'ES-TEST Entreprise A' and e.jeton is null and e.email_invite is null,
                             'T03.12 club : état « rattaché à ES-TEST Entreprise A »');

    raise exception 'FIN_TEST' using detail = '12 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into es_resultats (test, ok, detail)
  values ('T03 invitations expirée, annulée, utilisée, inconnue', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T04. Compte en attente de validation (alcool), puis validé (D9), puis
--      remis en attente, puis refusé.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  r record;
  v_f1 uuid := pg_temp.es_fx('figurant_1');
  v_club uuid := pg_temp.es_fx('club');
  v_j uuid; v_v int;
  v_res text; v_det text;
begin
  begin
    select * into r from pg_temp.es_preparer('alcool');
    perform pg_temp.es_qui(v_club);
    select i.jeton into v_j from public.creer_invitation_sponsor(r.fa, 'a@exemple.invalid') i;

    perform pg_temp.es_qui(v_f1);
    perform pg_temp.es_verif((select c.statut from public.mon_compte_sponsor() c) = 'en_attente_validation', 'T04.1 alcool : compte en attente');
    perform pg_temp.es_verif((select count(*) from public.mes_clubs_sponsor()) = 0, 'T04.2 en attente : Mes clubs vide');
    perform pg_temp.es_verif(pg_temp.es_erreur(format('select * from public.accepter_invitation_sponsor(%L)', v_j)) = 'P0001|COMPTE_EN_ATTENTE',
                             'T04.3 en attente : acceptation refusée');

    -- Même instruction que le fichier de validation D9.
    perform pg_temp.es_qui(null);
    update public.comptes_sponsors set statut = 'actif', statut_modifie_le = now()
     where id = r.ca and statut = 'en_attente_validation';

    perform pg_temp.es_qui(v_f1);
    perform pg_temp.es_verif((select a.sponsor_id from public.accepter_invitation_sponsor(v_j) a) = r.fa, 'T04.4 validé : acceptation OK');
    perform pg_temp.es_verif((select count(*) from public.mes_clubs_sponsor()) = 1, 'T04.5 validé : la carte apparaît');
    select f.contrat_version into v_v from public.fiche_club_sponsor(r.fa) f;
    perform pg_temp.es_verif(v_v is not null, 'T04.6 validé : la fiche se lit');

    perform pg_temp.es_qui(null);
    update public.comptes_sponsors set statut = 'en_attente_validation' where id = r.ca;
    perform pg_temp.es_qui(v_f1);
    perform pg_temp.es_verif((select count(*) from public.mes_clubs_sponsor()) = 0
                             and (select count(*) from public.fiche_club_sponsor(r.fa)) = 0, 'T04.7 remis en attente : plus rien de visible');
    perform pg_temp.es_verif(pg_temp.es_erreur(format('select * from public.confirmer_contrat_sponsor(%L, %s)', r.fa, v_v)) = 'P0001|COMPTE_EN_ATTENTE',
                             'T04.8 remis en attente : confirmation refusée');

    perform pg_temp.es_qui(null);
    update public.comptes_sponsors set statut = 'refuse' where id = r.ca;
    perform pg_temp.es_qui(v_f1);
    perform pg_temp.es_verif((select count(*) from public.mes_clubs_sponsor()) = 0, 'T04.9 refusé : Mes clubs vide');
    perform pg_temp.es_verif(pg_temp.es_erreur(format('select * from public.confirmer_contrat_sponsor(%L, %s)', r.fa, v_v)) = 'P0001|COMPTE_REFUSE',
                             'T04.10 refusé : confirmation refusée');

    raise exception 'FIN_TEST' using detail = '10 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into es_resultats (test, ok, detail)
  values ('T04 compte en attente, validé, refusé', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T05. Secteurs et SIRET à la création du compte.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  v_f1 uuid := pg_temp.es_fx('figurant_1');
  v_f2 uuid := pg_temp.es_fx('figurant_2');
  v_club uuid := pg_temp.es_fx('club');
  c record;
  v_res text; v_det text;
begin
  begin
    perform pg_temp.es_qui(null);
    update public.profiles set plan = 'sponsor' where id in (v_f1, v_f2);

    perform pg_temp.es_qui(v_f1);
    perform pg_temp.es_verif(pg_temp.es_erreur($s$select * from public.creer_compte_sponsor('ES-TEST Tabac', '12345678901234', 'tabac', null, null, null, null)$s$)
                             = 'P0001|SECTEUR_REFUSE', 'T05.1 tabac refusé');
    perform pg_temp.es_verif(pg_temp.es_erreur($s$select * from public.creer_compte_sponsor('ES-TEST Casino', '12345678901234', 'casino_inconnu', null, null, null, null)$s$)
                             = 'P0001|SECTEUR_INCONNU', 'T05.2 secteur inconnu refusé');
    perform pg_temp.es_verif(pg_temp.es_erreur($s$select * from public.creer_compte_sponsor('ES-TEST Siret', '123', 'restauration', null, null, null, null)$s$)
                             = 'P0001|SIRET_INVALIDE', 'T05.3 SIRET invalide refusé');
    perform pg_temp.es_verif(pg_temp.es_erreur($s$select * from public.creer_compte_sponsor('X', '12345678901234', 'restauration', null, null, null, null)$s$)
                             = 'P0001|RAISON_SOCIALE_INVALIDE', 'T05.4 raison sociale trop courte refusée');
    perform pg_temp.es_verif((select count(*) from public.mon_compte_sponsor()) = 0, 'T05.5 aucun compte créé après ces refus');

    select * into c from public.creer_compte_sponsor('ES-TEST Brasserie', '1234 5678 9012 34', 'alcool', null, null, null, null);
    perform pg_temp.es_verif(c.statut = 'en_attente_validation' and c.deja_existant = false, 'T05.6 alcool : compte en attente');
    select * into c from public.creer_compte_sponsor('ES-TEST Autre nom', '12345678901234', 'restauration', null, null, null, null);
    perform pg_temp.es_verif(c.statut = 'en_attente_validation' and c.deja_existant = true, 'T05.7 2e appel : même compte, rien de changé');
    perform pg_temp.es_verif((select m.siret from public.mon_compte_sponsor() m) = '12345678901234', 'T05.8 SIRET enregistré sans espaces');

    perform pg_temp.es_qui(v_f2);
    select * into c from public.creer_compte_sponsor('ES-TEST Paris', '12345678901235', 'jeux_argent', null, null, null, null);
    perform pg_temp.es_verif(c.statut = 'en_attente_validation', 'T05.9 jeux d''argent : compte en attente');

    perform pg_temp.es_qui(v_club);
    perform pg_temp.es_verif(pg_temp.es_erreur($s$select * from public.creer_compte_sponsor('ES-TEST Club', '12345678901236', 'restauration', null, null, null, null)$s$)
                             = 'P0001|PAS_UN_COMPTE_SPONSOR', 'T05.10 un club ne peut pas créer de compte sponsor');

    perform pg_temp.es_qui(null);
    perform pg_temp.es_verif((select count(*) from public.comptes_sponsors where raison_sociale like 'ES-TEST %') = 2
                             and not exists (select 1 from public.comptes_sponsors where secteur = 'tabac'),
                             'T05.11 en base : 2 comptes, aucun tabac');

    raise exception 'FIN_TEST' using detail = '11 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into es_resultats (test, ok, detail)
  values ('T05 secteurs (tabac, alcool, jeux, inconnu) et SIRET', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T06. Version du contrat (règle D3) : ce qui remet « à confirmer » et ce
--      qui ne le fait pas. Modifications faites par le club, comme à l'écran.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  r record;
  v_f1 uuid := pg_temp.es_fx('figurant_1');
  v_club uuid := pg_temp.es_fx('club');
  v_niv uuid; v_v int; v_v0 int; v_conf timestamptz; v_n int;
  v_res text; v_det text;
begin
  begin
    select * into r from pg_temp.es_preparer();
    perform pg_temp.es_rattacher(r.fa, v_f1);
    perform pg_temp.es_qui(null);
    insert into public.niveaux_partenariat (club_id, nom, couleur, contreparties)
    values (v_club, 'ES-TEST Or', '#d4af37', '{"Logo maillot"}') returning id into v_niv;
    select contrat_version into v_v0 from public.sponsors where id = r.fa;

    perform pg_temp.es_qui(v_f1);
    perform public.confirmer_contrat_sponsor(r.fa, v_v0);

    -- Ne remettent PAS à confirmer.
    perform pg_temp.es_qui(v_club);
    update public.sponsors set paiements = paiements || '[{"date":"2026-11-01","mode":"cheque","montant":200}]'::jsonb where id = r.fa;
    get diagnostics v_n = row_count;
    perform pg_temp.es_verif(v_n = 1, 'T06.1 le club ajoute un versement (1 ligne modifiée)');
    update public.sponsors
       set contreparties_suivi = '[{"id":"es1","label":"Logo maillot","echeance":"2027-01-15","statut":"fait","preuve_url":"https://exemple.invalid/preuve.jpg"}]'::jsonb
     where id = r.fa;
    update public.sponsors set notes = 'ES-TEST autre note', documents = '[]'::jsonb where id = r.fa;
    select contrat_version, contrat_confirme_le into v_v, v_conf from public.sponsors where id = r.fa;
    perform pg_temp.es_verif(v_v = v_v0 and v_conf is not null, 'T06.2 versement, contrepartie faite, notes, documents : confirmation gardée');

    -- Remettent à confirmer (le sponsor reconfirme entre chaque essai).
    update public.sponsors set montant_contrat = 1200 where id = r.fa;
    select contrat_version, contrat_confirme_le into v_v, v_conf from public.sponsors where id = r.fa;
    perform pg_temp.es_verif(v_v = v_v0 + 1 and v_conf is null, 'T06.3 montant : version +1, à confirmer');
    perform pg_temp.es_verif((select e.termes_confirmes from public.etats_acces_sponsors(v_club) e where e.sponsor_id = r.fa) = false,
                             'T06.4 club : termes à confirmer');

    perform pg_temp.es_qui(v_f1); perform public.confirmer_contrat_sponsor(r.fa, v_v);
    perform pg_temp.es_qui(v_club);
    update public.sponsors set date_fin = '2027-07-31' where id = r.fa;
    select contrat_version, contrat_confirme_le into v_v, v_conf from public.sponsors where id = r.fa;
    perform pg_temp.es_verif(v_v = v_v0 + 2 and v_conf is null, 'T06.5 date de fin : version +1');

    perform pg_temp.es_qui(v_f1); perform public.confirmer_contrat_sponsor(r.fa, v_v);
    perform pg_temp.es_qui(v_club);
    update public.sponsors set date_signature = '2026-09-15' where id = r.fa;
    select contrat_version, contrat_confirme_le into v_v, v_conf from public.sponsors where id = r.fa;
    perform pg_temp.es_verif(v_v = v_v0 + 3 and v_conf is null, 'T06.6 date de signature : version +1');

    perform pg_temp.es_qui(v_f1); perform public.confirmer_contrat_sponsor(r.fa, v_v);
    perform pg_temp.es_qui(v_club);
    update public.sponsors set niveau_id = v_niv where id = r.fa;
    select contrat_version, contrat_confirme_le into v_v, v_conf from public.sponsors where id = r.fa;
    perform pg_temp.es_verif(v_v = v_v0 + 4 and v_conf is null, 'T06.7 niveau : version +1');

    perform pg_temp.es_qui(v_f1); perform public.confirmer_contrat_sponsor(r.fa, v_v);
    perform pg_temp.es_qui(v_club);
    update public.sponsors
       set contreparties_suivi = '[{"id":"es1","label":"Logo maillot et short","echeance":"2027-01-15","statut":"fait","preuve_url":null}]'::jsonb
     where id = r.fa;
    select contrat_version, contrat_confirme_le into v_v, v_conf from public.sponsors where id = r.fa;
    perform pg_temp.es_verif(v_v = v_v0 + 5 and v_conf is null, 'T06.8 libellé d''une contrepartie : version +1');

    perform pg_temp.es_qui(v_f1); perform public.confirmer_contrat_sponsor(r.fa, v_v);
    perform pg_temp.es_qui(v_club);
    update public.sponsors
       set contreparties_suivi = contreparties_suivi || '[{"id":"es2","label":"Panneau","echeance":null,"statut":"a_faire","preuve_url":null}]'::jsonb
     where id = r.fa;
    select contrat_version, contrat_confirme_le into v_v, v_conf from public.sponsors where id = r.fa;
    perform pg_temp.es_verif(v_v = v_v0 + 6 and v_conf is null, 'T06.9 contrepartie ajoutée : version +1');

    raise exception 'FIN_TEST' using detail = '9 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into es_resultats (test, ok, detail)
  values ('T06 version du contrat (règle D3)', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T07. Confirmation : ancienne version refusée, bonne version enregistrée.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  r record;
  v_f1 uuid := pg_temp.es_fx('figurant_1');
  v_f2 uuid := pg_temp.es_fx('figurant_2');
  v_club uuid := pg_temp.es_fx('club');
  v_v int; c record; c2 record; e record;
  v_res text; v_det text;
begin
  begin
    select * into r from pg_temp.es_preparer();
    perform pg_temp.es_rattacher(r.fa, v_f1);

    perform pg_temp.es_qui(v_f1);
    select f.contrat_version into v_v from public.fiche_club_sponsor(r.fa) f;
    perform pg_temp.es_verif((select m.contrat_a_confirmer from public.mes_clubs_sponsor() m where m.sponsor_id = r.fa), 'T07.1 carte : pastille « à confirmer »');

    -- Le sponsor a ouvert la fiche (version v_v), le club modifie le montant.
    perform pg_temp.es_qui(v_club);
    update public.sponsors set montant_contrat = 1500 where id = r.fa;

    perform pg_temp.es_qui(v_f1);
    perform pg_temp.es_verif(pg_temp.es_erreur(format('select * from public.confirmer_contrat_sponsor(%L, %s)', r.fa, v_v)) = 'P0001|CONTRAT_MODIFIE',
                             'T07.2 ancienne version refusée (CONTRAT_MODIFIE)');
    perform pg_temp.es_verif((select f.contrat_confirme_le from public.fiche_club_sponsor(r.fa) f) is null, 'T07.3 rien enregistré');
    perform pg_temp.es_verif((select f.montant_contrat from public.fiche_club_sponsor(r.fa) f) = 1500, 'T07.4 la fiche montre le nouveau montant');
    select * into c from public.confirmer_contrat_sponsor(r.fa, v_v + 1);
    perform pg_temp.es_verif(c.contrat_version = v_v + 1 and c.contrat_confirme_le is not null, 'T07.5 bonne version enregistrée');
    select * into c2 from public.confirmer_contrat_sponsor(r.fa, v_v + 1);
    perform pg_temp.es_verif(c2.contrat_confirme_le = c.contrat_confirme_le, 'T07.6 2e confirmation sans effet');
    perform pg_temp.es_verif((select m.contrat_a_confirmer from public.mes_clubs_sponsor() m where m.sponsor_id = r.fa) = false, 'T07.7 carte : confirmé');

    perform pg_temp.es_qui(v_club);
    select * into e from public.etats_acces_sponsors(v_club) x where x.sponsor_id = r.fa;
    perform pg_temp.es_verif(e.termes_confirmes and e.contrat_version = v_v + 1, 'T07.8 club : termes confirmés, bonne version');

    perform pg_temp.es_qui(v_f2);
    perform pg_temp.es_verif(pg_temp.es_erreur(format('select * from public.confirmer_contrat_sponsor(%L, %s)', r.fa, v_v + 1)) = 'P0001|ACCES_REFUSE',
                             'T07.9 un autre sponsor ne peut pas confirmer');

    raise exception 'FIN_TEST' using detail = '9 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into es_resultats (test, ok, detail)
  values ('T07 confirmation des termes', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T08. Droits par colonne : le club ne peut pas écrire les 3 nouvelles
--      colonnes, mais garde tous ses autres champs.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  r record;
  v_club uuid := pg_temp.es_fx('club');
  v_n int; v_id uuid;
  v_res text; v_det text;
begin
  begin
    select * into r from pg_temp.es_preparer();

    perform pg_temp.es_qui(v_club);
    perform pg_temp.es_verif(pg_temp.es_erreur(format('update public.sponsors set compte_sponsor_id = %L where id = %L', r.cb, r.fa)) like '42501|%',
                             'T08.1 club : compte_sponsor_id refusé');
    perform pg_temp.es_verif(pg_temp.es_erreur(format('update public.sponsors set contrat_confirme_le = now() where id = %L', r.fa)) like '42501|%',
                             'T08.2 club : contrat_confirme_le refusé');
    perform pg_temp.es_verif(pg_temp.es_erreur(format('update public.sponsors set contrat_version = 99 where id = %L', r.fa)) like '42501|%',
                             'T08.3 club : contrat_version refusé');
    perform pg_temp.es_verif(pg_temp.es_erreur(format(
      $s$insert into public.sponsors (club_id, saison, entreprise, compte_sponsor_id) values (%L, '2026-2027', 'ES-TEST Pirate', %L)$s$, v_club, r.cb)) like '42501|%',
                             'T08.4 club : création d''une fiche déjà rattachée refusée');

    update public.sponsors
       set entreprise = 'ES-TEST Fiche A bis', contact_nom = 'ES-TEST X', contact_email = 'x@exemple.invalid',
           contact_telephone = '0600000009', notes = 'ES-TEST note', paiements = '[]'::jsonb, documents = '[]'::jsonb,
           contreparties_suivi = '[]'::jsonb, logo_url = 'https://exemple.invalid/logo.png', lien_url = 'https://exemple.invalid',
           afficher_bandeau = false, demande_renouvellement = false, montant_contrat = 900, date_fin = '2027-06-30'
     where id = r.fa;
    get diagnostics v_n = row_count;
    perform pg_temp.es_verif(v_n = 1, 'T08.5 club : modifie toujours les champs habituels');
    insert into public.sponsors (club_id, saison, entreprise, montant_contrat)
    values (v_club, '2026-2027', 'ES-TEST Fiche C', 10) returning id into v_id;
    perform pg_temp.es_verif(v_id is not null, 'T08.6 club : crée toujours une fiche');
    delete from public.sponsors where id = v_id;
    get diagnostics v_n = row_count;
    perform pg_temp.es_verif(v_n = 1, 'T08.7 club : supprime toujours une fiche');
    perform pg_temp.es_verif((select count(*) from public.sponsors where id = r.fa and compte_sponsor_id is null and contrat_version >= 1) = 1,
                             'T08.8 club : lit les nouvelles colonnes, fiche toujours non rattachée');

    raise exception 'FIN_TEST' using detail = '8 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into es_resultats (test, ok, detail)
  values ('T08 droits par colonne sur sponsors', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T09. Staff sans droit sponsors, puis autre club : ni inviter, ni lire les
--      états, ni retirer. Puis le vrai club retire l'accès.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  f record;
  v_f1 uuid := pg_temp.es_fx('figurant_1');
  v_f2 uuid := pg_temp.es_fx('figurant_2');
  v_club uuid := pg_temp.es_fx('club');
  v_ca uuid; v_jb uuid; v_qui text;
  v_res text; v_det text;
begin
  begin
    select * into f from pg_temp.es_fiches();
    v_ca := pg_temp.es_compte(v_f1, 'ES-TEST Entreprise A', '12345678901234', 'restauration');
    perform pg_temp.es_rattacher(f.fa, v_f1);
    perform pg_temp.es_qui(v_club);
    select i.jeton into v_jb from public.creer_invitation_sponsor(f.fb, 'b@exemple.invalid') i;

    -- figurant_2 devient staff « responsable buvette » (aucun droit sponsors).
    perform pg_temp.es_qui(null);
    insert into public.staff_club (club_id, user_id, role) values (v_club, v_f2, 'responsable_buvette');
    perform pg_temp.es_qui(v_f2);
    perform pg_temp.es_verif(not public.sponsors_peut_acceder(v_club, false),
                             'T09.0 figurant : le rôle buvette a un droit sponsors dans ce club, test non probant');

    foreach v_qui in array array['staff', 'autre club'] loop
      if v_qui = 'autre club' then
        perform pg_temp.es_qui(null);
        delete from public.staff_club where club_id = v_club and user_id = v_f2;
        update public.profiles set plan = 'club' where id = v_f2;
        perform pg_temp.es_qui(v_f2);
      end if;
      perform pg_temp.es_verif(pg_temp.es_erreur(format('select * from public.creer_invitation_sponsor(%L, %L)', f.fb, 'p@exemple.invalid')) = 'P0001|ACCES_REFUSE',
                               'T09 ' || v_qui || ' : invitation refusée');
      perform pg_temp.es_verif(pg_temp.es_erreur(format('select * from public.etats_acces_sponsors(%L)', v_club)) = 'P0001|ACCES_REFUSE',
                               'T09 ' || v_qui || ' : états d''accès refusés');
      perform pg_temp.es_verif(pg_temp.es_erreur(format('select public.retirer_acces_sponsor(%L)', f.fa)) = 'P0001|ACCES_REFUSE',
                               'T09 ' || v_qui || ' : retrait d''accès refusé');
      perform pg_temp.es_verif((select count(*) from public.sponsors where id in (f.fa, f.fb)) = 0,
                               'T09 ' || v_qui || ' : ne lit pas les fiches');
    end loop;

    perform pg_temp.es_qui(null);
    perform pg_temp.es_verif((select compte_sponsor_id from public.sponsors where id = f.fa) = v_ca
                             and (select statut from public.sponsor_invitations where jeton = v_jb) = 'en_attente',
                             'T09.9 rien n''a changé après ces tentatives');

    -- Le vrai club retire l'accès de A et annule le lien de B.
    perform pg_temp.es_qui(v_club);
    perform public.retirer_acces_sponsor(f.fa);
    perform public.retirer_acces_sponsor(f.fb);
    perform pg_temp.es_verif((select e.etat from public.etats_acces_sponsors(v_club) e where e.sponsor_id = f.fa) = 'aucun',
                             'T09.10 club : accès retiré');
    perform pg_temp.es_qui(v_f1);
    perform pg_temp.es_verif((select count(*) from public.mes_clubs_sponsor()) = 0
                             and (select count(*) from public.fiche_club_sponsor(f.fa)) = 0, 'T09.11 A ne voit plus la carte ni la fiche');
    perform pg_temp.es_verif(pg_temp.es_erreur(format('select * from public.accepter_invitation_sponsor(%L)', v_jb)) = 'P0001|INVITATION_ANNULEE',
                             'T09.12 le lien en attente de B est annulé');

    raise exception 'FIN_TEST' using detail = '12 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into es_resultats (test, ok, detail)
  values ('T09 staff sans droit, autre club, retrait d''accès', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- T10. Non connecté (anon) : aucune des 12 fonctions. Connecté sans compte
--      sponsor : tout est vide ou refusé.
-- ═════════════════════════════════════════════════════════════════════════
do $$
declare
  f record;
  v_club uuid := pg_temp.es_fx('club');
  v_appel text;
  v_zero constant text := '''00000000-0000-0000-0000-000000000000''::uuid';
  v_res text; v_det text;
begin
  begin
    select * into f from pg_temp.es_fiches();

    perform pg_temp.es_anon();
    foreach v_appel in array array[
      $s$select public.sponsor_secteur_regle('alcool')$s$,
      $s$select public.sponsor_compte_actif_id()$s$,
      $s$select * from public.creer_compte_sponsor('ES-TEST Anon', '12345678901234', 'autre', null, null, null, null)$s$,
      $s$select * from public.mon_compte_sponsor()$s$,
      format($s$select * from public.creer_invitation_sponsor(%s, 'a@exemple.invalid')$s$, v_zero),
      format($s$select * from public.etats_acces_sponsors(%s)$s$, v_zero),
      format($s$select public.retirer_acces_sponsor(%s)$s$, v_zero),
      format($s$select * from public.apercu_invitation_sponsor(%s)$s$, v_zero),
      format($s$select * from public.accepter_invitation_sponsor(%s)$s$, v_zero),
      $s$select * from public.mes_clubs_sponsor()$s$,
      format($s$select * from public.fiche_club_sponsor(%s)$s$, v_zero),
      format($s$select * from public.confirmer_contrat_sponsor(%s, 1)$s$, v_zero)] loop
      perform pg_temp.es_verif(pg_temp.es_erreur(v_appel) like '42501|%', 'T10 anon peut exécuter : ' || v_appel);
    end loop;

    -- Le club (connecté, sans compte sponsor).
    perform pg_temp.es_qui(v_club);
    perform pg_temp.es_verif((select count(*) from public.mes_clubs_sponsor()) = 0
                             and (select count(*) from public.fiche_club_sponsor(f.fa)) = 0
                             and (select count(*) from public.mon_compte_sponsor()) = 0, 'T10.13 club : rien côté sponsor');
    perform pg_temp.es_verif(pg_temp.es_erreur(format('select * from public.confirmer_contrat_sponsor(%L, 1)', f.fa)) = 'P0001|PAS_DE_COMPTE_SPONSOR',
                             'T10.14 club : confirmation refusée');
    perform pg_temp.es_verif(pg_temp.es_erreur(format('select * from public.accepter_invitation_sponsor(%L)', gen_random_uuid())) = 'P0001|PAS_DE_COMPTE_SPONSOR',
                             'T10.15 club : acceptation refusée');

    raise exception 'FIN_TEST' using detail = '15 contrôles';
  exception when others then
    get stacked diagnostics v_res = message_text, v_det = pg_exception_detail;
  end;
  insert into es_resultats (test, ok, detail)
  values ('T10 non connecté et compte sans espace sponsor', v_res = 'FIN_TEST', case when v_res = 'FIN_TEST' then v_det else v_res end);
end $$;

-- ═════════════════════════════════════════════════════════════════════════
-- Résultat (une ligne par test + TOTAL). Contrôle final : aucune donnée
-- ES-TEST restée dans la base.
-- ═════════════════════════════════════════════════════════════════════════
select test, ok, detail
from (
  select n, test, ok, detail from es_resultats
  union all
  select 1000, 'RIEN ne reste dans la base',
         not exists (select 1 from public.sponsors where entreprise like 'ES-TEST %')
         and not exists (select 1 from public.comptes_sponsors where raison_sociale like 'ES-TEST %')
         and not exists (select 1 from public.niveaux_partenariat where nom like 'ES-TEST %')
         and not exists (select 1 from public.profiles where id in (select id from es_fixtures where nom like 'figurant_%')
                         and plan in ('sponsor', 'club')),
         'fiches, comptes, niveaux et plans des figurants'
  union all
  select 1001, 'TOTAL',
         count(*) filter (where ok) = 10 and count(*) = 10,
         format('%s tests sur 10 réussis', count(*) filter (where ok))
  from es_resultats
) x
order by n;
