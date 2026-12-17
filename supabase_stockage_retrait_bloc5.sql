-- PLAN-nettoyage-stockage.md, bloc 5 : retrait de l'ancien fichier au remplacement.
-- Constat (2026-12-17) : aucune règle n'autorise la suppression dans le stockage,
-- donc l'app ne peut retirer ni l'ancien PDF d'une fiche régénérée, ni un ancien
-- logo, une ancienne bannière ou une ancienne preuve.
-- Règle ajoutée : un compte connecté peut retirer UNIQUEMENT les fichiers qu'il a
-- lui-même envoyés (owner_id), et seulement dans les buckets documents et proofs.
-- Les autres buckets et les fichiers des autres comptes restent intouchables.
-- Aucune donnée n'est modifiée par ce script.

drop policy if exists retirer_ses_fichiers on storage.objects;

create policy retirer_ses_fichiers on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('documents', 'proofs')
    and owner_id = (select auth.uid())::text
  );

-- Contrôle : attendu une ligne « retirer_ses_fichiers | DELETE | {authenticated} ».
select policyname, cmd, roles::text
from pg_policies
where schemaname = 'storage' and tablename = 'objects' and cmd = 'DELETE';
