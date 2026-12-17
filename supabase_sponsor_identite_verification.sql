-- Espace sponsor, design, bloc 1 : VÉRIFICATION (lecture seule, ne modifie rien).
-- Chaque ligne : un contrôle et ok = true / false. 10 contrôles attendus, tous à true.
select * from (values
  ('colonnes logo_url et couleur_marque',
    (select count(*) = 2 from information_schema.columns
      where table_schema='public' and table_name='comptes_sponsors' and column_name in ('logo_url','couleur_marque'))),
  ('contraintes logo et couleur',
    (select count(*) = 2 from pg_constraint
      where conrelid='public.comptes_sponsors'::regclass
        and conname in ('comptes_sponsors_logo_url_check','comptes_sponsors_couleur_marque_check'))),
  ('table fermée au navigateur (aucun droit anon/authenticated)',
    not exists (select 1 from information_schema.role_table_grants
      where table_schema='public' and table_name='comptes_sponsors' and grantee in ('anon','authenticated','PUBLIC'))),
  ('3 fonctions présentes',
    (select count(*) = 3 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname='public' and p.proname in ('mon_identite_sponsor','modifier_identite_sponsor','sponsor_dossier_logo_autorise'))),
  ('fonctions : exécutables par authenticated, pas par anon',
    (select bool_and(has_function_privilege('authenticated', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute'))
       from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname='public' and p.proname in ('mon_identite_sponsor','modifier_identite_sponsor','sponsor_dossier_logo_autorise'))),
  ('stockage logos-sponsors : public, 2 Mo, 3 types image',
    (select count(*) = 1 from storage.buckets
      where id='logos-sponsors' and public and file_size_limit = 2097152
        and allowed_mime_types @> array['image/png','image/jpeg','image/webp'] and cardinality(allowed_mime_types) = 3)),
  ('4 règles de stockage logos_sponsors_*, réservées à authenticated',
    (select count(*) = 4 from pg_policies
      where schemaname='storage' and tablename='objects' and policyname like 'logos_sponsors_%' and roles = '{authenticated}')),
  ('chaque règle cible logos-sponsors',
    (select bool_and(coalesce(qual,'') || coalesce(with_check,'') like '%logos-sponsors%') from pg_policies
      where schemaname='storage' and tablename='objects' and policyname like 'logos_sponsors_%')),
  ('aucune autre règle de stockage ne cite logos-sponsors',
    not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects'
      and policyname not like 'logos_sponsors_%' and coalesce(qual,'') || coalesce(with_check,'') like '%logos-sponsors%')),
  ('aucune règle de stockage sans filtre de stockage (INSERT/UPDATE/ALL ouverts à tous)',
    not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects'
      and cmd in ('INSERT','UPDATE','ALL') and coalesce(qual,'') || coalesce(with_check,'') not like '%bucket_id%'))
) as t(controle, ok);
