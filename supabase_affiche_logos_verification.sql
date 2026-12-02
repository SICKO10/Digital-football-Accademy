-- Affiche de composition, bloc 4 : vérification APRÈS application (lecture seule, aucune écriture).
-- Résultat attendu : chaque ligne « ok », et « TOTAL 12/12 » en dernière ligne.
-- Avant application, la prod donne 1/12 (seul le point 4 est vrai : rien n'existe encore).
with
cols_reel(priv, reel) as (
  select p.priv,
         coalesce((select string_agg(cp.column_name, ',' order by cp.column_name)
                     from information_schema.column_privileges cp
                    where cp.table_schema = 'public' and cp.table_name = 'logos_competition'
                      and cp.grantee = 'authenticated' and cp.privilege_type = p.priv), '')
    from (values ('INSERT'), ('UPDATE')) p(priv)),
fn as (select to_regprocedure('public.secu_logos_competition(uuid, uuid)') as oid),
c(ordre, nom, ok) as (values
  (1, 'la table logos_competition existe',
      to_regclass('public.logos_competition') is not null),
  (2, 'RLS active sur la table',
      coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.logos_competition')), false)),
  (3, '4 règles : lecture, ajout, modif, suppression (connectés seulement)',
      (select count(*) from pg_policies
        where schemaname = 'public' and tablename = 'logos_competition'
          and policyname in ('lc_lecture', 'lc_ajout', 'lc_modif', 'lc_suppression')
          and roles = '{authenticated}'
          and coalesce(qual, '') || coalesce(with_check, '') like '%secu_logos_competition%') = 4),
  (4, 'aucun droit pour les visiteurs non connectés',
      not exists (select 1 from information_schema.role_table_grants
                   where table_schema = 'public' and table_name = 'logos_competition' and grantee = 'anon')
      and not exists (select 1 from information_schema.column_privileges
                   where table_schema = 'public' and table_name = 'logos_competition' and grantee = 'anon')),
  (5, 'connectés : lecture et suppression de ligne',
      (select count(*) from information_schema.role_table_grants
        where table_schema = 'public' and table_name = 'logos_competition' and grantee = 'authenticated'
          and privilege_type in ('SELECT', 'DELETE')) = 2),
  (6, 'connectés : ajout limité aux 4 colonnes utiles',
      (select reel from cols_reel where priv = 'INSERT') = 'club_categorie_id,educateur_id,logo_championnat_url,logo_coupe_url'
      and not exists (select 1 from information_schema.role_table_grants
                       where table_schema = 'public' and table_name = 'logos_competition'
                         and grantee = 'authenticated' and privilege_type = 'INSERT')),
  (7, 'connectés : modification limitée aux 4 colonnes utiles',
      (select reel from cols_reel where priv = 'UPDATE') = 'club_categorie_id,educateur_id,logo_championnat_url,logo_coupe_url'
      and not exists (select 1 from information_schema.role_table_grants
                       where table_schema = 'public' and table_name = 'logos_competition'
                         and grantee = 'authenticated' and privilege_type = 'UPDATE')),
  (8, 'fonction de droits : existe, security definer, search_path vide',
      coalesce((select p.prosecdef and p.proconfig @> array['search_path=""']
                  from pg_proc p, fn where p.oid = fn.oid), false)),
  (9, 'fonction de droits : interdite aux non connectés, permise aux connectés',
      coalesce((select not has_function_privilege('anon', fn.oid, 'execute')
                       and has_function_privilege('authenticated', fn.oid, 'execute') from fn where fn.oid is not null), false)),
  (10, 'déclencheur avant modification en place',
      exists (select 1 from pg_trigger
               where tgrelid = to_regclass('public.logos_competition')
                 and tgname = 'logos_competition_avant_modif' and not tgisinternal)),
  (11, 'une seule clé par ligne (équipe ou éducateur), chacune unique',
      (select count(*) from pg_constraint
        where conrelid = to_regclass('public.logos_competition')
          and (conname = 'logos_competition_une_cle'
               or (contype = 'u' and pg_get_constraintdef(oid) in ('UNIQUE (club_categorie_id)', 'UNIQUE (educateur_id)')))) = 3),
  (12, 'adresses limitées au dossier logos-competition du stockage',
      (select count(*) from pg_constraint
        where conrelid = to_regclass('public.logos_competition')
          and conname in ('logos_competition_championnat_stockage', 'logos_competition_coupe_stockage')
          and pg_get_constraintdef(oid) like '%documents/logos-competition/%') = 2)
)
select ordre, nom, case when ok then 'ok' else 'ÉCHEC' end as resultat from c
union all
select 99, 'TOTAL ' || count(*) filter (where ok) || '/' || count(*), '' from c
order by ordre;
