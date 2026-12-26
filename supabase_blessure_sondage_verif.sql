-- Vérifications du bloc 1 (PLAN-blessure-sondage.md) : lecture seule.
-- Lancées par Claude après l'exécution de supabase_blessure_sondage.sql.
-- Chaque ligne : contrôle, ok (true attendu), détail.
select * from (
  select 1 as n, 'colonnes ajoutées' as controle,
    (select count(*) from information_schema.columns
      where table_schema = 'public' and table_name = 'blessures'
        and column_name in ('declaration_id','origine','origine_reponse_id','origine_table','reprise_vue_le')) = 5 as ok,
    '5 colonnes attendues' as detail
  union all
  select 2, 'declaration_id et origine obligatoires',
    (select count(*) from information_schema.columns
      where table_schema = 'public' and table_name = 'blessures'
        and column_name in ('declaration_id','origine') and is_nullable = 'NO') = 2,
    'not null'
  union all
  select 3, 'anciennes blessures reliées',
    not exists (select 1 from public.blessures where declaration_id is null or origine is null),
    (select count(*) || ' blessures, ' || count(*) filter (where declaration_id = id) || ' avec declaration_id = id' from public.blessures)
  union all
  select 4, 'contraintes origine',
    (select count(*) from pg_constraint where conrelid = 'public.blessures'::regclass
      and conname in ('blessures_origine_check','blessures_origine_table_check','blessures_origine_reponse_coherente')) = 3,
    '3 contraintes'
  union all
  select 5, 'sondage catégorie accepte blesse',
    (select pg_get_constraintdef(oid) like '%blesse%' from pg_constraint
      where conrelid = 'public.disponibilites_categorie'::regclass and conname = 'disponibilites_categorie_statut_check'),
    (select pg_get_constraintdef(oid) from pg_constraint
      where conrelid = 'public.disponibilites_categorie'::regclass and conname = 'disponibilites_categorie_statut_check')
  union all
  select 6, 'garde-fou actif',
    exists (select 1 from pg_trigger where tgrelid = 'public.blessures'::regclass
      and tgname = 'blessures_garde_liaison' and tgenabled = 'O'),
    'déclencheur blessures_garde_liaison'
  union all
  select 7, 'fonctions protégées (security definer)',
    (select count(*) from pg_proc p join pg_namespace s on s.oid = p.pronamespace
      where s.nspname = 'public' and p.prosecdef
        and p.proname in ('declarer_blessure','modifier_blessure','supprimer_blessure','cloturer_blessure','joueur_maj_date_retour','_blessure_acces')) = 6,
    '6 fonctions'
  union all
  select 8, 'comptes connectés : peuvent appeler',
    has_function_privilege('authenticated', 'public.declarer_blessure(text,text,text,uuid,text,text,date,text)', 'execute')
    and has_function_privilege('authenticated', 'public.modifier_blessure(uuid,jsonb)', 'execute')
    and has_function_privilege('authenticated', 'public.supprimer_blessure(uuid)', 'execute')
    and has_function_privilege('authenticated', 'public.cloturer_blessure(uuid,date)', 'execute')
    and has_function_privilege('authenticated', 'public.joueur_maj_date_retour(uuid,date)', 'execute'),
    'authenticated'
  union all
  select 9, 'visiteurs anonymes : ne peuvent pas appeler',
    not (has_function_privilege('anon', 'public.declarer_blessure(text,text,text,uuid,text,text,date,text)', 'execute')
      or has_function_privilege('anon', 'public.modifier_blessure(uuid,jsonb)', 'execute')
      or has_function_privilege('anon', 'public.supprimer_blessure(uuid)', 'execute')
      or has_function_privilege('anon', 'public.cloturer_blessure(uuid,date)', 'execute')
      or has_function_privilege('anon', 'public.joueur_maj_date_retour(uuid,date)', 'execute')),
    'anon'
  union all
  select 10, 'fonctions internes fermées à l''appli',
    not (has_function_privilege('authenticated', 'public._blessure_acces(uuid)', 'execute')
      or has_function_privilege('anon', 'public._blessure_acces(uuid)', 'execute')
      or has_function_privilege('authenticated', 'public.blessures_garde_liaison()', 'execute')),
    '_blessure_acces, blessures_garde_liaison'
  union all
  select 11, 'règles de lecture inchangées',
    (select count(*) from pg_policies where schemaname = 'public' and tablename = 'blessures'
      and policyname in ('educateur_gere_blessures','joueur_declare_blessure','joueur_lit_blessures','parent_lit_blessures')) = 4
    and (select count(*) from pg_policies where schemaname = 'public' and tablename = 'blessures') = 4,
    (select string_agg(policyname, ', ' order by policyname) from pg_policies where schemaname = 'public' and tablename = 'blessures')
  union all
  select 12, 'détail du bilan ne plante plus',
    (select count(*) from public.bilan_medical_detail('00000000-0000-0000-0000-000000000000')) = 0,
    'appel sans compte : 0 ligne, pas d''erreur'
  union all
  select 13, 'index declaration_id',
    exists (select 1 from pg_indexes where schemaname = 'public' and tablename = 'blessures' and indexname = 'blessures_declaration_id_idx'),
    'blessures_declaration_id_idx'
) t order by n;
