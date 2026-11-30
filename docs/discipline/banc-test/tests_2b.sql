-- Banc discipline bloc 2b : le banc du bloc 1 (mêmes 126 contrôles), les feuilles de match
-- saisies aussi dans stats_match, puis les cas propres à la nouvelle règle (section « Bloc 2b »).
-- Lancé par run_2b.sh après setup.sql, supabase_discipline_bloc1.sql et supabase_discipline_bloc2b.sql.
\set ON_ERROR_STOP 1
\o /dev/null

-- Outils du banc (créés par postgres)
create function u(n text) returns uuid language sql immutable as $$ select md5(n)::uuid $$;
create table banc_r (t timestamptz default clock_timestamp(), nom text, ok boolean);
create function banc_t(p_nom text, p_ok boolean) returns void language sql security definer as $$ insert into banc_r (nom, ok) values (p_nom, coalesce(p_ok, false)) $$;
create function banc_qui(n text) returns void language sql as $$ select set_config('bench.uid', coalesce(md5(n)::uuid::text, ''), false) $$;
create function banc_ok(p_sql text) returns boolean language plpgsql as $$ begin execute p_sql; return true; exception when others then raise notice 'banc_ok: %', sqlerrm; return false; end $$;
create function banc_echoue(p_sql text) returns boolean language plpgsql as $$ begin execute p_sql; return false; exception when others then return true; end $$;
create function banc_nb(p_sql text) returns bigint language plpgsql as $$ declare n bigint; begin execute 'select count(*) from (' || p_sql || ') q' into n; return n; exception when others then return -1; end $$;
create function sid(p_ej text) returns uuid language sql security definer as $$ select id from public.sanctions_discipline where equipe_joueur_id = u(p_ej) order by created_at desc limit 1 $$;
grant execute on function u(text), banc_t(text, boolean), banc_qui(text), banc_ok(text), banc_echoue(text), banc_nb(text), sid(text) to anon, authenticated;

-- ---------------------------------------------------------------- Données
insert into profiles (id, plan) select u(n), p from (values
  ('cA','club'),('cB','club'),('eA1','educateur'),('eA2','educateur'),('eOld','educateur'),('presA','staff'),('dsA','staff'),
  ('ecoleA','staff'),('secA','staff'),('tresA','staff'),('kineA','staff'),('dirA2','dirigeant'),('jA','joueur'),('parA','parent'),
  ('jA2','joueur'),('parA2','parent'),('eB','educateur'),('dsB','staff'),('eInd','educateur'),('jI','joueur')) v(n,p);
insert into club_educateurs (club_id, educateur_id, statut) values
  (u('cA'),u('eA1'),'accepte'),(u('cA'),u('eA2'),'accepte'),(u('cA'),u('eOld'),'refuse'),(u('cB'),u('eB'),'accepte');
insert into staff_club (club_id, user_id, role) values
  (u('cA'),u('presA'),'president'),(u('cA'),u('dsA'),'directeur_sportif'),(u('cA'),u('ecoleA'),'responsable_ecole_foot'),
  (u('cA'),u('secA'),'secretaire'),(u('cA'),u('tresA'),'tresorier'),(u('cA'),u('kineA'),'kine'),(u('cB'),u('dsB'),'directeur_sportif');
insert into categories (id, club_id, nom, nom_cle) values
  (u('catA13'),u('cA'),'U13','U13'),(u('catA15'),u('cA'),'U15','U15'),(u('catB13'),u('cB'),'U13','U13');
insert into club_categories (id, club_id, nom, educateur_id, categorie_id) values
  (u('ccA13'),u('cA'),'U13',u('eA1'),u('catA13')),(u('ccA13b'),u('cA'),'U13',u('eOld'),u('catA13')),
  (u('ccA15'),u('cA'),'U15',u('eA2'),u('catA15')),(u('ccB13'),u('cB'),'U13',u('eB'),u('catB13'));
insert into equipe_joueurs (id, educateur_id, prenom, nom, club_categorie_id, categorie_id, joueur_id, categorie) values
  (u('pA1'),u('eA1'),'Paul','Alpha',u('ccA13'),u('catA13'),u('jA'),'U13'),
  (u('pA2'),u('eA1'),'Jean','Beta',u('ccA13'),u('catA13'),null,'U13'),
  (u('pA3'),u('eA1'),'Luc','Gamma',u('ccA13'),u('catA13'),null,'U13'),
  (u('pA4'),u('eOld'),'Marc','Delta',u('ccA13b'),u('catA13'),null,'U13'),
  (u('pA5'),u('eA2'),'Noe','Epsilon',u('ccA15'),u('catA15'),null,'U15'),
  (u('pB1'),u('eB'),'Hugo','Zeta',u('ccB13'),u('catB13'),null,'U13'),
  (u('pI1'),u('eInd'),'Theo','Eta',null,null,u('jI'),'U11');
insert into affiliations (educateur_id, joueur_id, statut, equipe_joueur_id) values
  (u('eA1'),u('jA'),'accepte',u('pA1')),(u('eA1'),u('jA2'),'accepte',u('pA2'));
insert into parents_acces (joueur_id, parent_id, statut) values (u('jA'),u('parA'),'accepte'),(u('jA2'),u('parA2'),'accepte');
insert into dirigeant_acces (educateur_id, dirigeant_id, statut, permissions) values (u('eA2'),u('dirA2'),'accepte','{"competition":"edition"}');

