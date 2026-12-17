-- Nettoyage du stockage, bloc 3 (PLAN-nettoyage-stockage.md), 2026-12-17
-- Vide le lien PDF des 7 séances dont le vieux PDF lourd va être supprimé.
-- La fiche elle-même (fiche_seance) n'est pas touchée : l'app recrée un PDF léger au prochain partage.
-- Sécurité : si le nombre de lignes modifiées n'est pas exactement 7, tout est annulé automatiquement.

do $$
declare
  n integer;
begin
  update public.seances_uploadees
     set fichier_url = null
   where id in (
     '389413e7-751f-43a6-8476-891df3422d8e',
     '88301e8c-e5d3-4d7c-b3d6-3689a1f8cce0',
     'd4ecc282-76ae-42b7-9601-b862f3a681db',
     '44f91f45-b869-4784-b251-cf62037958cd',
     '093b57de-c2e3-44da-a036-32888c71e38f',
     '8c828c59-2dac-4ede-aede-ed2a1cdc985c',
     '8e40f6f2-71b4-4793-afa9-13d1ef173c7b'
   )
     and fichier_url like '%/storage/v1/object/public/documents/fiches/%'
     and fiche_seance is not null;
  get diagnostics n = row_count;
  if n <> 7 then
    raise exception 'Attendu 7 séances, trouvé %. Rien n''a été modifié.', n;
  end if;
  raise notice 'OK : 7 liens vidés.';
end $$;

-- Vérification : doit afficher 7 lignes, toutes avec lien_vide = true et fiche_presente = true.
select id,
       fichier_url is null as lien_vide,
       fiche_seance is not null as fiche_presente
  from public.seances_uploadees
 where id in (
   '389413e7-751f-43a6-8476-891df3422d8e',
   '88301e8c-e5d3-4d7c-b3d6-3689a1f8cce0',
   'd4ecc282-76ae-42b7-9601-b862f3a681db',
   '44f91f45-b869-4784-b251-cf62037958cd',
   '093b57de-c2e3-44da-a036-32888c71e38f',
   '8c828c59-2dac-4ede-aede-ed2a1cdc985c',
   '8e40f6f2-71b4-4793-afa9-13d1ef173c7b'
 );
