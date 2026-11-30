-- Banc discipline bloc 8 : charte, validations, écarts internes.
-- Faux comptes, deux clubs, un éducateur sans club ; chaque droit et chaque refus vérifiés.
-- Lancé par run_8.sh après setup.sql, les blocs 1 et 2b, puis supabase_discipline_bloc8.sql.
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
create function s0() returns text language sql stable as $$ select discipline_saison(current_date) $$;
create function s1() returns text language sql stable as $$ select discipline_saison((current_date + interval '1 year')::date) $$;
-- Identifiant d'une charte : propriétaire, saison (0 = en cours, 1 = suivante), version
create function cid(p text, s int, v int) returns uuid language sql security definer as $$
  select id from public.chartes_discipline where coalesce(club_id, educateur_id) = u(p) and saison = case s when 0 then s0() else s1() end and version = v $$;
create function eid(p_ej text) returns uuid language sql security definer as $$ select id from public.ecarts_internes where equipe_joueur_id = u(p_ej) order by created_at desc limit 1 $$;
grant execute on function u(text), banc_t(text, boolean), banc_qui(text), banc_ok(text), banc_echoue(text), banc_nb(text), s0(), s1(), cid(text, int, int), eid(text) to anon, authenticated;

-- ---------------------------------------------------------------- Données
insert into profiles (id, plan) select u(n), p from (values
  ('cA','club'),('cB','club'),('eA1','educateur'),('eA2','educateur'),('eOld','educateur'),('presA','staff'),('dsA','staff'),
  ('ecoleA','staff'),('secA','staff'),('tresA','staff'),('kineA','staff'),('jA','joueur'),('parA','parent'),('parX','parent'),
  ('jA2','joueur'),('parA2','parent'),('jM','joueur'),('jY','joueur'),('parY','parent'),('eB','educateur'),('jB','joueur'),
  ('parB','parent'),('eInd','educateur'),('jI','joueur'),('parI','parent'),('jI2','joueur')) v(n,p);
insert into club_educateurs (club_id, educateur_id, statut) values
  (u('cA'),u('eA1'),'accepte'),(u('cA'),u('eA2'),'accepte'),(u('cA'),u('eOld'),'refuse'),(u('cB'),u('eB'),'accepte');
insert into staff_club (club_id, user_id, role) values
  (u('cA'),u('presA'),'president'),(u('cA'),u('dsA'),'directeur_sportif'),(u('cA'),u('ecoleA'),'responsable_ecole_foot'),
  (u('cA'),u('secA'),'secretaire'),(u('cA'),u('tresA'),'tresorier'),(u('cA'),u('kineA'),'kine');
insert into categories (id, club_id, nom, nom_cle) values
  (u('catA13'),u('cA'),'U13','U13'),(u('catAS'),u('cA'),'Seniors','SENIORS'),(u('catB13'),u('cB'),'U13','U13');
insert into club_categories (id, club_id, nom, educateur_id, categorie_id) values
  (u('ccA13'),u('cA'),'U13',u('eA1'),u('catA13')),(u('ccA13b'),u('cA'),'U13',u('eOld'),u('catA13')),
  (u('ccAS'),u('cA'),'Seniors',u('eA2'),u('catAS')),(u('ccB13'),u('cB'),'U13',u('eB'),u('catB13'));
insert into equipe_joueurs (id, educateur_id, prenom, nom, club_categorie_id, categorie_id, joueur_id, categorie, date_naissance) values
  (u('pA1'),u('eA1'),'Paul','Alpha',u('ccA13'),u('catA13'),u('jA'),'U13',(current_date - interval '12 years')::date),
  (u('pA2'),u('eA1'),'Jean','Beta',u('ccA13'),u('catA13'),null,'U13',null),
  (u('pA3'),u('eA1'),'Luc','Gamma',u('ccA13'),u('catA13'),null,'U13',null),
  (u('pA4'),u('eOld'),'Marc','Delta',u('ccA13b'),u('catA13'),null,'U13',null),
  (u('pS1'),u('eA2'),'Max','Majeur',u('ccAS'),u('catAS'),null,'Seniors',null),
  (u('pS2'),u('eA2'),'Yan','Jeune',u('ccAS'),u('catAS'),null,'Seniors',(current_date - interval '17 years')::date),
  (u('pS3'),u('eA2'),'Pile','Dixhuit',u('ccAS'),u('catAS'),null,'Seniors',(current_date - interval '18 years')::date),
  (u('pB1'),u('eB'),'Hugo','Zeta',u('ccB13'),u('catB13'),null,'U13',null),
  (u('pI1'),u('eInd'),'Theo','Eta',null,null,u('jI'),'U11',null),
  (u('pI2'),u('eInd'),'Ivan','Theta',null,null,null,'Seniors',null);
insert into affiliations (educateur_id, joueur_id, statut, equipe_joueur_id) values
  (u('eA1'),u('jA'),'accepte',u('pA1')),(u('eA1'),u('jA2'),'accepte',u('pA2')),(u('eA2'),u('jM'),'accepte',u('pS1')),
  (u('eA2'),u('jY'),'accepte',u('pS2')),(u('eB'),u('jB'),'accepte',u('pB1')),(u('eInd'),u('jI2'),'accepte',u('pI2'));
insert into parents_acces (joueur_id, parent_id, statut) values
  (u('jA'),u('parA'),'accepte'),(u('jA'),u('parX'),'en_attente'),(u('jA2'),u('parA2'),'accepte'),(u('jY'),u('parY'),'accepte'),
  (u('jB'),u('parB'),'accepte'),(u('jI'),u('parI'),'accepte');