insert into matchs_equipe (id, educateur_id, club_categorie_id, date, competition, score_nous, score_eux) values
  (u('m1'),u('eA1'),u('ccA13'),current_date-20,'Championnat',2,1),
  (u('m2'),u('eA1'),u('ccA13'),current_date-15,'Amical',1,1),
  (u('m3'),u('eA1'),u('ccA13'),current_date-10,' Coupe ',0,3),
  (u('m4'),u('eA1'),u('ccA13'),current_date-8,'Championnat',null,null),
  (u('m5'),u('eA1'),u('ccA13'),current_date-5,'U13 D1',4,0),
  (u('m6'),u('eA1'),u('ccA13'),current_date-3,'championnat',1,0),
  (u('m7'),u('eA1'),u('ccA13'),current_date-30,'Championnat',1,2),
  (u('m8'),u('eA1'),u('ccA13'),current_date+3,'Championnat',0,0),
  (u('m9'),u('eA2'),u('ccA15'),current_date-12,'Championnat',3,3),
  (u('mI'),u('eInd'),null,current_date-2,'Championnat',1,1);
-- Feuilles : m1 (pA2 seul), m2 (pA2), m3 (pA1 présent), m5 (pA2), m7 (pA2), m9 (pA5), mI (au format compte : jI présent)
insert into stats_match_joueur (joueur_id, match_id, cartons_rouges) values
  (u('pA2'),u('m1'),0),(u('pA2'),u('m2'),0),(u('pA1'),u('m3'),1),(u('pA2'),u('m5'),0),(u('pA2'),u('m7'),0),(u('pA5'),u('m9'),0),(u('jI'),u('mI'),0);
-- Bloc 2b : les mêmes feuilles dans la vraie table (stats_match), complètes (présents + 5 joueurs avec minutes).
-- mI : feuille sans le joueur, sa présence ne vient que de l'ancienne copie au format compte.
create function banc_feuille(p_match text, p_presents text[]) returns void language sql as $$
  insert into stats_match (match_id, joueur_id, minutes) select u(p_match), u(j), 60 from unnest(p_presents || array['f1','f2','f3','f4','f5']) j $$;
select banc_feuille('m1', array['pA2']), banc_feuille('m2', array['pA2']), banc_feuille('m3', array['pA1']),
       banc_feuille('m5', array['pA2']), banc_feuille('m7', array['pA2']), banc_feuille('m9', array['pA5']), banc_feuille('mI', array[]::text[]);
insert into convocations (id, match_id, club_id, educateur_id) values
  (u('cvA13'),u('m8'),u('cA'),u('eA1')),(u('cvA15'),null,u('cA'),u('eA2')),(u('cvA15b'),null,u('cA'),u('eA2')),(u('cvB'),null,u('cB'),u('eB'));

-- ---------------------------------------------------------------- Saisie
reset role; select banc_qui('eA1'); set role authenticated;
select banc_t('01 éducateur U13 saisit une sanction sur son joueur', banc_ok($$insert into sanctions_discipline (equipe_joueur_id, motif, date_decision, date_effet, nb_matchs_fermes, nb_matchs_sursis, amende_centimes, origine_nature, origine_match_id) values (u('pA1'),'exclusion_faute_grossiere',current_date-25,current_date-22,3,1,3500,'rouge',u('m3'))$$));
select banc_t('02 contexte rempli par la base (club, compte, nom, auteur, saison)', (select club_id = u('cA') and joueur_id = u('jA') and joueur_nom = 'Paul Alpha' and cree_par = u('eA1') and educateur_id = u('eA1') and categorie_cle = 'U13' and club_categorie_id = u('ccA13') and saison = discipline_saison(current_date-25) from sanctions_discipline where id = sid('pA1')));
select banc_t('03 refus : forcer le club à la saisie', banc_echoue($$insert into sanctions_discipline (equipe_joueur_id, club_id, motif, date_decision, nb_matchs_fermes) values (u('pA2'),u('cB'),'autre',current_date,1)$$));
select banc_t('04 refus : forcer l''auteur à la saisie', banc_echoue($$insert into sanctions_discipline (equipe_joueur_id, cree_par, motif, date_decision, nb_matchs_fermes) values (u('pA2'),u('presA'),'autre',current_date,1)$$));
select banc_t('05 refus : joueur d''un autre club', banc_echoue($$insert into sanctions_discipline (equipe_joueur_id, motif, date_decision, nb_matchs_fermes) values (u('pB1'),'autre',current_date,1)$$));
select banc_t('06 refus : ni matchs ni date de fin', banc_echoue($$insert into sanctions_discipline (equipe_joueur_id, motif, date_decision) values (u('pA2'),'autre',current_date)$$));
select banc_t('07 refus : correction sans motif', banc_echoue($$insert into sanctions_discipline (equipe_joueur_id, motif, date_decision, nb_matchs_fermes, correction_matchs) values (u('pA2'),'autre',current_date,2,1)$$));
select banc_t('08 refus : motif hors liste', banc_echoue($$insert into sanctions_discipline (equipe_joueur_id, motif, date_decision, nb_matchs_fermes) values (u('pA2'),'bagarre',current_date,1)$$));
select banc_t('09 refus : date de fin avant la date d''effet', banc_echoue($$insert into sanctions_discipline (equipe_joueur_id, motif, date_decision, date_fin) values (u('pA2'),'autre',current_date,current_date-5)$$));
select banc_t('10 refus : sans ligne d''effectif', banc_echoue($$insert into sanctions_discipline (motif, date_decision, nb_matchs_fermes) values ('autre',current_date,1)$$));
select banc_t('11 refus : joueur d''un indépendant', banc_echoue($$insert into sanctions_discipline (equipe_joueur_id, motif, date_decision, nb_matchs_fermes) values (u('pI1'),'autre',current_date,1)$$));

