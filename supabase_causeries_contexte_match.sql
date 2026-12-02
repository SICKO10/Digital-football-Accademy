-- Contexte du match et dernière confrontation (PLAN-contexte-match.md, bloc 0).
-- Deux nouvelles pages dans la présentation de la causerie :
--   « Contexte du match » : ajoute le type de terrain (+ précision libre) ;
--     classement, domicile/extérieur, météo, température et match aller
--     existent déjà dans la table.
--   « Dernière confrontation » : date, score, axes forts et axes faibles de
--     l'adversaire, saisis à la main ou pré-remplis depuis un rapport de match.
-- Additif uniquement : aucune colonne existante n'est modifiée, les anciennes
-- fiches gardent ces champs vides (null) et rien ne change pour elles.
-- RLS inchangée : les politiques existantes (educateur_id = auth.uid())
-- couvrent automatiquement les nouvelles colonnes.

alter table causeries
  add column if not exists terrain_type text
    check (terrain_type in ('synthetique', 'naturel', 'stabilise', 'autre')),
  add column if not exists terrain_precision text,
  -- Forme attendue :
  -- { "date": "2026-03-14", "score_nous": 2, "score_eux": 1, "domicile": true,
  --   "axes_forts": ["..."], "axes_faibles": ["..."],
  --   "source_rapport_id": "uuid du rapport repris, ou null" }
  add column if not exists derniere_confrontation jsonb
    check (derniere_confrontation is null or jsonb_typeof(derniere_confrontation) = 'object');

-- Droits par colonne : l'éducateur doit pouvoir écrire ces champs depuis la
-- fiche. Sans effet si le droit existe déjà au niveau de la table.
grant insert (terrain_type, terrain_precision, derniere_confrontation) on causeries to authenticated;
grant update (terrain_type, terrain_precision, derniere_confrontation) on causeries to authenticated;
