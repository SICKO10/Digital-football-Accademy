-- Ressenti RPE : un joueur peut déclarer « je n'étais pas à cette séance ».
-- Table séparée de seances_notes_joueurs : les moyennes RPE et plaisir de
-- l'éducateur ne sont pas faussées (aucune note n'est enregistrée).
-- Ajout d'une table seulement : aucune ligne existante n'est modifiée.

CREATE TABLE IF NOT EXISTS seances_notes_absences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  demande_id UUID NOT NULL REFERENCES seances_notes_demandes(id) ON DELETE CASCADE,
  joueur_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (demande_id, joueur_id)
);

CREATE INDEX IF NOT EXISTS idx_seances_notes_absences_demande ON seances_notes_absences(demande_id);

ALTER TABLE seances_notes_absences ENABLE ROW LEVEL SECURITY;

-- Le joueur voit et crée sa propre absence, uniquement sur une demande qu'il
-- peut lui-même voir (affilié accepté à l'éducateur, ciblé ou demande pour tous).
DROP POLICY IF EXISTS "joueur_lit_son_absence" ON seances_notes_absences;
CREATE POLICY "joueur_lit_son_absence" ON seances_notes_absences
  FOR SELECT USING (joueur_id = auth.uid());

DROP POLICY IF EXISTS "joueur_declare_son_absence" ON seances_notes_absences;
CREATE POLICY "joueur_declare_son_absence" ON seances_notes_absences
  FOR INSERT WITH CHECK (
    joueur_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM seances_notes_demandes d
      JOIN affiliations a ON a.educateur_id = d.educateur_id
      WHERE d.id = demande_id AND d.statut = 'ouverte'
        AND (d.joueurs_cibles IS NULL OR auth.uid() = ANY (d.joueurs_cibles))
        AND a.joueur_id = auth.uid() AND a.statut = 'accepte'
    )
  );

-- L'éducateur propriétaire de la demande voit qui a déclaré une absence.
DROP POLICY IF EXISTS "educateur_lit_absences" ON seances_notes_absences;
CREATE POLICY "educateur_lit_absences" ON seances_notes_absences
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM seances_notes_demandes d WHERE d.id = demande_id AND d.educateur_id = auth.uid())
  );

GRANT SELECT, INSERT ON seances_notes_absences TO authenticated;

-- Vérification : doit renvoyer 1 ligne (seances_notes_absences, 3 policies).
select c.relname as table_nom, c.relrowsecurity as rls_active,
       (select count(*) from pg_policies p where p.schemaname = 'public' and p.tablename = 'seances_notes_absences') as nb_policies
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname = 'seances_notes_absences';
