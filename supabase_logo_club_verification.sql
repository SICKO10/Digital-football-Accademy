-- ============================================================================
-- Vérification de supabase_logo_club.sql (PLAN-bannieres-club.md, bloc 7)
-- Lecture seule : ne modifie rien. Attendu : toutes les lignes avec ok = true.
-- ============================================================================

with
f as (
  select p.oid, p.prosecdef, p.proconfig, p.proacl, p.prorettype
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'admin_logo_club'
)
select * from (values
  ('01 fonction admin_logo_club créée (une seule version)',
     (select count(*) from f) = 1
     and to_regprocedure('public.admin_logo_club(uuid,text)') is not null),
  ('02 fonction protégée (security definer, search_path vide)',
     coalesce((select prosecdef and proconfig @> array['search_path=""'] from f), false)),
  ('03 fonction interdite aux visiteurs',
     coalesce((select not has_function_privilege('anon', oid, 'execute') from f), false)),
  ('04 fonction non ouverte à tous (PUBLIC)',
     coalesce((select proacl is not null
                      and not exists (select 1 from aclexplode(proacl) a where a.grantee = 0)
                 from f), false)),
  ('05 fonction permise aux comptes connectés (contrôle admin à l''intérieur)',
     coalesce((select has_function_privilege('authenticated', oid, 'execute') from f), false)),
  ('06 la fonction contrôle l''admin et l''adresse',
     coalesce((select pg_get_functiondef(oid) like '%est_admin_coach()%'
                      and pg_get_functiondef(oid) like '%res\\.cloudinary\\.com/dkz9ozvgc/image/upload/%'
                      and pg_get_functiondef(oid) like '%/avatar_club/avatar_club_%'
                 from f), false)),
  ('07 règles d''accès de profiles inchangées',
     (select md5(string_agg(policyname || '|' || cmd || '|' || roles::text || '|' || coalesce(qual, '') || '|' || coalesce(with_check, ''),
                            ';' order by policyname))
        from pg_policies where schemaname = 'public' and tablename = 'profiles')
       = 'e76b8f934c59a4cd14d243b7b183519f'),
  ('08 déclencheurs de profiles inchangés (3)',
     (select count(*) from pg_trigger where tgrelid = 'public.profiles'::regclass and not tgisinternal) = 3),
  ('09 outil des couleurs du bloc 4 toujours en place',
     to_regprocedure('public.admin_identite_club(uuid,text,text)') is not null)
) v(controle, ok)
union all
select 'INFO clubs avec un logo : ' || count(*) filter (where avatar_url is not null) || ' sur ' || count(*), true
  from public.profiles where plan = 'club';
