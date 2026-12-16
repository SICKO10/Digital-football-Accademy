-- Espace sponsor, étape 1 — VÉRIFICATION (lecture seule, ne modifie rien).
-- Chaque ligne : un contrôle et ok = true / false.
-- Partie 1 : schéma (bloc 1). Partie 2 : comptes et invitations (bloc 2).
-- Partie 3 : lecture côté sponsor et confirmation (bloc 3).
-- Partie 4 : après les tests (bloc 4), rien n'est resté dans la base.
-- Avant le bloc 2, les lignes P2 sont à false ; avant le bloc 3, les lignes
-- P3 sont à false : c'est normal.

with
fonctions_b3(f) as (values
  ('public.mes_clubs_sponsor()'),
  ('public.fiche_club_sponsor(uuid)'),
  ('public.confirmer_contrat_sponsor(uuid, integer)')),
f3 as (select f, to_regprocedure(f) as p from fonctions_b3),
fonctions_b2(f) as (values
  ('public.sponsor_secteur_regle(text)'),
  ('public.sponsor_compte_actif_id()'),
  ('public.creer_compte_sponsor(text, text, text, text, text, text, text)'),
  ('public.mon_compte_sponsor()'),
  ('public.creer_invitation_sponsor(uuid, text)'),
  ('public.etats_acces_sponsors(uuid)'),
  ('public.retirer_acces_sponsor(uuid)'),
  ('public.apercu_invitation_sponsor(uuid)'),
  ('public.accepter_invitation_sponsor(uuid)')),
f2 as (select f, to_regprocedure(f) as p from fonctions_b2),
tables_es(t) as (values ('comptes_sponsors'), ('sponsor_membres_compte'), ('sponsor_invitations')),
roles_ouverts(r) as (values ('anon'), ('authenticated'), ('public')),
privs(p) as (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')),
nouvelles(c) as (values ('compte_sponsor_id'), ('contrat_confirme_le'), ('contrat_version'))
select 'P1.01 tables créées (3)' as controle,
       (select count(*) from tables_es where to_regclass('public.' || t) is not null) = 3 as ok
union all
select 'P1.02 RLS activée sur les 3 tables',
       (select count(*) from pg_class where oid in (select to_regclass('public.' || t) from tables_es) and relrowsecurity) = 3
union all
select 'P1.03 aucune policy sur les 3 tables',
       not exists (select 1 from pg_policies where schemaname = 'public' and tablename in (select t from tables_es))
union all
select 'P1.04 aucun droit direct anon / authenticated / public sur les 3 tables',
       to_regclass('public.comptes_sponsors') is not null
       and not exists (select 1 from tables_es, roles_ouverts, privs
                       where has_table_privilege(r, 'public.' || t, p)
                          or (p in ('SELECT','INSERT','UPDATE','REFERENCES') and has_any_column_privilege(r, 'public.' || t, p)))
union all
select 'P1.05 sponsors : 3 nouvelles colonnes',
       (select count(*) from information_schema.columns
        where table_schema = 'public' and table_name = 'sponsors' and column_name in (select c from nouvelles)) = 3
union all
select 'P1.06 sponsors : 29 colonnes au total',
       (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'sponsors') = 29
union all
select 'P1.07 club : plus d''INSERT ni UPDATE sur toute la table sponsors',
       not has_table_privilege('authenticated', 'public.sponsors', 'INSERT')
       and not has_table_privilege('authenticated', 'public.sponsors', 'UPDATE')
union all
select 'P1.08 club : SELECT et DELETE gardés sur sponsors',
       has_table_privilege('authenticated', 'public.sponsors', 'SELECT')
       and has_table_privilege('authenticated', 'public.sponsors', 'DELETE')
union all
select 'P1.09 club : écrit toujours les 26 colonnes d''origine',
       not exists (select 1 from information_schema.columns
                   where table_schema = 'public' and table_name = 'sponsors'
                     and column_name not in (select c from nouvelles)
                     and not (has_column_privilege('authenticated', 'public.sponsors', column_name, 'INSERT')
                              and has_column_privilege('authenticated', 'public.sponsors', column_name, 'UPDATE')))
union all
select 'P1.10 club : n''écrit pas les 3 nouvelles colonnes, mais les lit',
       (select count(*) from information_schema.columns
        where table_schema = 'public' and table_name = 'sponsors' and column_name in (select c from nouvelles)) = 3
       and not exists (select 1 from nouvelles
                       where has_column_privilege('authenticated', 'public.sponsors', c, 'INSERT')
                          or has_column_privilege('authenticated', 'public.sponsors', c, 'UPDATE')
                          or not has_column_privilege('authenticated', 'public.sponsors', c, 'SELECT'))
union all
select 'P1.11 anon : aucun droit sur sponsors',
       not has_any_column_privilege('anon', 'public.sponsors', 'SELECT')
       and not has_any_column_privilege('anon', 'public.sponsors', 'INSERT')
       and not has_any_column_privilege('anon', 'public.sponsors', 'UPDATE')
       and not has_table_privilege('anon', 'public.sponsors', 'DELETE')
union all
select 'P1.12 sponsors : 7 policies inchangées',
       (select count(*) from pg_policies where schemaname = 'public' and tablename = 'sponsors') = 7
union all
select 'P1.13 déclencheur de version actif',
       exists (select 1 from pg_trigger where tgrelid = 'public.sponsors'::regclass
               and tgname = 'sponsors_contrat_version' and tgenabled = 'O')
union all
select 'P1.14 fonction du déclencheur marquée et non exécutable par anon / authenticated',
       coalesce(obj_description(to_regprocedure('public.sponsors_contrat_version_maj()'), 'pg_proc'), '')
         like 'digital-football:espace-sponsor-etape1%'
       and not has_function_privilege('anon', 'public.sponsors_contrat_version_maj()', 'EXECUTE')
       and not has_function_privilege('authenticated', 'public.sponsors_contrat_version_maj()', 'EXECUTE')
union all
select 'P1.15 toutes les fiches sponsors en version >= 1',
       not exists (select 1 from public.sponsors where contrat_version is null or contrat_version < 1)
union all
select 'P1.16 contrainte profiles_plan_check accepte sponsor',
       coalesce((select pg_get_constraintdef(oid) from pg_constraint
                 where conrelid = 'public.profiles'::regclass and conname = 'profiles_plan_check'), '')
         like '%''sponsor''::text%'
union all
select 'P1.17 handle_new_user accepte sponsor, plans gratuits inchangés',
       pg_get_functiondef('public.handle_new_user()'::regprocedure) like $t$%'club','dirigeant','sponsor'];%$t$
       and pg_get_functiondef('public.handle_new_user()'::regprocedure) like $t$%v_plans_gratuits text[] := array['joueur_starter'];%$t$