reset role; select banc_qui('eA2'); set role authenticated;
select banc_t('12 refus : autre éducateur du même club', banc_echoue($$insert into sanctions_discipline (equipe_joueur_id, motif, date_decision, nb_matchs_fermes) values (u('pA2'),'autre',current_date,1)$$));
reset role; select banc_qui('eOld'); set role authenticated;
select banc_t('13 refus : éducateur qui a quitté le club', banc_echoue($$insert into sanctions_discipline (equipe_joueur_id, motif, date_decision, nb_matchs_fermes) values (u('pA4'),'autre',current_date,1)$$));
reset role; select banc_qui('eB'); set role authenticated;
select banc_t('14 refus : éducateur de l''autre club', banc_echoue($$insert into sanctions_discipline (equipe_joueur_id, motif, date_decision, nb_matchs_fermes) values (u('pA2'),'autre',current_date,1)$$));
reset role; select banc_qui('dsA'); set role authenticated;
select banc_t('15 refus : directeur sportif (lecture seule)', banc_echoue($$insert into sanctions_discipline (equipe_joueur_id, motif, date_decision, nb_matchs_fermes) values (u('pA2'),'autre',current_date,1)$$));
reset role; select banc_qui('secA'); set role authenticated;
select banc_t('16 refus : secrétaire', banc_echoue($$insert into sanctions_discipline (equipe_joueur_id, motif, date_decision, nb_matchs_fermes) values (u('pA2'),'autre',current_date,1)$$));
reset role; select banc_qui('jA'); set role authenticated;
select banc_t('17 refus : le joueur sur lui-même', banc_echoue($$insert into sanctions_discipline (equipe_joueur_id, motif, date_decision, nb_matchs_fermes) values (u('pA1'),'autre',current_date,1)$$));
reset role; select banc_qui('parA'); set role authenticated;
select banc_t('18 refus : le parent', banc_echoue($$insert into sanctions_discipline (equipe_joueur_id, motif, date_decision, nb_matchs_fermes) values (u('pA1'),'autre',current_date,1)$$));
reset role; select banc_qui(null); set role anon;
select banc_t('19 refus : anonyme (écriture)', banc_echoue($$insert into sanctions_discipline (equipe_joueur_id, motif, date_decision, nb_matchs_fermes) values (u('pA1'),'autre',current_date,1)$$));
select banc_t('20 refus : anonyme (lecture)', banc_echoue($$select 1 from sanctions_discipline$$));
select banc_t('21 refus : anonyme (fonctions)', banc_echoue($$select * from discipline_suspensions()$$) and banc_echoue($$select * from discipline_mes_sanctions()$$) and banc_echoue($$select * from discipline_etat_sanctions()$$));

reset role; select banc_qui('presA'); set role authenticated;
select banc_t('22 président saisit (date de fin seulement)', banc_ok($$insert into sanctions_discipline (equipe_joueur_id, motif, date_decision, date_fin) values (u('pA3'),'comportement_officiel',current_date,current_date+10)$$));
select banc_t('23 date d''effet = date de décision par défaut', (select date_effet = current_date from sanctions_discipline where id = sid('pA3')));
reset role; select banc_qui('cA'); set role authenticated;
select banc_t('24 compte club saisit (effet dans 2 jours)', banc_ok($$insert into sanctions_discipline (equipe_joueur_id, motif, date_decision, date_effet, nb_matchs_fermes) values (u('pA2'),'cumul_avertissements',current_date,current_date+2,1)$$));
reset role; select banc_qui('eInd'); set role authenticated;
select banc_t('25 éducateur indépendant saisit sur son joueur', banc_ok($$insert into sanctions_discipline (equipe_joueur_id, motif, date_decision, nb_matchs_fermes) values (u('pI1'),'exclusion_propos',current_date-4,1)$$));
select banc_t('26 indépendant : club vide', (select club_id is null and educateur_id = u('eInd') from sanctions_discipline where id = sid('pI1')));

