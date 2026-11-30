-- Discipline, bloc 8 : vérification APRÈS application (lecture seule, aucune écriture).
-- Résultat attendu : chaque ligne « ok », et « TOTAL 12/12 » en dernière ligne.
-- Avant application, la prod donne 0/12 (rien n'existe encore).
with t(nom) as (values ('chartes_discipline'), ('validations_charte'), ('ecarts_internes'), ('ecarts_internes_commentaire')),
f(sig, ouverte) as (values
  ('public.secu_charte_redaction(uuid, uuid)', true),
  ('public.secu_charte_lecture(uuid, uuid)', true),
  ('public.secu_ecart_droit(uuid, uuid, uuid, uuid, text, text)', true),
  ('public.discipline_mes_chartes()', true),
  ('public.discipline_mes_ecarts()', true),
  ('public.discipline_famille_de(uuid, text)', false),
  ('public.discipline_est_mineur(uuid, date)', false),
  ('public.chartes_discipline_avant_ajout()', false),
  ('public.chartes_discipline_avant_modif()', false),
  ('public.validations_charte_avant_ajout()', false),
  ('public.ecarts_internes_avant_ajout()', false),
  ('public.ecarts_internes_avant_modif()', false),
  ('public.ecarts_internes_commentaire_signe()', false)),
fx as (select f.*, to_regprocedure(f.sig) as oid from f),
cols(tab, priv, attendu) as (values
  ('chartes_discipline', 'INSERT', 'club_id,saison,statut,texte,titre'),
  ('chartes_discipline', 'UPDATE', 'statut,texte,titre'),
  ('validations_charte', 'INSERT', 'charte_id,equipe_joueur_id,qui'),
  ('validations_charte', 'UPDATE', ''),
  ('ecarts_internes', 'INSERT', 'consequence,date_ecart,equipe_joueur_id,type_ecart'),
  ('ecarts_internes', 'UPDATE', 'annulation_motif,consequence,date_ecart,statut,type_ecart'),
  ('ecarts_internes_commentaire', 'INSERT', 'commentaire,ecart_id'),
  ('ecarts_internes_commentaire', 'UPDATE', 'commentaire')),
cols_reel as (
  select c.tab, c.priv, c.attendu,
         coalesce((select string_agg(cp.column_name, ',' order by cp.column_name)
                     from information_schema.column_privileges cp
                    where cp.table_schema = 'public' and cp.table_name = c.tab
                      and cp.grantee = 'authenticated' and cp.privilege_type = c.priv), '') as reel
    from cols c),
c(ordre, nom, ok) as (values
  (1, 'les 4 tables existent',
      (select count(*) from t where to_regclass('public.' || t.nom) is not null) = 4),
  (2, 'RLS active sur les 4 tables',
      (select count(*) from pg_class where oid in (select to_regclass('public.' || nom) from t) and relrowsecurity) = 4),
  (3, 'aucun droit pour les visiteurs (anon) sur les 4 tables',
      (select count(*) from t where to_regclass('public.' || t.nom) is not null) = 4
      and not exists (select 1 from information_schema.role_table_grants g
                   where g.table_schema = 'public' and g.table_name in (select nom from t) and g.grantee in ('anon', 'PUBLIC'))
      and not exists (select 1 from information_schema.column_privileges cp
                       where cp.table_schema = 'public' and cp.table_name in (select nom from t) and cp.grantee in ('anon', 'PUBLIC'))),
  (4, 'comptes connectés : lecture des 4 tables, suppression seulement sur les chartes (brouillons)',
      (select string_agg(g.table_name || ':' || g.privilege_type, ',' order by g.table_name, g.privilege_type)
         from information_schema.role_table_grants g
        where g.table_schema = 'public' and g.table_name in (select nom from t) and g.grantee = 'authenticated')
      = 'chartes_discipline:DELETE,chartes_discipline:SELECT,ecarts_internes:SELECT,ecarts_internes_commentaire:SELECT,validations_charte:SELECT'),
  (5, 'colonnes modifiables exactement celles prévues (GRANT par colonne)',
      (select bool_and(reel = attendu) from cols_reel)),
  (6, '12 règles RLS (4 chartes, 2 validations, 3 écarts, 3 commentaires), une seule suppression : brouillons',
      (select count(*) from pg_policies where schemaname = 'public' and tablename in (select nom from t)) = 12
      and (select count(*) from pg_policies where schemaname = 'public' and tablename in (select nom from t) and cmd = 'DELETE') = 1
      and (select qual from pg_policies where schemaname = 'public' and policyname = 'cd_suppression') like '%brouillon%'),
  (7, '6 déclencheurs en place',
      (select count(*) from pg_trigger where not tgisinternal and tgrelid in (select to_regclass('public.' || nom) from t)) = 6),
  (8, '13 fonctions présentes, protégées (security definer, search_path vide)',
      (select count(*) from fx where oid is not null) = 13
      and (select bool_and(p.prosecdef and p.proconfig @> array['search_path=""']) from fx join pg_proc p on p.oid = fx.oid)),
  (9, 'fonctions fermées aux visiteurs',
      (select bool_and(not has_function_privilege('anon', fx.oid, 'execute')) from fx where oid is not null)),
  (10, 'fonctions internes fermées aux comptes connectés, fonctions de lecture ouvertes',
      (select bool_and(has_function_privilege('authenticated', fx.oid, 'execute') = fx.ouverte) from fx where oid is not null)),
  (11, 'la fonction famille des écarts ne renvoie ni commentaire, ni auteur, ni statut',
      (select pg_get_function_result(oid) !~* '(comment|par|statut|annul|educateur)' from fx where sig = 'public.discipline_mes_ecarts()')),
  (12, 'une seule charte en vigueur par club et par saison (index unique)',
      exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'chartes_discipline_en_vigueur_uidx'
                and indexdef like '%UNIQUE%' and indexdef like '%publiee%')))
select ordre, nom, case when ok then 'ok' else 'ÉCHEC' end as resultat from c
union all
select 99, 'TOTAL ' || count(*) filter (where ok) || '/' || count(*), '' from c
order by 1;
