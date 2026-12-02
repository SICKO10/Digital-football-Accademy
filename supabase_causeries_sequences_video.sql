-- Séquences vidéo de la causerie (PLAN-contexte-match.md, bloc 8).
-- Liens YouTube ou Veo (jamais de fichier vidéo), 4 maximum par fiche.
-- Rangés dans la fiche elle-même (une colonne jsonb), pas de nouvelle table.
-- Additif uniquement : aucune colonne existante n'est modifiée, les anciennes
-- fiches gardent ce champ vide (null).
-- RLS inchangée : les politiques existantes (educateur_id = auth.uid())
-- couvrent automatiquement la nouvelle colonne.

alter table causeries
  -- Forme attendue :
  -- [ { "titre": "...", "equipe": "nous" | "adversaire",
  --     "url": "https://...", "note": "..." } ]
  add column if not exists sequences_video jsonb
    check (
      sequences_video is null
      or (
        jsonb_typeof(sequences_video) = 'array'
        and jsonb_array_length(sequences_video) <= 4
      )
    );

-- Droits par colonne : l'éducateur doit pouvoir écrire ce champ depuis la
-- fiche. Sans effet si le droit existe déjà au niveau de la table.
grant insert (sequences_video) on causeries to authenticated;
grant update (sequences_video) on causeries to authenticated;
