-- Discipline, bloc 1 : empreinte de la base HORS objets du bloc 1
-- (lecture seule ; doit être identique juste avant et juste après l'application).
-- Le bloc 1 ne touche aucun objet existant. Ne lance pas d'autre SQL entre les deux relevés.
with t(nom) as (values ('sanctions_discipline'), ('sanctions_discipline_interne'), ('forcages_convocation'), ('alertes_discipline_traitees')),
f(nom) as (values ('discipline_saison'), ('secu_discipline_droit'), ('sanctions_discipline_avant_ajout'), ('sanctions_discipline_avant_modif'),
  ('sanctions_discipline_interne_signe'), ('forcages_convocation_avant_ajout'), ('alertes_discipline_avant_ajout'), ('discipline_etat_ligne'),
  ('discipline_etat_sanctions'), ('discipline_mes_sanctions'), ('discipline_suspensions'))
select 'policies' k, count(*)::text n, md5(string_agg(tablename||policyname||cmd||coalesce(qual,'')||coalesce(with_check,''), '|' order by tablename, policyname)) h
  from pg_policies where schemaname = 'public' and tablename not in (select nom from t)
union all
select 'tables', count(*)::text, md5(string_agg(relname, '|' order by relname))
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and relkind = 'r' and relname not in (select nom from t)
union all
select 'colonnes', count(*)::text, md5(string_agg(table_name||column_name||data_type||is_nullable||coalesce(column_default,''), '|' order by table_name, column_name))
  from information_schema.columns where table_schema = 'public' and table_name not in (select nom from t)
union all
select 'functions', count(*)::text, md5(string_agg(proname||pg_get_function_identity_arguments(p.oid)||md5(prosrc)||prosecdef::text, '|' order by proname, pg_get_function_identity_arguments(p.oid)))
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and proname not in (select nom from f)
union all
select 'constraints', count(*)::text, md5(string_agg(c.conrelid::regclass::text||conname||pg_get_constraintdef(c.oid), '|' order by c.conrelid::regclass::text, conname))
  from pg_constraint c join pg_namespace n on n.oid = c.connamespace
 where n.nspname = 'public' and c.conrelid::regclass::text not in (select nom from t)
union all
select 'triggers', count(*)::text, md5(string_agg(tgrelid::regclass::text||tgname, '|' order by tgrelid::regclass::text, tgname))
  from pg_trigger where not tgisinternal and tgrelid::regclass::text not in (select nom from t)
union all
select 'droits tables', count(*)::text, md5(string_agg(table_name||grantee||privilege_type, '|' order by table_name, grantee, privilege_type))
  from information_schema.role_table_grants where table_schema = 'public' and table_name not in (select nom from t)
union all
select 'droits fonctions', count(*)::text, md5(string_agg(p.proname||pg_get_function_identity_arguments(p.oid)||coalesce(p.proacl::text,''), '|' order by p.proname, pg_get_function_identity_arguments(p.oid)))
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and proname not in (select nom from f)
order by 1;