-- ================================================================ CHARTES
reset role; select banc_qui('cA'); set role authenticated;
select banc_t('C01 compte club crée un brouillon', banc_ok($$insert into chartes_discipline (club_id, titre) values (u('cA'),'Charte')$$));
reset role;
select banc_t('C02 contexte rempli par la base (version 1, saison, auteur, brouillon)', (select version = 1 and saison = s0() and educateur_id is null and cree_par = u('cA') and statut = 'brouillon' and publiee_le is null from chartes_discipline where id = cid('cA',0,1)));
select banc_qui('cA'); set role authenticated;
select banc_t('C03 compte club sans club_id : rattachée à son club (version 2)', banc_ok($$insert into chartes_discipline (titre) values ('Sans club_id')$$));
select banc_t('C03 compte club sans club_id : rattachée à son club (version 2) (contrôle)', (select club_id = u('cA') and educateur_id is null from chartes_discipline where id = cid('cA',0,2)));
reset role; select banc_qui('presA'); set role authenticated;
select banc_t('C04 président crée la version 3', banc_ok($$insert into chartes_discipline (club_id, titre, texte) values (u('cA'),'Charte','Texte v3')$$) and cid('cA',0,3) is not null);
select banc_t('C05 refus : président pour un autre club', banc_echoue($$insert into chartes_discipline (club_id, texte) values (u('cB'),'x')$$));
reset role; select banc_qui('eA1'); set role authenticated;
select banc_t('C06 refus : éducateur du club écrit la charte du club', banc_echoue($$insert into chartes_discipline (club_id, texte) values (u('cA'),'x')$$));
reset role; select banc_qui('dsA'); set role authenticated;
select banc_t('C07 refus : directeur sportif', banc_echoue($$insert into chartes_discipline (club_id, texte) values (u('cA'),'x')$$));
reset role; select banc_qui('secA'); set role authenticated;
select banc_t('C08 refus : secrétaire', banc_echoue($$insert into chartes_discipline (club_id, texte) values (u('cA'),'x')$$));
reset role; select banc_qui('jA'); set role authenticated;
select banc_t('C09 refus : joueur', banc_echoue($$insert into chartes_discipline (club_id, texte) values (u('cA'),'x')$$));
reset role; select banc_qui('parA'); set role authenticated;
select banc_t('C10 refus : parent', banc_echoue($$insert into chartes_discipline (club_id, texte) values (u('cA'),'x')$$));
reset role; select banc_qui('cA'); set role authenticated;
select banc_t('C11 refus : saison passée', banc_echoue($$insert into chartes_discipline (club_id, saison) values (u('cA'),'2020-2021')$$));
select banc_t('C12 refus : saison dans deux ans', banc_echoue(format('insert into chartes_discipline (club_id, saison) values (%L, %L)', u('cA'), discipline_saison((current_date + interval '2 years')::date))));
select banc_t('C13 saison suivante permise (version 1 de la saison suivante)', banc_ok($$insert into chartes_discipline (club_id, saison, titre) values (u('cA'), s1(), 'Prochaine')$$) and cid('cA',1,1) is not null);
select banc_t('C14 refus : créer directement « remplacée »', banc_echoue($$insert into chartes_discipline (club_id, statut, texte) values (u('cA'),'remplacee','x')$$));
select banc_t('C15 refus : forcer la version', banc_echoue($$insert into chartes_discipline (club_id, version) values (u('cA'),50)$$));
select banc_t('C16 refus : forcer l''auteur', banc_echoue($$insert into chartes_discipline (club_id, cree_par) values (u('cA'),u('presA'))$$));
select banc_t('C17 refus : forcer la date de publication', banc_echoue($$insert into chartes_discipline (club_id, publiee_le) values (u('cA'),now())$$));
reset role; select banc_qui(null); set role anon;
select banc_t('C18 refus : anonyme (écriture et lecture)', banc_echoue($$insert into chartes_discipline (texte) values ('x')$$) and banc_echoue($$select 1 from chartes_discipline$$));
reset role; select banc_qui('eInd'); set role authenticated;
select banc_t('C19 éducateur sans club crée sa charte', banc_ok($$insert into chartes_discipline (titre, texte) values ('Charte équipe','Charte eInd')$$));
select banc_t('C19 éducateur sans club crée sa charte (contrôle)', (select club_id is null and educateur_id = u('eInd') from chartes_discipline where id = cid('eInd',0,1)));
select banc_t('C20 refus : éducateur sans club écrit pour le club A', banc_echoue($$insert into chartes_discipline (club_id, texte) values (u('cA'),'x')$$));
reset role; select banc_qui('jI'); set role authenticated;
select banc_t('C21 refus : forcer educateur_id (charte au nom d''un autre)', banc_echoue($$insert into chartes_discipline (educateur_id, texte) values (u('eInd'),'x')$$));

-- Lecture des brouillons
reset role; select banc_qui('eA1'); set role authenticated;
select banc_t('C22 éducateur du club : aucun brouillon visible', banc_nb('select 1 from chartes_discipline') = 0);
reset role; select banc_qui('jA'); set role authenticated;
select banc_t('C23 joueur : aucun brouillon visible', banc_nb('select 1 from chartes_discipline') = 0);
reset role; select banc_qui('dsA'); set role authenticated;
select banc_t('C24 directeur sportif : aucun brouillon visible', banc_nb('select 1 from chartes_discipline') = 0);
reset role; select banc_qui('presA'); set role authenticated;
select banc_t('C25 président : les 4 brouillons du club, pas celui de l''éducateur sans club', banc_nb('select 1 from chartes_discipline') = 4);
reset role; select banc_qui('cA'); set role authenticated;
select banc_t('C26 compte club : 4 brouillons', banc_nb('select 1 from chartes_discipline') = 4);
reset role; select banc_qui('eInd'); set role authenticated;
select banc_t('C27 éducateur sans club : son seul brouillon', banc_nb('select 1 from chartes_discipline') = 1);

-- Publication
reset role; select banc_qui('cA'); set role authenticated;
select banc_t('C28 brouillon modifiable', banc_ok(format('update chartes_discipline set texte = %L where id = %L', 'Texte v1', cid('cA',0,1))));
select banc_t('C28 brouillon modifiable (contrôle)', (select texte = 'Texte v1' from chartes_discipline where id = cid('cA',0,1)));
select banc_t('C29 refus : publier une charte vide', banc_echoue(format('update chartes_discipline set statut = %L where id = %L', 'publiee', cid('cA',0,2))));
select banc_t('C30 publication de la version 1 (date et auteur signés)', banc_ok(format('update chartes_discipline set statut = %L where id = %L', 'publiee', cid('cA',0,1))));
reset role;
select banc_t('C31 publiée : date et auteur remplis', (select statut = 'publiee' and publiee_le is not null and publiee_par = u('cA') from chartes_discipline where id = cid('cA',0,1)));
select banc_qui('cA'); set role authenticated;
select banc_t('C32 refus : modifier le texte d''une charte publiée', banc_echoue(format('update chartes_discipline set texte = %L where id = %L', 'Autre', cid('cA',0,1))));
select banc_t('C33 refus : repasser une charte publiée en brouillon', banc_echoue(format('update chartes_discipline set statut = %L where id = %L', 'brouillon', cid('cA',0,1))));
select banc_t('C34 refus : changer la saison (droit de colonne)', banc_echoue(format('update chartes_discipline set saison = %L where id = %L', s1(), cid('cA',0,1))));
select banc_t('C35 refus : changer la version (droit de colonne)', banc_echoue(format('update chartes_discipline set version = 9 where id = %L', cid('cA',0,1))));
select banc_ok(format('delete from chartes_discipline where id = %L', cid('cA',0,1)));
reset role;
select banc_t('C36 refus : supprimer une charte publiée (toujours là)', cid('cA',0,1) is not null);