-- ---------------------------------------------------------------- Lecture de la table
reset role; select banc_qui('eA1'); set role authenticated;
select banc_t('27 éducateur U13 lit ses 3 sanctions, pas celle de l''indépendant', banc_nb('select 1 from sanctions_discipline') = 3);
reset role; select banc_qui('eA2'); set role authenticated;
select banc_t('28 autre éducateur du club : 0 ligne', banc_nb('select 1 from sanctions_discipline') = 0);
reset role; select banc_qui('eOld'); set role authenticated;
select banc_t('29 éducateur parti : 0 ligne', banc_nb('select 1 from sanctions_discipline') = 0);
reset role; select banc_qui('eB'); set role authenticated;
select banc_t('30 autre club : 0 ligne', banc_nb('select 1 from sanctions_discipline') = 0);
reset role; select banc_qui('cB'); set role authenticated;
select banc_t('31 compte de l''autre club : 0 ligne', banc_nb('select 1 from sanctions_discipline') = 0);
reset role; select banc_qui('presA'); set role authenticated;
select banc_t('32 président : 3', banc_nb('select 1 from sanctions_discipline') = 3);
reset role; select banc_qui('dsA'); set role authenticated;
select banc_t('33 directeur sportif : 3', banc_nb('select 1 from sanctions_discipline') = 3);
reset role; select banc_qui('ecoleA'); set role authenticated;
select banc_t('34 responsable école de foot (U7 à U10) : 0', banc_nb('select 1 from sanctions_discipline') = 0);
reset role; select banc_qui('secA'); set role authenticated;
select banc_t('35 secrétaire : 3 (registre)', banc_nb('select 1 from sanctions_discipline') = 3);
reset role; select banc_qui('tresA'); set role authenticated;
select banc_t('36 trésorier : 3 (registre)', banc_nb('select 1 from sanctions_discipline') = 3);
reset role; select banc_qui('kineA'); set role authenticated;
select banc_t('37 kiné : 0', banc_nb('select 1 from sanctions_discipline') = 0);
reset role; select banc_qui('jA'); set role authenticated;
select banc_t('38 joueur : 0 ligne en direct (passe par la fonction famille)', banc_nb('select 1 from sanctions_discipline') = 0);
reset role; select banc_qui('parA'); set role authenticated;
select banc_t('39 parent : 0 ligne en direct', banc_nb('select 1 from sanctions_discipline') = 0);
reset role; select banc_qui('dsB'); set role authenticated;
select banc_t('40 directeur sportif de l''autre club : 0', banc_nb('select 1 from sanctions_discipline') = 0);
reset role; select banc_qui('eInd'); set role authenticated;
select banc_t('41 indépendant : 1', banc_nb('select 1 from sanctions_discipline') = 1);
-- Le club règle l'accès de l'école de foot à la catégorie U13 :
reset role; insert into role_categories_access (club_id, role, categories) values (u('cA'),'responsable_ecole_foot','["U13"]');
select banc_qui('ecoleA'); set role authenticated;
select banc_t('42 réglage du club respecté (école de foot ouverte au U13) : 3', banc_nb('select 1 from sanctions_discipline') = 3);
reset role; delete from role_categories_access;

-- ---------------------------------------------------------------- Précision interne
reset role; select banc_qui('eA1'); set role authenticated;
select banc_t('43 éducateur écrit la précision interne', banc_ok(format($$insert into sanctions_discipline_interne (sanction_id, precision_interne) values (%L,'  propos envers l''arbitre assistant  ')$$, sid('pA1'))));
select banc_t('44 précision nettoyée et signée', (select precision_interne = 'propos envers l''arbitre assistant' and modifie_par = u('eA1') from sanctions_discipline_interne));
reset role; select banc_qui('dsA'); set role authenticated;
select banc_t('45 directeur sportif lit la précision', banc_nb('select 1 from sanctions_discipline_interne') = 1);
select banc_t('46 refus : directeur sportif écrit une précision', banc_echoue(format($$insert into sanctions_discipline_interne (sanction_id, precision_interne) values (%L,'x')$$, sid('pA3'))));
reset role; select banc_qui('secA'); set role authenticated;
select banc_t('47 secrétaire ne lit pas la précision', banc_nb('select 1 from sanctions_discipline_interne') = 0);
select banc_t('48 secrétaire : modification sans effet', banc_ok('update sanctions_discipline_interne set precision_interne = ''x'''));
reset role;
select banc_t('48b précision inchangée', (select precision_interne = 'propos envers l''arbitre assistant' from sanctions_discipline_interne));
reset role; select banc_qui('jA'); set role authenticated;
select banc_t('49 joueur ne lit pas la précision', banc_nb('select 1 from sanctions_discipline_interne') = 0);
reset role; select banc_qui('eA2'); set role authenticated;
select banc_t('50 autre éducateur ne lit pas la précision', banc_nb('select 1 from sanctions_discipline_interne') = 0);

-- ---------------------------------------------------------------- Modification, correction, annulation
reset role; select banc_qui('eA1'); set role authenticated;
select banc_t('51 refus : correction du compteur sans motif', banc_echoue(format('update sanctions_discipline set correction_matchs = 1 where id = %L', sid('pA1'))));
select banc_t('52 correction avec motif acceptée', banc_ok(format($$update sanctions_discipline set correction_matchs = 1, correction_motif = 'purgé en U14 le 10/11' where id = %L$$, sid('pA1'))));
select banc_t('52b correction signée', (select correction_par = u('eA1') and correction_le is not null and modifie_par = u('eA1') from sanctions_discipline where id = sid('pA1')));
select banc_t('53 refus : changer le club d''une sanction', banc_echoue(format('update sanctions_discipline set club_id = %L where id = %L', u('cB'), sid('pA1'))));
select banc_t('54 refus : changer le joueur d''une sanction', banc_echoue(format('update sanctions_discipline set equipe_joueur_id = %L where id = %L', u('pA2'), sid('pA1'))));
select banc_t('55 refus : supprimer une sanction', banc_echoue(format('delete from sanctions_discipline where id = %L', sid('pA1'))));
reset role; select banc_qui('dsA'); set role authenticated;
select banc_t('56 directeur sportif : modification sans effet', banc_ok(format('update sanctions_discipline set amende_centimes = 1 where id = %L', sid('pA1'))));
reset role; select banc_qui('eA2'); set role authenticated;
select banc_t('57 autre éducateur ne modifie rien', banc_ok(format('update sanctions_discipline set amende_centimes = 1 where id = %L', sid('pA1'))));
reset role;
select banc_t('57b amende inchangée', (select amende_centimes = 3500 from sanctions_discipline where id = sid('pA1')));
select banc_qui('presA'); set role authenticated;
select banc_t('58 refus : annuler sans motif', banc_echoue(format($$update sanctions_discipline set statut = 'annulee' where id = %L$$, sid('pA3'))));
select banc_t('59 président annule avec motif', banc_ok(format($$update sanctions_discipline set statut = 'annulee', annulation_motif = 'appel gagné' where id = %L$$, sid('pA3'))));
select banc_t('59b annulation signée', (select annulee_par = u('presA') and annulee_le is not null from sanctions_discipline where id = sid('pA3')));
reset role; select banc_qui('eA1'); set role authenticated;
select banc_t('60 refus : modifier une sanction annulée', banc_echoue(format('update sanctions_discipline set amende_centimes = 100 where id = %L', sid('pA3'))));
select banc_t('61 refus : réactiver une sanction annulée', banc_echoue(format($$update sanctions_discipline set statut = 'active' where id = %L$$, sid('pA3'))));
select banc_t('62 refus : précision interne sur une sanction annulée', banc_echoue(format($$insert into sanctions_discipline_interne (sanction_id, precision_interne) values (%L,'x')$$, sid('pA3'))));

