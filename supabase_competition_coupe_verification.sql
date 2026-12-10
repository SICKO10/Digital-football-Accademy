-- Vérification du bloc 13 (lecture seule, ne modifie rien).
-- Une seule ligne de résultat. Attendu :
--   colonnes = coupe, coupe_nom_libre, coupe_tour
--   contraintes = 2
--   total_matchs = 124 (ou plus si des matchs ont été ajoutés depuis le 9 décembre)
--   matchs_avec_coupe = 0
select
  (select string_agg(column_name, ', ' order by column_name)
     from information_schema.columns
    where table_schema = 'public' and table_name = 'matchs_equipe'
      and column_name in ('coupe', 'coupe_tour', 'coupe_nom_libre')) as colonnes,
  (select count(*)
     from pg_constraint
    where conrelid = 'public.matchs_equipe'::regclass
      and conname in ('matchs_equipe_coupe_check', 'matchs_equipe_coupe_textes_check')) as contraintes,
  (select count(*) from public.matchs_equipe) as total_matchs,
  (select count(*) from public.matchs_equipe
    where coupe is not null or coupe_tour is not null or coupe_nom_libre is not null) as matchs_avec_coupe;