union all
select 'P1.18 inscription toujours reliée à handle_new_user',
       exists (select 1 from pg_trigger where tgname = 'on_auth_user_created'
               and tgrelid = 'auth.users'::regclass and tgfoid = 'public.handle_new_user()'::regprocedure)
union all
select 'P1.19 tables marquées espace-sponsor-etape1',
       (select count(*) from tables_es
        where coalesce(obj_description(to_regclass('public.' || t), 'pg_class'), '') like 'digital-football:espace-sponsor-etape1%') = 3
union all
select 'P2.01 bloc 2 : les 9 fonctions existent',
       (select count(*) from f2 where p is not null) = 9
union all
select 'P2.02 bloc 2 : les 9 fonctions sont marquées espace-sponsor-etape1',
       (select count(*) from f2
        where coalesce(obj_description(p, 'pg_proc'), '') like 'digital-football:espace-sponsor-etape1%') = 9
union all
select 'P2.03 bloc 2 : search_path vide partout',
       (select count(*) from f2 join pg_proc pr on pr.oid = f2.p
        where pr.proconfig @> array['search_path=""']) = 9
union all
select 'P2.04 bloc 2 : ni anon ni public ne peuvent exécuter',
       (select count(*) from f2 where p is not null) = 9
       and not exists (select 1 from f2 where has_function_privilege('anon', p, 'EXECUTE'))
       and not exists (select 1 from f2 join pg_proc pr on pr.oid = f2.p,
                       aclexplode(coalesce(pr.proacl, acldefault('f', pr.proowner))) a
                       where a.grantee = 0 and a.privilege_type = 'EXECUTE')