-- ---------------------------------------------------------------- État calculé (règle de purge)
reset role; select banc_qui('eA1'); set role authenticated;
-- S1 : 3 matchs fermes depuis J-22. m1 purge ; m2 amical ; m3 joueur présent ; m4 sans score ;
-- m5 type flou (à préciser) ; m6 sans feuille ; m7 avant l'effet ; m8 futur ; m9 autre équipe.
select banc_t('63 S1 : 1 match purgé', (select matchs_purges = 1 from discipline_etat_sanctions() where sanction_id = sid('pA1')));
select banc_t('64 S1 : 1 match à préciser, 1 sans feuille', (select matchs_a_preciser = 1 and matchs_sans_feuille = 1 from discipline_etat_sanctions() where sanction_id = sid('pA1')));
select banc_t('65 S1 : reste 3 - 1 - 1 correction = 1, suspendu', (select matchs_restants = 1 and suspendu and not terminee from discipline_etat_sanctions() where sanction_id = sid('pA1')));
select banc_t('66 S2 annulée : ni suspendue ni terminée', (select not suspendu and not terminee from discipline_etat_sanctions() where sanction_id = sid('pA3')));
select banc_t('67 S3 effet dans 2 jours : pas suspendu aujourd''hui', (select not suspendu and matchs_restants = 1 from discipline_etat_sanctions() where sanction_id = sid('pA2')));
select banc_t('68 S3 : suspendu pour un match dans 5 jours', (select suspendu from discipline_etat_sanctions(current_date+5) where sanction_id = sid('pA2')));
select banc_t('69 éducateur : 3 états', banc_nb('select 1 from discipline_etat_sanctions()') = 3);
reset role; select banc_qui('secA'); set role authenticated;
select banc_t('70 secrétaire : 3 états (registre)', banc_nb('select 1 from discipline_etat_sanctions()') = 3);
reset role; select banc_qui('ecoleA'); set role authenticated;
select banc_t('71 école de foot : 0 état', banc_nb('select 1 from discipline_etat_sanctions()') = 0);
reset role; select banc_qui('jA'); set role authenticated;
select banc_t('72 joueur : 0 état côté staff', banc_nb('select 1 from discipline_etat_sanctions()') = 0);
reset role; select banc_qui('eInd'); set role authenticated;
-- S4 : 1 match depuis J-4 ; mI (J-2) joueur présent au format compte → ne purge pas.
select banc_t('73 indépendant : présence au format compte reconnue, reste 1', (select matchs_purges = 0 and matchs_restants = 1 and suspendu from discipline_etat_sanctions() where sanction_id = sid('pI1')));

-- ---------------------------------------------------------------- Famille
reset role; select banc_qui('jA'); set role authenticated;
select banc_t('74 joueur voit sa sanction (1)', banc_nb('select 1 from discipline_mes_sanctions()') = 1);
select banc_t('75 joueur : motif, reste 1, amende 35 €', (select motif = 'exclusion_faute_grossiere' and matchs_restants = 1 and amende_centimes = 3500 and suspendu from discipline_mes_sanctions()));
reset role; select banc_qui('parA'); set role authenticated;
select banc_t('76 parent voit celle de son enfant (1)', (select count(*) = 1 and bool_and(sanction_id = sid('pA1')) from discipline_mes_sanctions()));
reset role; select banc_qui('jA2'); set role authenticated;
select banc_t('77 coéquipier : voit seulement la sienne', (select count(*) = 1 and bool_and(sanction_id = sid('pA2')) from discipline_mes_sanctions()));
reset role; select banc_qui('parA2'); set role authenticated;
select banc_t('78 autre parent : seulement celle de son enfant', (select count(*) = 1 and bool_and(sanction_id = sid('pA2')) from discipline_mes_sanctions()));
reset role; select banc_qui('eA1'); set role authenticated;
select banc_t('79 éducateur : rien dans la fonction famille', banc_nb('select 1 from discipline_mes_sanctions()') = 0);
reset role; select banc_qui('jI'); set role authenticated;
select banc_t('80 joueur de l''indépendant voit la sienne', banc_nb('select 1 from discipline_mes_sanctions()') = 1);

