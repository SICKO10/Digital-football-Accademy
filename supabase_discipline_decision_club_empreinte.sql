-- Discipline, décision réservée au club : empreinte de la base HORS ce qui change
-- (lecture seule ; identique juste avant et juste après l'application).
-- Sont exclues : les 5 règles remplacées et la nouvelle fonction.
-- Ne lance pas d'autre SQL entre les deux relevés.
select 'policies' k, count(*)::text n,
  md5(string_agg(tablename||policyname||cmd||coalesce(qual,'')||coalesce(with_check,''), '|' order by tablename, policyname)) h
from pg_policies where schemaname = 'public' and policyname not in ('sd_ajout', 'sd_modif', 'sdi_ajout', 'sdi_modif', 'adt_ajout')
union all
select 'tables', count(*)::text, md5(string_agg(relname, '|' order by relname))
from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and relkind = 'r'
union all
select 'colonnes', count(*)::text,
  md5(string_agg(table_name||column_name||data_type||is_nullable||coalesce(column_default,''), '|' order by table_name, column_name))
from information_schema.columns where table_schema = 'public'
union all
select 'functions', count(*)::text,
  md5(string_agg(proname||pg_get_function_identity_arguments(p.oid)||md5(prosrc)||prosecdef::text, '|' order by proname, pg_get_function_identity_arguments(p.oid)))
from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and proname <> 'secu_discipline_decision'
union all
select 'lignes_sanctions', (select count(*) from public.sanctions_discipline)::text, (select count(*) from public.alertes_discipline_traitees)::text;