-- Qui lit la charte publiée du club A
select banc_qui('eA1'); set role authenticated;
select banc_t('C37 éducateur U13 lit la charte publiée', banc_nb('select 1 from chartes_discipline where statut = ''publiee''') = 1 and banc_nb('select 1 from chartes_discipline') = 1);
reset role; select banc_qui('eA2'); set role authenticated;
select banc_t('C38 autre éducateur du club lit', banc_nb('select 1 from chartes_discipline') = 1);
reset role; select banc_qui('dsA'); set role authenticated;
select banc_t('C39 directeur sportif lit', banc_nb('select 1 from chartes_discipline') = 1);
reset role; select banc_qui('secA'); set role authenticated;
select banc_t('C40 secrétaire lit', banc_nb('select 1 from chartes_discipline') = 1);
reset role; select banc_qui('kineA'); set role authenticated;
select banc_t('C41 autre membre du staff lit', banc_nb('select 1 from chartes_discipline') = 1);
reset role; select banc_qui('jA'); set role authenticated;
select banc_t('C42 joueur lit', banc_nb('select 1 from chartes_discipline') = 1);
reset role; select banc_qui('parA'); set role authenticated;
select banc_t('C43 parent lit', banc_nb('select 1 from chartes_discipline') = 1);
reset role; select banc_qui('jA2'); set role authenticated;
select banc_t('C44 coéquipier lit', banc_nb('select 1 from chartes_discipline') = 1);
reset role; select banc_qui('jM'); set role authenticated;
select banc_t('C45 joueur d''une autre équipe du club lit', banc_nb('select 1 from chartes_discipline') = 1);
reset role; select banc_qui('parY'); set role authenticated;
select banc_t('C46 parent d''un joueur Seniors lit', banc_nb('select 1 from chartes_discipline') = 1);
reset role; select banc_qui('eOld'); set role authenticated;
select banc_t('C47 refus : éducateur parti du club', banc_nb('select 1 from chartes_discipline') = 0);
reset role; select banc_qui('eB'); set role authenticated;
select banc_t('C48 refus : éducateur de l''autre club', banc_nb('select 1 from chartes_discipline') = 0);
reset role; select banc_qui('jB'); set role authenticated;
select banc_t('C49 refus : joueur de l''autre club', banc_nb('select 1 from chartes_discipline') = 0);
reset role; select banc_qui('parB'); set role authenticated;
select banc_t('C50 refus : parent de l''autre club', banc_nb('select 1 from chartes_discipline') = 0);
reset role; select banc_qui('jI'); set role authenticated;
select banc_t('C51 refus : joueur de l''éducateur sans club', banc_nb('select 1 from chartes_discipline') = 0);
reset role; select banc_qui('parX'); set role authenticated;
select banc_t('C52 refus : parent en attente', banc_nb('select 1 from chartes_discipline') = 0);
reset role; select banc_qui('eInd'); set role authenticated;
select banc_t('C53 refus : éducateur sans club ne lit pas la charte du club A', banc_nb('select 1 from chartes_discipline where club_id is not null') = 0);

-- Nouvelle version, remplacement, suppression d'un brouillon
reset role; select banc_qui('presA'); set role authenticated;
select banc_t('C54 président publie la version 3', banc_ok(format('update chartes_discipline set statut = %L where id = %L', 'publiee', cid('cA',0,3))));
reset role;
select banc_t('C55 la version 1 est remplacée automatiquement, une seule en vigueur', (select statut = 'remplacee' and texte = 'Texte v1' from chartes_discipline where id = cid('cA',0,1)) and (select count(*) = 1 from chartes_discipline where club_id = u('cA') and saison = s0() and statut = 'publiee'));
select banc_qui('cA'); set role authenticated;
select banc_t('C56 refus : retirer une charte remplacée', banc_echoue(format('update chartes_discipline set statut = %L where id = %L', 'retiree', cid('cA',0,1))));
select banc_t('C57 refus : republier une charte remplacée', banc_echoue(format('update chartes_discipline set statut = %L where id = %L', 'publiee', cid('cA',0,1))));
select banc_t('C58 refus : modifier la version 3 publiée', banc_echoue(format('update chartes_discipline set titre = %L where id = %L', 'Autre', cid('cA',0,3))));
select banc_t('C59 suppression d''un brouillon', banc_ok(format('delete from chartes_discipline where id = %L', cid('cA',0,2))) and cid('cA',0,2) is null);
reset role; select banc_qui('eA1'); set role authenticated;
select banc_ok(format('delete from chartes_discipline where id = %L', cid('cA',1,1)));
select banc_ok(format('update chartes_discipline set texte = %L where id = %L', 'pirate', cid('cA',1,1)));
reset role;
select banc_t('C60 refus : un éducateur ne supprime ni ne modifie un brouillon du club', (select texte = '' from chartes_discipline where id = cid('cA',1,1)));
select banc_qui('eInd'); set role authenticated;
select banc_t('C61 éducateur sans club publie sa charte', banc_ok(format('update chartes_discipline set statut = %L where id = %L', 'publiee', cid('eInd',0,1))));
reset role; select banc_qui('eA1'); set role authenticated;
select banc_ok(format('update chartes_discipline set statut = %L where id = %L', 'retiree', cid('eInd',0,1)));
reset role;
select banc_t('C62 refus : un autre éducateur ne retire pas la charte de l''éducateur sans club', (select statut = 'publiee' from chartes_discipline where id = cid('eInd',0,1)));
select banc_qui('jI'); set role authenticated;
select banc_t('C63 joueur de l''éducateur sans club lit sa charte', banc_nb('select 1 from chartes_discipline') = 1);
reset role; select banc_qui('parI'); set role authenticated;
select banc_t('C64 son parent lit', banc_nb('select 1 from chartes_discipline') = 1);
reset role; select banc_qui('jI2'); set role authenticated;
select banc_t('C65 joueur affilié de l''éducateur sans club lit', banc_nb('select 1 from chartes_discipline') = 1);
reset role; select banc_qui('jA'); set role authenticated;
select banc_t('C66 refus : joueur du club A ne lit pas la charte de l''éducateur sans club', banc_nb('select 1 from chartes_discipline where club_id is null') = 0);
reset role; select banc_qui('cA'); set role authenticated;
select banc_t('C67 refus : le club A ne lit pas la charte de l''éducateur sans club', banc_nb('select 1 from chartes_discipline where club_id is null') = 0);

