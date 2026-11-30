-- Banc discipline : décision réservée au club : faux comptes, deux clubs, chaque droit et chaque refus vérifiés.
-- Lancé par run.sh après setup.sql et supabase_discipline_bloc1.sql.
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
insert into convocations (id, match_id, club_id, educateur_id) values
  (u('cvA13'),u('m8'),u('cA'),u('eA1')),(u('cvA15'),null,u('cA'),u('eA2')),(u('cvA15b'),null,u('cA'),u('eA2')),(u('cvB'),null,u('cB'),u('eB'));

-- ---------------------------------------------------------------- Décision réservée au club
reset role; select banc_qui('eA1'); set role authenticated;
select banc_t('D1 refus : éducateur de club saisit une sanction', banc_echoue($$insert into sanctions_discipline (equipe_joueur_id, motif, date_decision, nb_matchs_fermes) values (u('pA1'),'autre',current_date,1)$$));
select banc_t('D2 refus : éducateur de club traite une alerte (pas de sanction)', banc_echoue($$insert into alertes_discipline_traitees (equipe_joueur_id, nature, match_id) values (u('pA1'),'rouge',u('m3'))$$));
reset role; select banc_qui('presA'); set role authenticated;
select banc_t('D3 président saisit une sanction', banc_ok($$insert into sanctions_discipline (equipe_joueur_id, motif, date_decision, nb_matchs_fermes) values (u('pA1'),'autre',current_date,2)$$));
select banc_t('D4 président écrit la précision interne', banc_ok(format($$insert into sanctions_discipline_interne (sanction_id, precision_interne) values (%L,'precision')$$, sid('pA1'))));
select banc_t('D5 président traite une alerte', banc_ok($$insert into alertes_discipline_traitees (equipe_joueur_id, nature, match_id) values (u('pA2'),'rouge',u('m1'))$$));
reset role; select banc_qui('cA'); set role authenticated;
select banc_t('D6 compte club saisit une sanction', banc_ok($$insert into sanctions_discipline (equipe_joueur_id, motif, date_decision, nb_matchs_fermes) values (u('pA3'),'autre',current_date,1)$$));
reset role; select banc_qui('eA1'); set role authenticated;
select banc_t('D7 éducateur de club voit toujours la sanction', banc_nb(format('select 1 from sanctions_discipline where id = %L', sid('pA1'))) = 1);
select banc_ok(format($$update sanctions_discipline set correction_matchs = 1, correction_motif = 'test' where id = %L$$, sid('pA1')));
select banc_t('D8 modification par l''éducateur de club sans effet', (select coalesce(correction_matchs,0) = 0 from sanctions_discipline where id = sid('pA1')));
select banc_t('D9 refus : précision interne par l''éducateur de club', banc_echoue(format($$insert into sanctions_discipline_interne (sanction_id, precision_interne) values (%L,'x')$$, sid('pA3'))));
select banc_ok(format($$update sanctions_discipline set statut = 'annulee', annulation_motif = 'test' where id = %L$$, sid('pA1')));
select banc_t('D10 annulation par l''éducateur de club sans effet', (select statut = 'active' from sanctions_discipline where id = sid('pA1')));
reset role; select banc_qui('presA'); set role authenticated;
select banc_ok(format($$update sanctions_discipline set correction_matchs = 1, correction_motif = 'purgé ailleurs' where id = %L$$, sid('pA1')));
select banc_t('D11 président corrige le compteur', (select correction_matchs = 1 from sanctions_discipline where id = sid('pA1')));
reset role; select banc_qui('eInd'); set role authenticated;
select banc_t('D12 éducateur sans club saisit toujours sur son joueur', banc_ok($$insert into sanctions_discipline (equipe_joueur_id, motif, date_decision, nb_matchs_fermes) values (u('pI1'),'autre',current_date,1)$$));
select banc_t('D13 éducateur sans club traite une alerte', banc_ok($$insert into alertes_discipline_traitees (equipe_joueur_id, nature, match_id) values (u('pI1'),'rouge',u('mI'))$$));
select banc_t('D14 refus : éducateur sans club sur un joueur d''un club', banc_echoue($$insert into sanctions_discipline (equipe_joueur_id, motif, date_decision, nb_matchs_fermes) values (u('pA1'),'autre',current_date,1)$$));
reset role; select banc_qui('eB'); set role authenticated;
select banc_t('D15 refus : éducateur de l''autre club', banc_echoue($$insert into sanctions_discipline (equipe_joueur_id, motif, date_decision, nb_matchs_fermes) values (u('pA2'),'autre',current_date,1)$$));
reset role; select banc_qui('dsA'); set role authenticated;
select banc_t('D16 refus : directeur sportif', banc_echoue($$insert into sanctions_discipline (equipe_joueur_id, motif, date_decision, nb_matchs_fermes) values (u('pA2'),'autre',current_date,1)$$));
reset role; select banc_qui('jA'); set role authenticated;
select banc_t('D17 refus : le joueur', banc_echoue($$insert into sanctions_discipline (equipe_joueur_id, motif, date_decision, nb_matchs_fermes) values (u('pA1'),'autre',current_date,1)$$));
reset role; select banc_qui(null); set role anon;
select banc_t('D18 refus : anonyme', banc_echoue($$insert into sanctions_discipline (equipe_joueur_id, motif, date_decision, nb_matchs_fermes) values (u('pA1'),'autre',current_date,1)$$) and not has_function_privilege('anon','public.secu_discipline_decision(uuid, uuid)','execute'));

-- ---------------------------------------------------------------- Résultat
reset role;
\o
\pset format unaligned
\pset tuples_only on
select 'KO : ' || nom from banc_r where not ok order by t;
select 'SCORE ' || count(*) filter (where ok) || '/' || count(*) from banc_r;