-- ---------------------------------------------------------------- Grilles (D3)
reset role; select banc_qui('eA2'); set role authenticated;
select banc_t('81 autre équipe du club : voit le suspendu, sans le motif', (select count(*) = 1 and bool_and(motif is null and equipe_joueur_id = u('pA1') and joueur_id = u('jA') and matchs_restants = 1) from discipline_suspensions()));
reset role; select banc_qui('eA1'); set role authenticated;
select banc_t('82 son éducateur : voit le motif', (select count(*) = 1 and bool_and(motif = 'exclusion_faute_grossiere') from discipline_suspensions()));
select banc_t('83 S3 apparaît pour un match dans 5 jours', banc_nb('select 1 from discipline_suspensions(current_date+5)') = 2);
reset role; select banc_qui('dirA2'); set role authenticated;
select banc_t('84 dirigeant délégué d''un éducateur du club : voit le suspendu', banc_nb('select 1 from discipline_suspensions()') = 1);
reset role; select banc_qui('eB'); set role authenticated;
select banc_t('85 autre club : 0', banc_nb('select 1 from discipline_suspensions()') = 0);
reset role; select banc_qui('eOld'); set role authenticated;
select banc_t('86 éducateur parti : 0', banc_nb('select 1 from discipline_suspensions()') = 0);
reset role; select banc_qui('jA'); set role authenticated;
select banc_t('87 joueur : 0', banc_nb('select 1 from discipline_suspensions()') = 0);
reset role; select banc_qui('eInd'); set role authenticated;
select banc_t('88 indépendant : voit son suspendu', banc_nb('select 1 from discipline_suspensions()') = 1);

-- ---------------------------------------------------------------- Forçages
reset role; select banc_qui('eA2'); set role authenticated;
select banc_t('89 autre équipe du club force la convocation (D3)', banc_ok(format($$insert into forcages_convocation (convocation_id, sanction_id, raison) values (%L,%L,'deja_purgee_ailleurs')$$, u('cvA15'), sid('pA1'))));
select banc_t('90 forçage signé par la base', (select force_par = u('eA2') and club_id = u('cA') and equipe_joueur_id = u('pA1') from forcages_convocation));
select banc_t('91 refus : même forçage deux fois', banc_echoue(format($$insert into forcages_convocation (convocation_id, sanction_id, raison) values (%L,%L,'erreur_saisie')$$, u('cvA15'), sid('pA1'))));
select banc_t('92 refus : forcer la convocation d''un autre éducateur', banc_echoue(format($$insert into forcages_convocation (convocation_id, sanction_id, raison) values (%L,%L,'erreur_saisie')$$, u('cvA13'), sid('pA1'))));
select banc_t('93 refus : « autre » sans précision', banc_echoue(format($$insert into forcages_convocation (convocation_id, sanction_id, raison) values (%L,%L,'autre')$$, u('cvA15b'), sid('pA1'))));
select banc_t('94 refus : signer à la place d''un autre', banc_echoue(format($$insert into forcages_convocation (convocation_id, sanction_id, raison, force_par) values (%L,%L,'erreur_saisie',%L)$$, u('cvA15b'), sid('pA1'), u('eA1'))));
select banc_t('95 refus : modifier un forçage', banc_echoue($$update forcages_convocation set raison = 'autre'$$));
select banc_t('96 refus : effacer un forçage', banc_echoue($$delete from forcages_convocation$$));
reset role; select banc_qui('dirA2'); set role authenticated;
select banc_t('97 dirigeant délégué en édition force', banc_ok(format($$insert into forcages_convocation (convocation_id, sanction_id, raison) values (%L,%L,'erreur_saisie')$$, u('cvA15b'), sid('pA1'))));
reset role; select banc_qui('eB'); set role authenticated;
select banc_t('98 refus : autre club force sur sa convocation', banc_echoue(format($$insert into forcages_convocation (convocation_id, sanction_id, raison) values (%L,%L,'erreur_saisie')$$, u('cvB'), sid('pA1'))));
reset role; select banc_qui('eA1'); set role authenticated;
select banc_t('99 refus : forcer une sanction annulée', banc_echoue(format($$insert into forcages_convocation (convocation_id, sanction_id, raison) values (%L,%L,'erreur_saisie')$$, u('cvA13'), sid('pA3'))));
select banc_t('100 éducateur de la catégorie lit les 2 forçages', banc_nb('select 1 from forcages_convocation') = 2);
reset role; select banc_qui('eA2'); set role authenticated;
select banc_t('101 éducateur qui a forcé : lit le sien seulement', banc_nb('select 1 from forcages_convocation') = 1);
reset role; select banc_qui('dsA'); set role authenticated;
select banc_t('102 directeur sportif lit les forçages', banc_nb('select 1 from forcages_convocation') = 2);
reset role; select banc_qui('secA'); set role authenticated;
select banc_t('103 secrétaire ne lit pas les forçages', banc_nb('select 1 from forcages_convocation') = 0);
reset role; select banc_qui('jA'); set role authenticated;
select banc_t('104 joueur ne lit pas les forçages', banc_nb('select 1 from forcages_convocation') = 0);