-- ================================================================ VALIDATIONS (charte en vigueur du club A : version 3)
reset role; select banc_qui('jA'); set role authenticated;
select banc_t('V01 joueur mineur valide : enregistré comme « lu »', banc_ok(format('insert into validations_charte (charte_id, equipe_joueur_id, qui) values (%L, %L, %L)', cid('cA',0,3), u('pA1'), 'joueur')));
reset role;
select banc_t('V02 contexte rempli (portée lu, mineur, version 3, club, compte, auteur)', (select portee = 'lu' and joueur_mineur and version = 3 and saison = s0() and club_id = u('cA') and joueur_id = u('jA') and valide_par = u('jA') and joueur_nom = 'Paul Alpha' and educateur_id = u('eA1') from validations_charte where equipe_joueur_id = u('pA1') and qui = 'joueur'));
select banc_qui('parA'); set role authenticated;
select banc_t('V03 parent valide pour son enfant : validation', banc_ok(format('insert into validations_charte (charte_id, equipe_joueur_id, qui) values (%L, %L, %L)', cid('cA',0,3), u('pA1'), 'parent')));
select banc_t('V04 refus : parent pour un enfant qui n''est pas le sien', banc_echoue(format('insert into validations_charte (charte_id, equipe_joueur_id, qui) values (%L, %L, %L)', cid('cA',0,3), u('pA2'), 'parent')));
select banc_t('V05 refus : parent qui se déclare joueur', banc_echoue(format('insert into validations_charte (charte_id, equipe_joueur_id, qui) values (%L, %L, %L)', cid('cA',0,3), u('pA1'), 'joueur')));
reset role; select banc_qui('jA2'); set role authenticated;
select banc_t('V06 refus : coéquipier valide à la place d''un autre', banc_echoue(format('insert into validations_charte (charte_id, equipe_joueur_id, qui) values (%L, %L, %L)', cid('cA',0,3), u('pA1'), 'joueur')));
select banc_t('V07 refus : le joueur se déclare parent', banc_echoue(format('insert into validations_charte (charte_id, equipe_joueur_id, qui) values (%L, %L, %L)', cid('cA',0,3), u('pA2'), 'parent')));
reset role; select banc_qui('jA'); set role authenticated;
select banc_t('V08 refus : valider deux fois', banc_echoue(format('insert into validations_charte (charte_id, equipe_joueur_id, qui) values (%L, %L, %L)', cid('cA',0,3), u('pA1'), 'joueur')));
reset role; select banc_qui('parX'); set role authenticated;
select banc_t('V09 refus : parent en attente', banc_echoue(format('insert into validations_charte (charte_id, equipe_joueur_id, qui) values (%L, %L, %L)', cid('cA',0,3), u('pA1'), 'parent')));
reset role; select banc_qui('jM'); set role authenticated;
select banc_t('V10 joueur Seniors sans date de naissance : majeur, validation', banc_ok(format('insert into validations_charte (charte_id, equipe_joueur_id, qui) values (%L, %L, %L)', cid('cA',0,3), u('pS1'), 'joueur')));
reset role;
select banc_t('V11 contrôle : portée validation, non mineur', (select portee = 'validation' and not joueur_mineur from validations_charte where equipe_joueur_id = u('pS1')));
select banc_qui('jY'); set role authenticated;
select banc_t('V12 joueur Seniors de 17 ans (date connue) : « lu »', banc_ok(format('insert into validations_charte (charte_id, equipe_joueur_id, qui) values (%L, %L, %L)', cid('cA',0,3), u('pS2'), 'joueur')));
select banc_t('V12 joueur Seniors de 17 ans (date connue) : « lu » (contrôle)', (select portee = 'lu' from validations_charte where equipe_joueur_id = u('pS2')));
reset role; select banc_qui('parY'); set role authenticated;
select banc_t('V13 son parent valide', banc_ok(format('insert into validations_charte (charte_id, equipe_joueur_id, qui) values (%L, %L, %L)', cid('cA',0,3), u('pS2'), 'parent')));
reset role;
select banc_t('V14 majorité : 18 ans pile = majeur, 1 jour de moins = mineur, U13 sans date = mineur', not discipline_est_mineur(u('pS3'), current_date) and discipline_est_mineur(u('pS3'), current_date - 1) and discipline_est_mineur(u('pA2'), current_date) and discipline_est_mineur(gen_random_uuid(), current_date));
select banc_qui('eA1'); set role authenticated;
select banc_t('V15 éducateur coche « signée sur papier » (joueur sans compte)', banc_ok(format('insert into validations_charte (charte_id, equipe_joueur_id, qui) values (%L, %L, %L)', cid('cA',0,3), u('pA3'), 'papier')));
reset role; select banc_qui('presA'); set role authenticated;
select banc_t('V16 refus : deuxième « papier » pour le même joueur', banc_echoue(format('insert into validations_charte (charte_id, equipe_joueur_id, qui) values (%L, %L, %L)', cid('cA',0,3), u('pA3'), 'papier')));
reset role; select banc_qui('eA2'); set role authenticated;
select banc_t('V17 refus : « papier » par un éducateur d''une autre équipe', banc_echoue(format('insert into validations_charte (charte_id, equipe_joueur_id, qui) values (%L, %L, %L)', cid('cA',0,3), u('pA2'), 'papier')));
reset role; select banc_qui('dsA'); set role authenticated;
select banc_t('V18 refus : « papier » par le directeur sportif', banc_echoue(format('insert into validations_charte (charte_id, equipe_joueur_id, qui) values (%L, %L, %L)', cid('cA',0,3), u('pA2'), 'papier')));
reset role; select banc_qui('jA'); set role authenticated;
select banc_t('V19 refus : « papier » par le joueur', banc_echoue(format('insert into validations_charte (charte_id, equipe_joueur_id, qui) values (%L, %L, %L)', cid('cA',0,3), u('pA1'), 'papier')));
reset role; select banc_qui('cA'); set role authenticated;
select banc_t('V20 compte club coche « papier »', banc_ok(format('insert into validations_charte (charte_id, equipe_joueur_id, qui) values (%L, %L, %L)', cid('cA',0,3), u('pA2'), 'papier')));
reset role; select banc_qui('jB'); set role authenticated;
select banc_t('V21 refus : valider la charte d''un autre club', banc_echoue(format('insert into validations_charte (charte_id, equipe_joueur_id, qui) values (%L, %L, %L)', cid('cA',0,3), u('pB1'), 'joueur')));
reset role; select banc_qui('jM'); set role authenticated;
select banc_t('V22 refus : valider une version remplacée', banc_echoue(format('insert into validations_charte (charte_id, equipe_joueur_id, qui) values (%L, %L, %L)', cid('cA',0,1), u('pS1'), 'joueur')));
select banc_t('V23 refus : valider un brouillon', banc_echoue(format('insert into validations_charte (charte_id, equipe_joueur_id, qui) values (%L, %L, %L)', cid('cA',1,1), u('pS1'), 'joueur')));
reset role; select banc_qui('jY'); set role authenticated;
select banc_t('V24 refus : forcer la portée « validation » (droit de colonne)', banc_echoue(format('insert into validations_charte (charte_id, equipe_joueur_id, qui, portee) values (%L, %L, %L, %L)', cid('cA',0,3), u('pS2'), 'joueur', 'validation')));
select banc_t('V25 refus : forcer l''auteur', banc_echoue(format('insert into validations_charte (charte_id, equipe_joueur_id, qui, valide_par) values (%L, %L, %L, %L)', cid('cA',0,3), u('pS2'), 'parent', u('parY'))));
select banc_t('V26 refus : modifier une validation', banc_echoue($$update validations_charte set qui = 'parent'$$));
reset role; select banc_qui('eA1'); set role authenticated;
select banc_t('V27 refus : supprimer une validation', banc_echoue($$delete from validations_charte$$));
reset role; select banc_qui(null); set role anon;
select banc_t('V28 refus : anonyme (écriture et lecture)', banc_echoue(format('insert into validations_charte (charte_id, equipe_joueur_id, qui) values (%L, %L, %L)', cid('cA',0,3), u('pA1'), 'joueur')) and banc_echoue($$select 1 from validations_charte$$));
reset role; select banc_qui('jI'); set role authenticated;
select banc_t('V29 joueur U11 de l''éducateur sans club (lien direct) : « lu »', banc_ok(format('insert into validations_charte (charte_id, equipe_joueur_id, qui) values (%L, %L, %L)', cid('eInd',0,1), u('pI1'), 'joueur')));
select banc_t('V29 joueur U11 de l''éducateur sans club (lien direct) : « lu » (contrôle)', (select portee = 'lu' from validations_charte where equipe_joueur_id = u('pI1')));
select banc_t('V30 refus : joueur de l''éducateur sans club sur la charte du club A', banc_echoue(format('insert into validations_charte (charte_id, equipe_joueur_id, qui) values (%L, %L, %L)', cid('cA',0,3), u('pI1'), 'joueur')));
reset role; select banc_qui('parI'); set role authenticated;
select banc_t('V31 son parent valide', banc_ok(format('insert into validations_charte (charte_id, equipe_joueur_id, qui) values (%L, %L, %L)', cid('eInd',0,1), u('pI1'), 'parent')));
reset role; select banc_qui('jI2'); set role authenticated;
select banc_t('V32 joueur Seniors affilié à l''éducateur sans club : validation', banc_ok(format('insert into validations_charte (charte_id, equipe_joueur_id, qui) values (%L, %L, %L)', cid('eInd',0,1), u('pI2'), 'joueur')));
select banc_t('V32 joueur Seniors affilié à l''éducateur sans club : validation (contrôle)', (select portee = 'validation' from validations_charte where equipe_joueur_id = u('pI2')));
reset role; select banc_qui('eA1'); set role authenticated;
select banc_t('V33 refus : « papier » d''un éducateur du club sur un joueur de l''éducateur sans club', banc_echoue(format('insert into validations_charte (charte_id, equipe_joueur_id, qui) values (%L, %L, %L)', cid('eInd',0,1), u('pI2'), 'papier')));

