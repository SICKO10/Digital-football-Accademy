-- NE PAS EXÉCUTER. Annulation du bloc 13 de PLAN-competition.md.
-- Supprimerait les colonnes coupe, coupe_tour, coupe_nom_libre de matchs_equipe,
-- et donc toutes les coupes et tours saisis par les éducateurs depuis.
--
-- Verrou : la ligne ci-dessous bloque tout le fichier. Ne la retirer que si
-- Claude le demande explicitement pour annuler le bloc 13.
do $$ begin raise exception 'Fichier d''annulation verrouillé : rien n''a été modifié.'; end $$;

alter table public.matchs_equipe drop constraint if exists matchs_equipe_coupe_textes_check;
alter table public.matchs_equipe drop constraint if exists matchs_equipe_coupe_check;
alter table public.matchs_equipe
  drop column if exists coupe_nom_libre,
  drop column if exists coupe_tour,
  drop column if exists coupe;
