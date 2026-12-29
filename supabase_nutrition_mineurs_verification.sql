-- ============================================================================
-- Vérification de supabase_nutrition_mineurs.sql (PLAN-dashboard-joueur.md, lot 6a)
-- Lecture seule : ne modifie rien. Attendu : toutes les lignes avec ok = true.
-- Les lignes INFO donnent des comptes, jamais un âge ni une date.
-- ============================================================================

with
f as (
  select p.proname, p.oid, p.prosecdef, p.proconfig, p.proacl
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname in ('joueur_est_mineur', 'nutrition_peut_regler', 'nutrition_etat_chiffres', 'nutrition_regler_chiffres')
),
t as (select to_regclass('public.nutrition_reglages_joueur') as oid)
select * from (values
  ('01 table nutrition_reglages_joueur créée, règles d''accès actives',
     coalesce((select relrowsecurity from pg_class where oid = (select oid from t)), false)),
  ('02 table : 4 colonnes, aucune colonne de texte libre (aucun motif stocké)',
     (select count(*) from information_schema.columns
       where table_schema = 'public' and table_name = 'nutrition_reglages_joueur') = 4
     and not exists (select 1 from information_schema.columns
                      where table_schema = 'public' and table_name = 'nutrition_reglages_joueur'
                        and data_type in ('text', 'character varying', 'jsonb', 'json'))),
  ('03 table : lecture seule pour les comptes connectés, rien pour les visiteurs',
     coalesce((select has_table_privilege('authenticated', oid, 'select')
                      and not has_table_privilege('authenticated', oid, 'insert')
                      and not has_table_privilege('authenticated', oid, 'update')
                      and not has_table_privilege('authenticated', oid, 'delete')
                      and not has_table_privilege('anon', oid, 'select')
                 from t), false)),
  ('04 table : une seule règle, en lecture',
     (select count(*) from pg_policies where schemaname = 'public' and tablename = 'nutrition_reglages_joueur') = 1
     and exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'nutrition_reglages_joueur'
                  and policyname = 'nutrition_reglages_lecture' and cmd = 'SELECT')),
  ('05 quatre fonctions créées (une seule version chacune)',
     (select count(*) from f) = 4
     and to_regprocedure('public.joueur_est_mineur(uuid)') is not null
     and to_regprocedure('public.nutrition_peut_regler(uuid)') is not null
     and to_regprocedure('public.nutrition_etat_chiffres(uuid)') is not null
     and to_regprocedure('public.nutrition_regler_chiffres(uuid,boolean)') is not null),
  ('06 fonctions protégées (security definer, search_path vide)',
     (select bool_and(prosecdef and proconfig @> array['search_path=""']) from f)),
  ('07 fonctions interdites aux visiteurs et non ouvertes à tous (PUBLIC)',
     (select bool_and(not has_function_privilege('anon', oid, 'execute')
                      and proacl is not null
                      and not exists (select 1 from aclexplode(proacl) a where a.grantee = 0)) from f)),
  ('08 joueur_est_mineur interdite aussi aux comptes connectés (interne)',
     coalesce((select not has_function_privilege('authenticated', oid, 'execute') from f where proname = 'joueur_est_mineur'), false)),
  ('09 les 3 autres fonctions permises aux comptes connectés (contrôle à l''intérieur)',
     (select count(*) from f
       where proname <> 'joueur_est_mineur' and has_function_privilege('authenticated', oid, 'execute')) = 3),
  ('10 la règle d''âge lit Nutrition et fiche d''effectif, garde le plus jeune, seuil 18 ans',
     coalesce((select pg_get_functiondef(oid) like '%nutrition_profil%'
                      and pg_get_functiondef(oid) like '%equipe_joueurs%'
                      and pg_get_functiondef(oid) like '%min(age)%'
                      and pg_get_functiondef(oid) like '%< 18%'
                      and pg_get_functiondef(oid) not like '%avantages_dates_naissance%'
                 from f where proname = 'joueur_est_mineur'), false)),
  ('11 le réglage n''est jamais ouvert au joueur lui-même',
     coalesce((select pg_get_functiondef(oid) like '%p_joueur_id <> auth.uid()%'
                 from f where proname = 'nutrition_peut_regler'), false)),
  ('12 données nutrition existantes intactes (profil, journal, poids toujours là)',
     to_regclass('public.nutrition_profil') is not null
     and to_regclass('public.nutrition_journal') is not null
     and to_regclass('public.nutrition_poids') is not null)
) v(controle, ok)
union all
select 'INFO réglages enregistrés : ' || count(*) || ' (dont chiffres réactivés : '
       || count(*) filter (where chiffres_autorises) || ')', true
  from public.nutrition_reglages_joueur
union all
select 'INFO joueurs : ' || count(*) filter (where s = 'oui') || ' mineurs, '
       || count(*) filter (where s = 'non') || ' majeurs, '
       || count(*) filter (where s = 'inconnu') || ' âge inconnu', true
  from (select public.joueur_est_mineur(id) s from public.profiles
         where plan in ('joueur_starter', 'joueur_pro')) x;