-- Qui lit les validations (club A : pA1 x2, pA2 papier, pA3 papier, pS1, pS2 x2 = 7)
select banc_t('V34 éducateur U13 : ses 4 (pas les Seniors)', banc_nb('select 1 from validations_charte') = 4);
reset role; select banc_qui('eA2'); set role authenticated;
select banc_t('V35 éducateur Seniors : ses 3', banc_nb('select 1 from validations_charte') = 3);
reset role; select banc_qui('cA'); set role authenticated;
select banc_t('V36 compte club : les 7', banc_nb('select 1 from validations_charte') = 7);
reset role; select banc_qui('presA'); set role authenticated;
select banc_t('V37 président : les 7', banc_nb('select 1 from validations_charte') = 7);
reset role; select banc_qui('dsA'); set role authenticated;
select banc_t('V38 directeur sportif (couvre tout) : les 7', banc_nb('select 1 from validations_charte') = 7);
reset role; select banc_qui('ecoleA'); set role authenticated;
select banc_t('V39 responsable école de foot (U7 à U10) : 0', banc_nb('select 1 from validations_charte') = 0);
reset role; select banc_qui('secA'); set role authenticated;
select banc_t('V40 secrétaire : 0', banc_nb('select 1 from validations_charte') = 0);
reset role; select banc_qui('kineA'); set role authenticated;
select banc_t('V41 autre staff : 0', banc_nb('select 1 from validations_charte') = 0);
reset role; select banc_qui('jA'); set role authenticated;
select banc_t('V42 joueur : les 2 qui le concernent (la sienne, celle du parent)', banc_nb('select 1 from validations_charte') = 2);
reset role; select banc_qui('parA'); set role authenticated;
select banc_t('V43 parent : les 2 de son enfant', banc_nb('select 1 from validations_charte') = 2);
reset role; select banc_qui('jA2'); set role authenticated;
select banc_t('V44 coéquipier : seulement la sienne (papier du club)', banc_nb('select 1 from validations_charte') = 1);
reset role; select banc_qui('eB'); set role authenticated;
select banc_t('V45 éducateur de l''autre club : 0', banc_nb('select 1 from validations_charte') = 0);
reset role; select banc_qui('eOld'); set role authenticated;
select banc_t('V46 éducateur parti : 0', banc_nb('select 1 from validations_charte') = 0);
reset role; select banc_qui('eInd'); set role authenticated;
select banc_t('V47 éducateur sans club : ses 3', banc_nb('select 1 from validations_charte') = 3);

-- discipline_mes_chartes
reset role; select banc_qui('jA'); set role authenticated;
select banc_t('V48 joueur : 1 charte, lien joueur, mineur, « lu », validée par le parent', (select count(*) = 1 and bool_and(lien = 'joueur' and joueur_mineur and ma_portee = 'lu' and valide and lu_par_joueur and charte_id = cid('cA',0,3) and version = 3) from discipline_mes_chartes()));
reset role; select banc_qui('parA'); set role authenticated;
select banc_t('V49 parent : lien parent, sa validation', (select count(*) = 1 and bool_and(lien = 'parent' and ma_portee = 'validation' and valide and joueur_nom = 'Paul Alpha') from discipline_mes_chartes()));
reset role; select banc_qui('jA2'); set role authenticated;
select banc_t('V50 coéquipier : validée par le papier du club, rien de sa part', (select count(*) = 1 and bool_and(valide and ma_portee is null and not lu_par_joueur) from discipline_mes_chartes()));
reset role; select banc_qui('parA2'); set role authenticated;
select banc_t('V51 parent du coéquipier : 1 ligne', banc_nb('select 1 from discipline_mes_chartes()') = 1);
reset role; select banc_qui('jM'); set role authenticated;
select banc_t('V52 joueur majeur : sa validation compte', (select count(*) = 1 and bool_and(valide and not joueur_mineur and ma_portee = 'validation') from discipline_mes_chartes()));
reset role; select banc_qui('jB'); set role authenticated;
select banc_t('V53 joueur d''un club sans charte : 0', banc_nb('select 1 from discipline_mes_chartes()') = 0);
reset role; select banc_qui('eA1'); set role authenticated;
select banc_t('V54 éducateur (pas de la famille) : 0', banc_nb('select 1 from discipline_mes_chartes()') = 0);
reset role; select banc_qui('parI'); set role authenticated;
select banc_t('V55 parent chez l''éducateur sans club : sa charte', (select count(*) = 1 and bool_and(charte_id = cid('eInd',0,1) and valide) from discipline_mes_chartes()));
reset role; select banc_qui(null); set role anon;
select banc_t('V56 refus : anonyme (fonction)', banc_echoue($$select * from discipline_mes_chartes()$$));
reset role; select banc_qui('jA'); set role authenticated;
select banc_t('V57 refus : fonctions internes non appelables', banc_echoue($$select discipline_est_mineur(u('pA1'), current_date)$$) and banc_echoue($$select discipline_famille_de(u('pA1'), 'joueur')$$));
reset role; select banc_qui('cA'); set role authenticated;
select banc_ok(format('update chartes_discipline set texte = %L, statut = %L where id = %L', 'Saison prochaine', 'publiee', cid('cA',1,1)));
reset role; select banc_qui('jA'); set role authenticated;
select banc_t('V58 charte de la saison suivante publiée : 2 lignes', banc_nb('select 1 from discipline_mes_chartes()') = 2);
reset role; select banc_qui('cA'); set role authenticated;
select banc_t('V59 nouvelle version créée directement publiée', banc_ok($$insert into chartes_discipline (club_id, texte, statut) values (u('cA'),'Texte v4','publiee')$$));
reset role;
select banc_t('V60 version 3 remplacée, version 4 en vigueur', (select statut = 'remplacee' from chartes_discipline where id = cid('cA',0,3)) and (select statut = 'publiee' and version = 4 from chartes_discipline where id = cid('cA',0,4)));
select banc_qui('jA'); set role authenticated;
select banc_t('V61 la famille doit valider la nouvelle version', (select bool_and(not valide and ma_portee is null) from discipline_mes_chartes() where charte_id = cid('cA',0,4)) and banc_nb('select 1 from discipline_mes_chartes() where saison = s0()') = 1);
reset role; select banc_qui('cA'); set role authenticated;
select banc_t('V62 retrait de la version 4', banc_ok(format('update chartes_discipline set statut = %L where id = %L', 'retiree', cid('cA',0,4))));
reset role;
select banc_t('V63 retrait signé', (select retiree_le is not null and retiree_par = u('cA') from chartes_discipline where id = cid('cA',0,4)));
select banc_qui('jA'); set role authenticated;
select banc_t('V64 plus de charte en cours, celle de la saison suivante reste', banc_nb('select 1 from discipline_mes_chartes()') = 1 and banc_nb('select 1 from discipline_mes_chartes() where saison = s1()') = 1);
reset role; select banc_qui('cA'); set role authenticated;
select banc_t('V65 refus : republier une charte retirée', banc_echoue(format('update chartes_discipline set statut = %L where id = %L', 'publiee', cid('cA',0,4))));
reset role; select banc_qui('parA'); set role authenticated;
select banc_t('V66 refus : valider une charte retirée', banc_echoue(format('insert into validations_charte (charte_id, equipe_joueur_id, qui) values (%L, %L, %L)', cid('cA',0,4), u('pA1'), 'parent')));

