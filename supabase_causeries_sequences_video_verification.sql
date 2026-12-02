-- Vérification de supabase_causeries_sequences_video.sql (lecture seule).
-- Attendu : 1 ligne (sequences_video, jsonb) avec insert_ok et update_ok
-- à true, et fiches_remplies à 0.

select
  c.column_name,
  c.data_type,
  has_column_privilege('authenticated', 'public.causeries', c.column_name, 'INSERT') as insert_ok,
  has_column_privilege('authenticated', 'public.causeries', c.column_name, 'UPDATE') as update_ok,
  (select count(*) from public.causeries where sequences_video is not null) as fiches_remplies
from information_schema.columns c
where c.table_schema = 'public'
  and c.table_name = 'causeries'
  and c.column_name = 'sequences_video';
