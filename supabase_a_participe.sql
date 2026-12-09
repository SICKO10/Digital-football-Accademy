-- Case « a participé » sur la feuille de match (Compétition).
-- Un joueur compte comme ayant joué s'il a des minutes OU si cette case est cochée.
-- Ajout d'une colonne seulement : aucune ligne existante n'est modifiée
-- (les matchs déjà saisis avec des minutes continuent de compter comme avant).
-- Les droits de la table stats_match sont déjà posés au niveau de la table :
-- la nouvelle colonne est lisible et modifiable sans GRANT supplémentaire.

alter table public.stats_match
  add column if not exists a_participe boolean not null default false;

-- Vérification : doit renvoyer 1 ligne (a_participe, boolean, default false).
select column_name, data_type, column_default, is_nullable
from information_schema.columns
where table_schema = 'public'
  and table_name = 'stats_match'
  and column_name = 'a_participe';