-- ================================================================ ÉCARTS INTERNES
reset role; select banc_qui('eA1'); set role authenticated;
select banc_t('E01 éducateur U13 note un écart', banc_ok($$insert into ecarts_internes (equipe_joueur_id, date_ecart, type_ecart, consequence) values (u('pA1'), current_date - 1, 'retard', 'rappel_oral')$$));
reset role;
select banc_t('E02 contexte rempli (club, compte, nom, éducateur, saison, auteur, actif)', (select club_id = u('cA') and joueur_id = u('jA') and joueur_nom = 'Paul Alpha' and educateur_id = u('eA1') and categorie_cle = 'U13' and club_categorie_id = u('ccA13') and saison = discipline_saison(current_date - 1) and cree_par = u('eA1') and statut = 'actif' from ecarts_internes where id = eid('pA1')));
select banc_qui('eA1'); set role authenticated;
select banc_t('E03 commentaire staff ajouté', banc_ok(format('insert into ecarts_internes_commentaire (ecart_id, commentaire) values (%L, %L)', eid('pA1'), '  Troisième retard ce mois  ')));
reset role;
select banc_t('E04 commentaire nettoyé et signé', (select commentaire = 'Troisième retard ce mois' and modifie_par = u('eA1') from ecarts_internes_commentaire where ecart_id = eid('pA1')));
select banc_qui('eA1'); set role authenticated;
select banc_t('E05 refus : type hors liste', banc_echoue($$insert into ecarts_internes (equipe_joueur_id, type_ecart, consequence) values (u('pA2'), 'bagarre', 'rappel_oral')$$));
select banc_t('E06 refus : conséquence hors liste', banc_echoue($$insert into ecarts_internes (equipe_joueur_id, type_ecart, consequence) values (u('pA2'), 'retard', 'exclusion')$$));
select banc_t('E07 refus : date dans le futur', banc_echoue($$insert into ecarts_internes (equipe_joueur_id, date_ecart, type_ecart, consequence) values (u('pA2'), current_date + 1, 'retard', 'rappel_oral')$$));
select banc_t('E08 refus : forcer le club', banc_echoue($$insert into ecarts_internes (equipe_joueur_id, club_id, type_ecart, consequence) values (u('pA2'), u('cB'), 'retard', 'rappel_oral')$$));
select banc_t('E09 refus : forcer l''auteur', banc_echoue($$insert into ecarts_internes (equipe_joueur_id, cree_par, type_ecart, consequence) values (u('pA2'), u('presA'), 'retard', 'rappel_oral')$$));
select banc_t('E10 refus : créer un écart déjà annulé', banc_echoue($$insert into ecarts_internes (equipe_joueur_id, statut, type_ecart, consequence) values (u('pA2'), 'annule', 'retard', 'rappel_oral')$$));
select banc_t('E11 refus : sans ligne d''effectif', banc_echoue($$insert into ecarts_internes (type_ecart, consequence) values ('retard', 'rappel_oral')$$));
reset role; select banc_qui('eA2'); set role authenticated;
select banc_t('E12 refus : autre éducateur du même club', banc_echoue($$insert into ecarts_internes (equipe_joueur_id, type_ecart, consequence) values (u('pA1'), 'retard', 'rappel_oral')$$));
reset role; select banc_qui('cA'); set role authenticated;
select banc_t('E13 refus : compte club (lecture seulement, D7)', banc_echoue($$insert into ecarts_internes (equipe_joueur_id, type_ecart, consequence) values (u('pA1'), 'retard', 'rappel_oral')$$));
reset role; select banc_qui('presA'); set role authenticated;
select banc_t('E14 refus : président', banc_echoue($$insert into ecarts_internes (equipe_joueur_id, type_ecart, consequence) values (u('pA1'), 'retard', 'rappel_oral')$$));
reset role; select banc_qui('dsA'); set role authenticated;
select banc_t('E15 refus : directeur sportif', banc_echoue($$insert into ecarts_internes (equipe_joueur_id, type_ecart, consequence) values (u('pA1'), 'retard', 'rappel_oral')$$));
reset role; select banc_qui('jA'); set role authenticated;
select banc_t('E16 refus : joueur', banc_echoue($$insert into ecarts_internes (equipe_joueur_id, type_ecart, consequence) values (u('pA1'), 'retard', 'rappel_oral')$$));
reset role; select banc_qui('parA'); set role authenticated;
select banc_t('E17 refus : parent', banc_echoue($$insert into ecarts_internes (equipe_joueur_id, type_ecart, consequence) values (u('pA1'), 'retard', 'rappel_oral')$$));
reset role; select banc_qui('eOld'); set role authenticated;
select banc_t('E18 refus : éducateur parti du club', banc_echoue($$insert into ecarts_internes (equipe_joueur_id, type_ecart, consequence) values (u('pA4'), 'retard', 'rappel_oral')$$));
reset role; select banc_qui('eB'); set role authenticated;
select banc_t('E19 refus : éducateur de l''autre club', banc_echoue($$insert into ecarts_internes (equipe_joueur_id, type_ecart, consequence) values (u('pA1'), 'retard', 'rappel_oral')$$));
reset role; select banc_qui(null); set role anon;
select banc_t('E20 refus : anonyme (écriture, lecture, fonction)', banc_echoue($$insert into ecarts_internes (equipe_joueur_id, type_ecart, consequence) values (u('pA1'), 'retard', 'rappel_oral')$$) and banc_echoue($$select 1 from ecarts_internes$$) and banc_echoue($$select 1 from ecarts_internes_commentaire$$) and banc_echoue($$select * from discipline_mes_ecarts()$$));
reset role; select banc_qui('eInd'); set role authenticated;
select banc_t('E21 éducateur sans club note un écart sur son joueur', banc_ok($$insert into ecarts_internes (equipe_joueur_id, type_ecart, consequence) values (u('pI1'), 'absence_non_prevenue', 'echange_famille')$$));
reset role;
select banc_t('E22 sans club : club vide, compte du lien direct, date du jour', (select club_id is null and joueur_id = u('jI') and educateur_id = u('eInd') and date_ecart = current_date from ecarts_internes where id = eid('pI1')));
select banc_qui('eInd'); set role authenticated;
select banc_t('E23 refus : éducateur sans club sur un joueur du club A', banc_echoue($$insert into ecarts_internes (equipe_joueur_id, type_ecart, consequence) values (u('pA1'), 'retard', 'rappel_oral')$$));

