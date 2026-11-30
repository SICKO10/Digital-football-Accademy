-- Discipline, bloc 1 : vérification APRÈS application (lecture seule).
-- Résultat attendu : chaque ligne « ok », et « TOTAL 15/15 » en dernière ligne.
with t(nom) as (values ('sanctions_discipline'), ('sanctions_discipline_interne'), ('forcages_convocation'), ('alertes_discipline_traitees')),
f(nom) as (values ('discipline_saison'), ('secu_discipline_droit'), ('sanctions_discipline_avant_ajout'), ('sanctions_discipline_avant_modif'),
  ('sanctions_discipline_interne_signe'), ('forcages_convocation_avant_ajout'), ('alertes_discipline_avant_ajout'), ('discipline_etat_ligne'),
  ('discipline_etat_sanctions'), ('discipline_mes_sanctions'), ('discipline_suspensions')),
c(ordre, nom, ok) as (values
  (1, '4 tables créées', (select count(*) from pg_tables where schemaname = 'public' and tablename in (select nom from t)) = 4),
  (2, 'RLS activée sur les 4 tables', (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relrowsecurity and c.relname in (select nom from t)) = 4),
  (3, '10 règles (lecture, ajout, modification), aucune de suppression', (select count(*) from pg_policies where schemaname = 'public'
      and tablename in (select nom from t)) = 10
      and not exists (select 1 from pg_policies where schemaname = 'public' and tablename in (select nom from t) and cmd in ('DELETE', 'ALL'))),
  (4, '11 fonctions', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in (select nom from f)) = 11),
  (5, '10 fonctions protégées (security definer, search_path vide)', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname in (select nom from f) and p.proname <> 'discipline_saison'
        and p.prosecdef and p.proconfig @> array['search_path=""']) = 10),
  (6, '5 déclencheurs', (select count(*) from pg_trigger where not tgisinternal and tgname in ('sanctions_discipline_avant_ajout', 'sanctions_discipline_avant_modif',
      'sanctions_discipline_interne_signe', 'forcages_convocation_avant_ajout', 'alertes_discipline_avant_ajout')) = 5),
  (7, 'aucun droit visiteur (anon) sur les tables', not exists (select 1 from information_schema.role_table_grants where table_schema = 'public'
      and grantee in ('anon', 'PUBLIC') and table_name in (select nom from t))
      and not exists (select 1 from information_schema.column_privileges where table_schema = 'public'
      and grantee in ('anon', 'PUBLIC') and table_name in (select nom from t))),
  (8, 'connectés : lecture seule au niveau table (ni suppression ni vidage)', (select string_agg(distinct privilege_type, ',') from information_schema.role_table_grants
      where table_schema = 'public' and grantee = 'authenticated' and table_name in (select nom from t)) = 'SELECT'
      and (select count(*) from information_schema.role_table_grants where table_schema = 'public' and grantee = 'authenticated'
      and table_name in (select nom from t)) = 4),
  (9, 'sanctions : 12 colonnes à la saisie, 11 modifiables', (select count(*) from information_schema.column_privileges where table_schema = 'public'
      and grantee = 'authenticated' and table_name = 'sanctions_discipline' and privilege_type = 'INSERT') = 12
      and (select count(*) from information_schema.column_privileges where table_schema = 'public'
      and grantee = 'authenticated' and table_name = 'sanctions_discipline' and privilege_type = 'UPDATE') = 11),
  (10, 'sanctions : club, joueur, auteur et dates jamais modifiables', not exists (select 1 from information_schema.column_privileges where table_schema = 'public'
      and grantee = 'authenticated' and table_name = 'sanctions_discipline' and privilege_type = 'UPDATE'
      and column_name in ('id', 'equipe_joueur_id', 'joueur_id', 'club_id', 'educateur_id', 'cree_par', 'created_at', 'correction_par', 'annulee_par', 'saison'))),
  (11, 'forçages et alertes : ajout seulement, jamais modifiés', (select count(*) from information_schema.column_privileges where table_schema = 'public'
      and grantee = 'authenticated' and table_name = 'forcages_convocation' and privilege_type = 'INSERT') = 4
      and (select count(*) from information_schema.column_privileges where table_schema = 'public'
      and grantee = 'authenticated' and table_name = 'alertes_discipline_traitees' and privilege_type = 'INSERT') = 3
      and not exists (select 1 from information_schema.column_privileges where table_schema = 'public' and grantee = 'authenticated'
      and table_name in ('forcages_convocation', 'alertes_discipline_traitees') and privilege_type = 'UPDATE')),
  (12, 'visiteurs : aucune fonction exécutable', not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname in (select nom from f) and has_function_privilege('anon', p.oid, 'execute'))),
  (13, 'connectés : 5 fonctions ouvertes, calcul interne et déclencheurs fermés', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname in (select nom from f) and has_function_privilege('authenticated', p.oid, 'execute')) = 5
      and not has_function_privilege('authenticated', 'public.discipline_etat_ligne(public.sanctions_discipline, date)', 'execute')),
  (14, 'tables vides au départ', (select count(*) from public.sanctions_discipline) + (select count(*) from public.sanctions_discipline_interne)
      + (select count(*) from public.forcages_convocation) + (select count(*) from public.alertes_discipline_traitees) = 0),
  (15, 'saison calculée comme l''appli (30/06 et 01/07)', public.discipline_saison('2027-06-30') = '2026-2027' and public.discipline_saison('2027-07-01') = '2027-2028')
)
select ordre, nom, case when ok then 'ok' else 'ÉCHEC' end as resultat from c
union all
select 99, 'TOTAL ' || count(*) filter (where ok) || '/' || count(*), '' from c
order by ordre;