-- ---------------------------------------------------------------- Alertes traitées
reset role; select banc_qui('eA1'); set role authenticated;
select banc_t('105 éducateur clôt une alerte « Pas de sanction »', banc_ok(format($$insert into alertes_discipline_traitees (equipe_joueur_id, nature, match_id) values (%L,'rouge',%L)$$, u('pA2'), u('m1'))));
select banc_t('106 alerte signée, contexte rempli', (select traite_par = u('eA1') and club_id = u('cA') and categorie_cle = 'U13' and decision = 'pas_de_sanction' from alertes_discipline_traitees));
select banc_t('107 refus : même alerte deux fois', banc_echoue(format($$insert into alertes_discipline_traitees (equipe_joueur_id, nature, match_id) values (%L,'rouge',%L)$$, u('pA2'), u('m1'))));
select banc_t('108 refus : alerte sans match', banc_echoue(format($$insert into alertes_discipline_traitees (equipe_joueur_id, nature) values (%L,'cumul')$$, u('pA2'))));
reset role; select banc_qui('dsA'); set role authenticated;
select banc_t('109 refus : directeur sportif clôt une alerte', banc_echoue(format($$insert into alertes_discipline_traitees (equipe_joueur_id, nature, match_id) values (%L,'cumul',%L)$$, u('pA2'), u('m1'))));
select banc_t('110 directeur sportif lit l''alerte', banc_nb('select 1 from alertes_discipline_traitees') = 1);
reset role; select banc_qui('secA'); set role authenticated;
select banc_t('111 secrétaire ne lit pas les alertes', banc_nb('select 1 from alertes_discipline_traitees') = 0);
reset role; select banc_qui('eA2'); set role authenticated;
select banc_t('112 autre éducateur ne lit pas les alertes', banc_nb('select 1 from alertes_discipline_traitees') = 0);
reset role; select banc_qui('eB'); set role authenticated;
select banc_t('113 refus : autre club clôt une alerte', banc_echoue(format($$insert into alertes_discipline_traitees (equipe_joueur_id, nature, match_id) values (%L,'cumul',%L)$$, u('pA1'), u('m1'))));
reset role; select banc_qui('jA'); set role authenticated;
select banc_t('114 joueur ne lit pas les alertes', banc_nb('select 1 from alertes_discipline_traitees') = 0);

-- ---------------------------------------------------------------- Purge en direct, suppressions
reset role; insert into matchs_equipe (id, educateur_id, club_categorie_id, date, competition, score_nous, score_eux) values (u('m10'),u('eA1'),u('ccA13'),current_date-1,'Championnat',2,2);
insert into stats_match_joueur (joueur_id, match_id) values (u('pA2'),u('m10'));
select banc_feuille('m10', array['pA2']);
select banc_qui('eA1'); set role authenticated;
select banc_t('115 score saisi en retard : S1 purgée toute seule, terminée', (select matchs_restants = 0 and not suspendu and terminee from discipline_etat_sanctions() where sanction_id = sid('pA1')));
select banc_t('116 plus dans les grilles une fois purgée', banc_nb('select 1 from discipline_suspensions()') = 0);
select banc_t('117 suppression d''un joueur de l''effectif possible (sanction annulée gardée)', banc_ok(format('delete from equipe_joueurs where id = %L', u('pA3'))));
reset role;
select banc_t('118 trace gardée : sanction toujours là, lien vidé', (select count(*) = 1 from sanctions_discipline where joueur_nom = 'Luc Gamma' and equipe_joueur_id is null and statut = 'annulee'));
select banc_qui('eA1'); set role authenticated;
select banc_t('119 suppression du match d''origine possible', banc_ok(format('delete from matchs_equipe where id = %L', u('m3'))));
select banc_t('119b suppression du match qui porte une alerte possible', banc_ok(format('delete from matchs_equipe where id = %L', u('m1'))));
reset role;
select banc_t('120 alerte et sanction gardées, match vidé', (select count(*) = 1 from alertes_discipline_traitees where match_id is null) and (select origine_match_id is null and origine_nature = 'rouge' from sanctions_discipline where id = sid('pA1')));
select banc_t('121 saison : 30/06 et 01/07', discipline_saison('2027-06-30') = '2026-2027' and discipline_saison('2027-07-01') = '2027-2028');

