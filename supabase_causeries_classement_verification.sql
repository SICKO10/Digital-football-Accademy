-- Vérification de supabase_causeries_classement.sql (lecture seule).
-- Attendu : 1 ligne (classement_poule, jsonb) avec insert_ok et update_ok
-- à true, et fiches_remplies à 0 (aucune fiche n'a encore de tableau).

select
  c.column_name,
  c.data_type,
  has_column_privilege('authenticated', 'public.causeries', c.column_name, 'INSERT') as insert_ok,
  has_column_privilege('authenticated', 'public.causeries', c.column_name, 'UPDATE') as update_ok,
  (select count(*) from public.causeries where classement_poule is not null) as fiches_remplies
from information_schema.columns c
where c.table_schema = 'public'
  and c.table_name = 'causeries'
  and c.column_name = 'classement_poule';
