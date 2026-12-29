do $$ begin raise exception 'ANNULATION BLOQUÉE : ce fichier ne se lance que sur demande explicite de Claude, après un problème constaté. Retirer cette ligne pour l''exécuter.'; end $$;

-- =====================================================================
-- Annulation de supabase_stat_equipe_competitions_correctif.sql
-- (PLAN-stat-equipe-categories.md, bloc 0) : NE PAS EXÉCUTER sauf problème
-- constaté et décision prise ensemble.
--
-- Le correctif ne retire que des espaces en trop dans matchs_equipe.competition.
-- Aucune donnée utile n'est perdue, et retrouver l'espace de fin n'a aucun
-- intérêt : l'affichage regroupe de toute façon « Amical » et « Amical ».
-- Le seul retour arrière qui aurait un sens est de restaurer la valeur d'origine
-- d'une ligne précise, depuis la sauvegarde manuelle faite avant le correctif
-- (~/Sauvegardes-DigitalFootball). Le cas échéant, Claude écrit alors la
-- requête exacte à partir de cette sauvegarde, après constat.
--
-- Valeur d'origine connue au 2026-12-29 (pour mémoire, laissée en commentaire) :
--   id 77ea5ba4-6fe9-414b-9e6e-d0da01631ebd, competition = 'Amical ' (avec une espace à la fin)
-- =====================================================================