union all
select 'P2.05 bloc 2 : authenticated peut exécuter les 9',
       (select count(*) from f2 where p is not null and has_function_privilege('authenticated', p, 'EXECUTE')) = 9
union all
select 'P2.06 bloc 2 : SECURITY DEFINER sauf la règle des secteurs',
       (select count(*) from f2 join pg_proc pr on pr.oid = f2.p
        where pr.prosecdef = (f2.f <> 'public.sponsor_secteur_regle(text)')) = 9
union all
select 'P2.07 bloc 2 : aucun champ privé de la fiche club renvoyé (notes, acces_token, club_id, lien_url…)',
       (select count(*) from f2 where p is not null) = 9
       and not exists (select 1 from f2
                       where lower(pg_get_function_result(p)) ~ '\m(notes|acces_token|club_id|afficher_bandeau|lien_url)\M'
                          or (f <> 'public.mon_compte_sponsor()'
                              and lower(pg_get_function_result(p)) ~ '\m(contact_[a-z_]+|role)\M'))
union all
select 'P2.08 bloc 2 : règle des secteurs (tabac refusé, alcool et jeux en validation)',
       coalesce((select prosrc from pg_proc where oid = to_regprocedure('public.sponsor_secteur_regle(text)')), '')
         like $t$%when p_secteur in ('alcool','jeux_argent') then 'validation'%when p_secteur = 'tabac' then 'refuse'%else 'inconnu'%$t$
union all
select 'P3.01 bloc 3 : les 3 fonctions existent',
       (select count(*) from f3 where p is not null) = 3
union all
select 'P3.02 bloc 3 : marquées, search_path vide, SECURITY DEFINER',
       (select count(*) from f3 join pg_proc pr on pr.oid = f3.p
        where pr.prosecdef
          and pr.proconfig @> array['search_path=""']
          and coalesce(obj_description(f3.p, 'pg_proc'), '') like 'digital-football:espace-sponsor-etape1%') = 3
union all
select 'P3.03 bloc 3 : ni anon ni public ne peuvent exécuter, authenticated oui',
       (select count(*) from f3 where p is not null and has_function_privilege('authenticated', p, 'EXECUTE')) = 3
       and not exists (select 1 from f3 where p is not null and has_function_privilege('anon', p, 'EXECUTE'))
       and not exists (select 1 from f3 join pg_proc pr on pr.oid = f3.p,
                       aclexplode(coalesce(pr.proacl, acldefault('f', pr.proowner))) a
                       where a.grantee = 0 and a.privilege_type = 'EXECUTE')
union all
select 'P3.04 bloc 3 : aucun champ privé renvoyé (notes, contacts, jeton, club_id, rôle…)',
       (select count(*) from f3 where p is not null) = 3
       and not exists (select 1 from f3
                       where lower(pg_get_function_result(p))
                             ~ '\m(notes|acces_token|club_id|afficher_bandeau|lien_url|role|jeton|email_invite|email|compte_sponsor_id|contact_[a-z_]+)\M')
union all
select 'P4.01 tests : aucune fiche, aucun niveau ES-TEST resté',
       not exists (select 1 from public.sponsors where entreprise like 'ES-TEST %')
       and not exists (select 1 from public.niveaux_partenariat where nom like 'ES-TEST %')
union all
select 'P4.02 tests : aucun compte sponsor ES-TEST resté',
       to_regclass('public.comptes_sponsors') is not null
       and not exists (select 1 from public.comptes_sponsors where raison_sociale like 'ES-TEST %')
union all
select 'P4.03 tests : figurants revenus à leur plan (joueur et éducateur de test)',
       (select count(*) from public.profiles
        where (id = '7caeb888-e2d7-4c5c-baf5-62f69217cc32' and plan = 'joueur_starter')
           or (id = '75df7fba-40e1-4c93-8902-91d7239c404c' and plan = 'educateur')) = 2
       and not exists (select 1 from public.staff_club
                       where club_id = '0e341547-f2de-4ac2-9229-4a2b2711652b'
                         and user_id = '75df7fba-40e1-4c93-8902-91d7239c404c')
order by 1;