-- Lecture de la table des écarts
reset role; select banc_qui('eA1'); set role authenticated;
select banc_t('E24 éducateur U13 : 1 écart (pas celui de l''éducateur sans club)', banc_nb('select 1 from ecarts_internes') = 1);
reset role; select banc_qui('cA'); set role authenticated;
select banc_t('E25 compte club : 1', banc_nb('select 1 from ecarts_internes') = 1);
reset role; select banc_qui('presA'); set role authenticated;
select banc_t('E26 président : 1', banc_nb('select 1 from ecarts_internes') = 1);
reset role; select banc_qui('dsA'); set role authenticated;
select banc_t('E27 directeur sportif (staff couvrant) : 1', banc_nb('select 1 from ecarts_internes') = 1);
reset role; select banc_qui('ecoleA'); set role authenticated;
select banc_t('E28 responsable école de foot (ne couvre pas U13) : 0', banc_nb('select 1 from ecarts_internes') = 0);
reset role; select banc_qui('secA'); set role authenticated;
select banc_t('E29 secrétaire : 0', banc_nb('select 1 from ecarts_internes') = 0);
reset role; select banc_qui('tresA'); set role authenticated;
select banc_t('E30 trésorier : 0', banc_nb('select 1 from ecarts_internes') = 0);
reset role; select banc_qui('kineA'); set role authenticated;
select banc_t('E31 autre staff : 0', banc_nb('select 1 from ecarts_internes') = 0);
reset role; select banc_qui('eA2'); set role authenticated;
select banc_t('E32 autre éducateur du club : 0', banc_nb('select 1 from ecarts_internes') = 0);
reset role; select banc_qui('jA'); set role authenticated;
select banc_t('E33 joueur : 0 dans la table (il passe par sa fonction)', banc_nb('select 1 from ecarts_internes') = 0);
reset role; select banc_qui('parA'); set role authenticated;
select banc_t('E34 parent : 0 dans la table', banc_nb('select 1 from ecarts_internes') = 0);
reset role; select banc_qui('eB'); set role authenticated;
select banc_t('E35 éducateur de l''autre club : 0', banc_nb('select 1 from ecarts_internes') = 0);
reset role; select banc_qui('eOld'); set role authenticated;
select banc_t('E36 éducateur parti : 0', banc_nb('select 1 from ecarts_internes') = 0);
reset role; select banc_qui('eInd'); set role authenticated;
select banc_t('E37 éducateur sans club : le sien seulement', banc_nb('select 1 from ecarts_internes') = 1 and banc_nb('select 1 from ecarts_internes where club_id is not null') = 0);

-- Commentaire staff
reset role; select banc_qui('eA1'); set role authenticated;
select banc_t('E38 éducateur U13 lit le commentaire', banc_nb('select 1 from ecarts_internes_commentaire') = 1);
reset role; select banc_qui('cA'); set role authenticated;
select banc_t('E39 compte club lit le commentaire', banc_nb('select 1 from ecarts_internes_commentaire') = 1);
reset role; select banc_qui('presA'); set role authenticated;
select banc_t('E40 président lit le commentaire', banc_nb('select 1 from ecarts_internes_commentaire') = 1);
reset role; select banc_qui('dsA'); set role authenticated;
select banc_t('E41 refus : staff couvrant ne lit pas le commentaire', banc_nb('select 1 from ecarts_internes_commentaire') = 0);
reset role; select banc_qui('jA'); set role authenticated;
select banc_t('E42 refus : joueur ne lit pas le commentaire', banc_nb('select 1 from ecarts_internes_commentaire') = 0);
reset role; select banc_qui('parA'); set role authenticated;
select banc_t('E43 refus : parent ne lit pas le commentaire', banc_nb('select 1 from ecarts_internes_commentaire') = 0);
reset role; select banc_qui('eA2'); set role authenticated;
select banc_t('E44 refus : autre éducateur ne lit pas le commentaire', banc_nb('select 1 from ecarts_internes_commentaire') = 0);
reset role; select banc_qui('secA'); set role authenticated;
select banc_t('E45 refus : secrétaire ne lit pas le commentaire', banc_nb('select 1 from ecarts_internes_commentaire') = 0);
reset role; select banc_qui('presA'); set role authenticated;
select banc_ok(format('update ecarts_internes_commentaire set commentaire = %L where ecart_id = %L', 'modifié', eid('pA1')));
reset role;
select banc_t('E46 refus : le président ne modifie pas le commentaire', (select commentaire = 'Troisième retard ce mois' from ecarts_internes_commentaire where ecart_id = eid('pA1')));
select banc_qui('dsA'); set role authenticated;
select banc_t('E47 refus : staff couvrant n''ajoute pas de commentaire', banc_echoue(format('insert into ecarts_internes_commentaire (ecart_id, commentaire) values (%L, %L)', eid('pI1'), 'x')));
reset role; select banc_qui('eInd'); set role authenticated;
select banc_t('E48 éducateur sans club commente son écart', banc_ok(format('insert into ecarts_internes_commentaire (ecart_id, commentaire) values (%L, %L)', eid('pI1'), 'Prévenir la maman')));
reset role; select banc_qui('eA1'); set role authenticated;
select banc_t('E49 refus : forcer la signature du commentaire', banc_echoue(format('update ecarts_internes_commentaire set modifie_par = %L where ecart_id = %L', u('presA'), eid('pA1'))));