-- ---------------------------------------------------------------- Bloc 2b : quelle feuille compte
-- Équipe à part (ccT) et sanction fictive (jamais enregistrée) : 20 matchs depuis J-60, joueur pT.
reset role;
insert into club_categories (id, club_id, nom, educateur_id, categorie_id) values (u('ccT'),u('cA'),'U17',u('eA1'),null);
insert into matchs_equipe (id, educateur_id, club_categorie_id, date, competition, score_nous, score_eux)
select u('t'||i), u('eA1'), u('ccT'), current_date - 50 + i, 'Championnat', 1, 0 from generate_series(1, 10) i;
-- t1 : feuille complète (6 avec minutes), pT absent → purge
insert into stats_match (match_id, joueur_id, minutes) select u('t1'), u('g'||i), 70 from generate_series(1, 6) i;
-- t2 : seulement les buteurs, sans minutes → sans feuille
insert into stats_match (match_id, joueur_id, minutes, buts) select u('t2'), u('g'||i), 0, 1 from generate_series(1, 4) i;
-- t3 : 3 avec minutes et 7 notés sans minutes → sans feuille (cas réel du 14/11)
insert into stats_match (match_id, joueur_id, minutes) select u('t3'), u('g'||i), 60 from generate_series(1, 3) i;
insert into stats_match (match_id, joueur_id, minutes, passes_dec) select u('t3'), u('h'||i), 0, 1 from generate_series(1, 7) i;
-- t4 : 13 avec minutes et un buteur oublié sans minutes → feuille complète, purge (cas réel du 07/11)
insert into stats_match (match_id, joueur_id, minutes) select u('t4'), u('g'||i), 60 from generate_series(1, 13) i;
insert into stats_match (match_id, joueur_id, minutes, buts) values (u('t4'), u('h1'), 0, 1);
-- t5 : feuille complète, pT inscrit à 0 minute sans rien (remplaçant non entré) → présent, ne purge pas
insert into stats_match (match_id, joueur_id, minutes) select u('t5'), u('g'||i), 60 from generate_series(1, 6) i;
insert into stats_match (match_id, joueur_id, minutes) values (u('t5'), u('pT'), 0);
-- t6 : feuille complète sans pT, mais pT dans l'ancienne copie → présent, ne purge pas
insert into stats_match (match_id, joueur_id, minutes) select u('t6'), u('g'||i), 60 from generate_series(1, 6) i;
insert into stats_match_joueur (joueur_id, match_id) values (u('pT'), u('t6'));
-- t7 : rien dans la vraie feuille, 14 lignes dans l'ancienne copie → sans feuille (l'ancienne règle purgeait)
insert into stats_match_joueur (joueur_id, match_id) select u('g'||i), u('t7') from generate_series(1, 14) i;
-- t8 : 4 joueurs seulement avec minutes → sans feuille (sous le seuil de 5)
insert into stats_match (match_id, joueur_id, minutes) select u('t8'), u('g'||i), 60 from generate_series(1, 4) i;
-- t9 : feuille complète, pT a joué → ne purge pas
insert into stats_match (match_id, joueur_id, minutes) select u('t9'), u('g'||i), 60 from generate_series(1, 6) i;
insert into stats_match (match_id, joueur_id, minutes) values (u('t9'), u('pT'), 45);
-- t10 : exactement 5 avec minutes et 5 buteurs sans minutes → feuille complète (égalité), purge
insert into stats_match (match_id, joueur_id, minutes) select u('t10'), u('g'||i), 60 from generate_series(1, 5) i;
insert into stats_match (match_id, joueur_id, minutes, buts) select u('t10'), u('h'||i), 0, 1 from generate_series(1, 5) i;

create function banc_etat(p_correction integer default 0) returns table (purges int, restants int, sans_feuille int, a_preciser int, suspendu boolean)
language sql as $$
  select e.matchs_purges, e.matchs_restants, e.matchs_sans_feuille, e.matchs_a_preciser, e.suspendu
    from public.discipline_etat_ligne(jsonb_populate_record(null::public.sanctions_discipline, jsonb_build_object(
      'equipe_joueur_id', u('pT'), 'club_categorie_id', u('ccT'), 'educateur_id', u('eA1'), 'statut', 'active',
      'date_effet', current_date - 60, 'nb_matchs_fermes', 20, 'correction_matchs', p_correction)), current_date) e $$;

select banc_t('2b-01 purgent : t1, t4, t10 (3 matchs)', (select purges = 3 from banc_etat()));
select banc_t('2b-02 sans feuille : t2, t3, t7, t8 (4 matchs)', (select sans_feuille = 4 from banc_etat()));
select banc_t('2b-03 reste 20 - 3 = 17, suspendu', (select restants = 17 and suspendu from banc_etat()));
select banc_t('2b-04 correction toujours prise en compte (reste 15)', (select restants = 15 from banc_etat(2)));
select banc_t('2b-05 aucun « à préciser » (tous en championnat)', (select a_preciser = 0 from banc_etat()));
-- Fausses lignes dans l'ancienne copie (modifiable par tout connecté) : ne créent jamais de purge.
insert into stats_match_joueur (joueur_id, match_id) select u('x'||i), u('t2') from generate_series(1, 14) i;
select banc_t('2b-06 fausse copie sur une liste de buteurs : toujours 3 purges', (select purges = 3 and sans_feuille = 4 from banc_etat()));
delete from stats_match_joueur where match_id = u('t6');
select banc_t('2b-07 effacer pT de l''ancienne copie : t6 purge alors (vraie feuille sans lui)', (select purges = 4 from banc_etat()));
-- La feuille se complète plus tard : t8 devient complète, la purge suit toute seule.
insert into stats_match (match_id, joueur_id, minutes) values (u('t8'), u('g5'), 60);
select banc_t('2b-08 t8 complétée à 5 joueurs : purge, plus que 3 sans feuille', (select purges = 5 and sans_feuille = 3 from banc_etat()));
-- L'éducateur retire la feuille d'un match (suppression des lignes) : le match redevient « sans feuille ».
delete from stats_match where match_id = u('t1');
select banc_t('2b-09 feuille effacée : le match ne purge plus', (select purges = 4 and sans_feuille = 4 from banc_etat()));
select banc_t('2b-10 la fonction interne reste fermée aux comptes connectés', not has_function_privilege('authenticated', 'public.discipline_etat_ligne(public.sanctions_discipline, date)', 'execute')
  and not has_function_privilege('anon', 'public.discipline_etat_ligne(public.sanctions_discipline, date)', 'execute'));

-- ---------------------------------------------------------------- Résultat
reset role;
\o
\pset format unaligned
\pset tuples_only on
select 'KO : ' || nom from banc_r where not ok order by t;
select 'SCORE ' || count(*) filter (where ok) || '/' || count(*) from banc_r;
