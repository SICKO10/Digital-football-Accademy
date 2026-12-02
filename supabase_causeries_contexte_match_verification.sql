-- Vérification de supabase_causeries_contexte_match.sql (lecture seule).
-- Attendu : 3 lignes (derniere_confrontation jsonb, terrain_precision text,
-- terrain_type text), chacune avec insert_ok et update_ok à true.

select
  c.column_name,
  c.data_type,
  has_column_privilege('authenticated', 'public.causeries', c.column_name, 'INSERT') as insert_ok,
  has_column_privilege('authenticated', 'public.causeries', c.column_name, 'UPDATE') as update_ok
from information_schema.columns c
where c.table_schema = 'public'
  and c.table_name = 'causeries'
  and c.column_name in ('terrain_type', 'terrain_precision', 'derniere_confrontation')
order by c.column_name;