-- Vue de la famille
reset role; select banc_qui('jA'); set role authenticated;
select banc_t('E50 joueur voit son écart : type et conséquence', (select count(*) = 1 and bool_and(type_ecart = 'retard' and consequence = 'rappel_oral' and joueur_nom = 'Paul Alpha') from discipline_mes_ecarts()));
reset role;
select banc_t('E51 la fonction famille ne renvoie ni commentaire, ni auteur, ni statut', (select pg_get_function_result('public.discipline_mes_ecarts()'::regprocedure) !~* '(comment|par|statut|annul|educateur)'));
select banc_qui('parA'); set role authenticated;
select banc_t('E52 parent voit l''écart de son enfant', banc_nb('select 1 from discipline_mes_ecarts()') = 1);
reset role; select banc_qui('jA2'); set role authenticated;
select banc_t('E53 refus : coéquipier ne voit rien', banc_nb('select 1 from discipline_mes_ecarts()') = 0);
reset role; select banc_qui('parA2'); set role authenticated;
select banc_t('E54 refus : autre parent ne voit rien', banc_nb('select 1 from discipline_mes_ecarts()') = 0);
reset role; select banc_qui('parX'); set role authenticated;
select banc_t('E55 refus : parent en attente ne voit rien', banc_nb('select 1 from discipline_mes_ecarts()') = 0);
reset role; select banc_qui('eA1'); set role authenticated;
select banc_t('E56 éducateur : rien par la fonction famille', banc_nb('select 1 from discipline_mes_ecarts()') = 0);
reset role; select banc_qui('jI'); set role authenticated;
select banc_t('E57 joueur de l''éducateur sans club (lien direct) voit son écart', banc_nb('select 1 from discipline_mes_ecarts()') = 1);
reset role; select banc_qui('parI'); set role authenticated;
select banc_t('E58 son parent le voit', banc_nb('select 1 from discipline_mes_ecarts()') = 1);

-- Modification et annulation
reset role; select banc_qui('eA1'); set role authenticated;
select banc_t('E59 éducateur change la conséquence', banc_ok(format('update ecarts_internes set consequence = %L where id = %L', 'echange_famille', eid('pA1'))));
select banc_t('E60 refus : changer le club (droit de colonne)', banc_echoue(format('update ecarts_internes set club_id = %L where id = %L', u('cB'), eid('pA1'))));
select banc_t('E61 refus : date dans le futur à la modification', banc_echoue(format('update ecarts_internes set date_ecart = current_date + 3 where id = %L', eid('pA1'))));
reset role; select banc_qui('dsA'); set role authenticated;
select banc_ok(format('update ecarts_internes set consequence = %L where id = %L', 'aucune', eid('pA1')));
reset role; select banc_qui('cA'); set role authenticated;
select banc_ok(format('update ecarts_internes set statut = %L where id = %L', 'annule', eid('pA1')));
reset role;
select banc_t('E62 refus : staff couvrant et club ne modifient pas (rien n''a bougé)', (select consequence = 'echange_famille' and statut = 'actif' and modifie_par = u('eA1') from ecarts_internes where id = eid('pA1')));
select banc_qui('eA1'); set role authenticated;
select banc_t('E63 éducateur annule l''écart avec un motif', banc_ok(format('update ecarts_internes set statut = %L, annulation_motif = %L where id = %L', 'annule', 'Erreur de joueur', eid('pA1'))));
reset role;
select banc_t('E64 annulation signée', (select statut = 'annule' and annule_par = u('eA1') and annule_le is not null and annulation_motif = 'Erreur de joueur' from ecarts_internes where id = eid('pA1')));
select banc_qui('jA'); set role authenticated;
select banc_t('E65 écart annulé : disparaît pour le joueur', banc_nb('select 1 from discipline_mes_ecarts()') = 0);
reset role; select banc_qui('eA1'); set role authenticated;
select banc_t('E66 écart annulé : toujours visible pour l''éducateur (trace)', banc_nb('select 1 from ecarts_internes where statut = ''annule''') = 1);
select banc_t('E67 refus : modifier un écart annulé', banc_echoue(format('update ecarts_internes set statut = %L where id = %L', 'actif', eid('pA1'))));
select banc_ok(format('update ecarts_internes_commentaire set commentaire = %L where ecart_id = %L', 'après coup', eid('pA1')));
reset role;
select banc_t('E68 refus : commentaire d''un écart annulé figé', (select commentaire = 'Troisième retard ce mois' from ecarts_internes_commentaire where ecart_id = eid('pA1')));
select banc_qui('eA1'); set role authenticated;
select banc_t('E69 refus : supprimer un écart', banc_echoue(format('delete from ecarts_internes where id = %L', eid('pA1'))));
select banc_t('E70 refus : supprimer un commentaire', banc_echoue(format('delete from ecarts_internes_commentaire where ecart_id = %L', eid('pA1'))));

-- ================================================================ SÉPARATION ET SUPPRESSIONS
reset role;
select banc_t('S01 aucune sanction officielle créée par les écarts', (select count(*) = 0 from sanctions_discipline) and (select count(*) = 0 from forcages_convocation));
select banc_qui('eA1'); set role authenticated;
select banc_t('S02 grille : aucun joueur suspendu à cause d''un écart', banc_nb('select 1 from discipline_suspensions()') = 0);
reset role; select banc_qui('jA'); set role authenticated;
select banc_t('S03 famille : aucune sanction officielle affichée', banc_nb('select 1 from discipline_mes_sanctions()') = 0);
reset role;
select banc_t('S04 suppression d''un joueur de l''effectif possible', banc_ok(format('delete from equipe_joueurs where id = %L', u('pA3'))));
select banc_t('S05 trace gardée : validation papier, lien vidé, nom gardé', (select count(*) = 1 from validations_charte where joueur_nom = 'Luc Gamma' and equipe_joueur_id is null and qui = 'papier'));
select banc_t('S06 suppression du compte d''un parent possible, validation gardée', banc_ok(format('delete from parents_acces where parent_id = %L', u('parA'))) and banc_ok(format('delete from profiles where id = %L', u('parA'))));
select banc_t('S06 suppression du compte d''un parent possible, validation gardée (contrôle)', (select count(*) = 1 from validations_charte where qui = 'parent' and joueur_nom = 'Paul Alpha' and valide_par is null));
select banc_t('S07 suppression du compte du président possible (signatures vidées)', banc_ok(format('delete from profiles where id = %L', u('presA'))));
select banc_t('S07 suppression du compte du président possible (signatures vidées) (contrôle)', (select publiee_par is null and cree_par is null from chartes_discipline where id = cid('cA',0,3)));
-- Comme en prod, une affiliation bloque la suppression de la ligne d'effectif : on l'enlève d'abord.
select banc_t('S08 suppression d''un éducateur sans club possible', banc_ok(format('delete from affiliations where educateur_id = %L', u('eInd'))) and banc_ok(format('delete from profiles where id = %L', u('eInd'))));
select banc_t('S09 sa charte et ses validations partent avec lui', (select count(*) = 0 from chartes_discipline where club_id is null) and (select count(*) = 0 from validations_charte where club_id is null));

-- ---------------------------------------------------------------- Résultat
reset role;
\o
\pset format unaligned
\pset tuples_only on
select 'KO : ' || nom from banc_r where not ok order by t;
select 'SCORE ' || count(*) filter (where ok) || '/' || count(*) from banc_r;
