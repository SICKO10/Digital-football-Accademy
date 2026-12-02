-- Classement complet de la poule (PLAN-contexte-match.md, bloc 5).
-- La page « Contexte du match » affichera le tableau entier du classement,
-- avec nos deux équipes surlignées, à la place des deux blocs rang et points.
-- Le tableau est une photo prise au moment du match : il est rangé dans la
-- fiche elle-même (une colonne jsonb), pas dans une nouvelle table.
-- Additif uniquement : aucune colonne existante n'est modifiée, les anciennes
-- fiches gardent ce champ vide (null) et gardent l'ancien affichage.
-- RLS inchangée : les politiques existantes (educateur_id = auth.uid())
-- couvrent automatiquement la nouvelle colonne.

alter table causeries
  -- Forme attendue :
  -- { "maj": "2026-12-02",                 date de la photo du classement
  --   "source": "scan" | "colle" | "manuel",
  --   "nous": 1,                           index dans "lignes", ou null
  --   "adversaire": 11,                    index dans "lignes", ou null
  --   "lignes": [
  --     { "rang": 1, "equipe": "...", "pts": 24, "j": 10, "g": 8, "n": 0,
  --       "p": 2, "bp": 25, "bc": 9, "incertain": false }
  --   ] }
  add column if not exists classement_poule jsonb
    check (
      classement_poule is null
      or (
        jsonb_typeof(classement_poule) = 'object'
        and coalesce(jsonb_typeof(classement_poule -> 'lignes'), 'array') = 'array'
      )
    );

-- Droits par colonne : l'éducateur doit pouvoir écrire ce champ depuis la
-- fiche. Sans effet si le droit existe déjà au niveau de la table.
grant insert (classement_poule) on causeries to authenticated;
grant update (classement_poule) on causeries to authenticated;
