-- Vérification du bloc 4 du nettoyage du stockage (lecture seule).
-- À lancer après supabase_nettoyage_planifie_bloc4.sql. Chaque ligne doit
-- afficher ok = true. Le total attendu est 9/9.

with controles as (
  select 1 as n, 'Réglage fiches en mode à blanc, 30 jours' as controle,
         exists (select 1 from public.nettoyage_stockage_reglages
                 where cible = 'fiches' and mode = 'a_blanc' and delai_jours = 30 and actif) as ok
  union all
  select 2, 'Tables protégées (RLS active sur les 3)',
         (select count(*) = 3 from pg_class
          where oid in ('public.nettoyage_stockage_reglages'::regclass,
                        'public.nettoyage_stockage_passages'::regclass,
                        'public.nettoyage_stockage_journal'::regclass)
            and relrowsecurity)
  union all
  select 3, 'Aucun accès aux tables pour les comptes de l''app',
         not exists (select 1 from information_schema.role_table_grants
                     where table_schema = 'public'
                       and table_name like 'nettoyage_stockage_%'
                       and grantee in ('anon', 'authenticated'))
  union all
  select 4, 'Fonctions interdites aux visiteurs et comptes connectés',
         not has_function_privilege('anon', 'public.nettoyage_commencer(text)', 'execute')
         and not has_function_privilege('authenticated', 'public.nettoyage_commencer(text)', 'execute')
         and not has_function_privilege('anon', 'public.nettoyage_fiches_candidats(integer, integer)', 'execute')
         and not has_function_privilege('authenticated', 'public.nettoyage_fiches_candidats(integer, integer)', 'execute')
         and not has_function_privilege('anon', 'public.nettoyage_fiches_detacher(text)', 'execute')
         and not has_function_privilege('authenticated', 'public.nettoyage_fiches_detacher(text)', 'execute')
  union all
  select 5, 'Fonctions ouvertes au serveur',
         has_function_privilege('service_role', 'public.nettoyage_commencer(text)', 'execute')
         and has_function_privilege('service_role', 'public.nettoyage_fiches_candidats(integer, integer)', 'execute')
         and has_function_privilege('service_role', 'public.nettoyage_fiches_detacher(text)', 'execute')
  union all
  select 6, 'Extension pg_net active',
         exists (select 1 from pg_extension where extname = 'pg_net')
  union all
  select 7, 'Tâche de nuit nettoyage-stockage-fiches active à 02:45 UTC',
         exists (select 1 from cron.job
                 where jobname = 'nettoyage-stockage-fiches' and schedule = '45 2 * * *' and active)
  union all
  select 8, 'Les 2 tâches de nuit déjà en place sont intactes',
         (select count(*) = 2 from cron.job
          where jobname in ('rappel-fin-forfait-club', 'conservation-evaluations') and active)
  union all
  select 9, 'Aucun fichier supprimé (journal vide ou à blanc seulement)',
         not exists (select 1 from public.nettoyage_stockage_journal where action <> 'a_blanc')
)
select n, controle, ok from controles
union all
select 10, 'TOTAL ' || count(*) filter (where ok) || '/' || count(*), bool_and(ok) from controles
order by n;
