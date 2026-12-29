-- ============================================================================
-- Vérification de supabase_bannieres_reglages.sql (PLAN-bannieres-club.md, bloc 4)
-- Lecture seule : ne modifie rien. Attendu : toutes les lignes avec ok = true.
-- ============================================================================

with
f as (
  select p.oid, p.prosecdef, p.proconfig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'admin_identite_club'
),
t as (
  select c.oid, c.relrowsecurity
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relname = 'bannieres_clubs_reglages'
),
r as (
  select policyname, permissive, cmd, roles
    from pg_policies
   where schemaname = 'public' and tablename = 'bannieres_clubs_reglages'
),
d as (
  select grantee, privilege_type
    from information_schema.role_table_grants
   where table_schema = 'public' and table_name = 'bannieres_clubs_reglages'
     and grantee in ('anon', 'authenticated', 'PUBLIC')
)
select * from (values
  ('01 fonction admin_identite_club créée',
     (select count(*) from f) = 1),
  ('02 fonction protégée (security definer, search_path vide)',
     coalesce((select prosecdef and proconfig @> array['search_path=""'] from f), false)),
  ('03 fonction interdite aux visiteurs',
     coalesce((select not has_function_privilege('anon', oid, 'execute') from f), false)),
  ('04 fonction permise aux comptes connectés (contrôle admin à l''intérieur)',
     coalesce((select has_function_privilege('authenticated', oid, 'execute') from f), false)),
  ('05 table bannieres_clubs_reglages créée',
     (select count(*) from t) = 1),
  ('06 table protégée ligne par ligne (RLS active)',
     coalesce((select relrowsecurity from t), false)),
  ('07 visiteurs : aucun droit sur la table',
     not exists (select 1 from d where grantee in ('anon', 'PUBLIC'))),
  ('08 comptes connectés : lire, ajouter, modifier, retirer seulement',
     (select array_agg(privilege_type::text order by privilege_type) from d where grantee = 'authenticated')
       = array['DELETE','INSERT','SELECT','UPDATE']),
  ('09 4 règles d''accès, une par action, pour les comptes connectés',
     (select count(*) from r) = 4
     and (select array_agg(cmd order by cmd) from r) = array['DELETE','INSERT','SELECT','UPDATE']
     and not exists (select 1 from r where roles <> array['authenticated']::name[] or permissive <> 'PERMISSIVE')),
  ('10 contrôles de format en place (rubrique, mode, couleur, intensité, cohérence)',
     (select count(*) from pg_constraint
       where conrelid = (select oid from t) and contype = 'c'
         and conname in ('bannieres_clubs_reglages_rubrique', 'bannieres_clubs_reglages_mode',
                         'bannieres_clubs_reglages_couleur', 'bannieres_clubs_reglages_intensite',
                         'bannieres_clubs_reglages_coherence')) = 5),
  ('11 un seul réglage par club et par rubrique',
     exists (select 1 from pg_constraint where conrelid = (select oid from t) and contype = 'p')),
  ('12 réglages effacés avec le compte club',
     exists (select 1 from pg_constraint where conrelid = (select oid from t) and contype = 'f'
               and confrelid = 'public.profiles'::regclass and confdeltype = 'c')),
  ('13 déclencheurs de profiles inchangés (3)',
     (select count(*) from pg_trigger where tgrelid = 'public.profiles'::regclass and not tgisinternal) = 3)
) v(controle, ok)
union all
select 'INFO réglages enregistrés : ' || (select count(*) from public.bannieres_clubs_reglages), true;
