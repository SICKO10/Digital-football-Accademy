-- Vérifications du bloc 0 (PLAN-charge-de-travail.md) : lecture seule.
-- Lancées par Claude après l'exécution de supabase_charge_travail.sql.
-- Chaque ligne : contrôle, ok (true attendu), détail.
select * from (
  select 1 as n, 'RLS active sur les 4 tables' as controle,
    (select count(*) from pg_class
      where relnamespace = 'public'::regnamespace and relrowsecurity
        and relname in ('seances_notes_demandes','seances_notes_joueurs','seances_notes_absences','charge_travail_reglages')) = 4 as ok,
    '4 attendues' as detail
  union all
  select 2, 'aucune règle de lecture ouverte à tous',
    not exists (select 1 from pg_policies
      where schemaname = 'public'
        and tablename in ('seances_notes_demandes','seances_notes_joueurs','seances_notes_absences','charge_travail_reglages')
        and cmd in ('SELECT','ALL') and qual = 'true'),
    'aucune règle « true »'
  union all
  select 3, 'anciennes règles retirées',
    not exists (select 1 from pg_policies
      where schemaname = 'public' and policyname in ('snd_read','snj_read','snj_write')),
    'snd_read, snj_read, snj_write'
  union all
  select 4, 'règles par table',
    (select count(*) from pg_policies where schemaname = 'public' and tablename = 'seances_notes_demandes') = 4
    and (select count(*) from pg_policies where schemaname = 'public' and tablename = 'seances_notes_joueurs') = 3
    and (select count(*) from pg_policies where schemaname = 'public' and tablename = 'seances_notes_absences') = 3
    and (select count(*) from pg_policies where schemaname = 'public' and tablename = 'charge_travail_reglages') = 1,
    (select string_agg(tablename || ' ' || n, ', ' order by tablename) from (
       select tablename, count(*) n from pg_policies where schemaname = 'public'
         and tablename in ('seances_notes_demandes','seances_notes_joueurs','seances_notes_absences','charge_travail_reglages')
       group by tablename) x) || ' (attendu 4, 3, 3, 1)'
  union all
  select 5, 'nouvelles règles de lecture présentes',
    (select count(*) from pg_policies where schemaname = 'public'
      and policyname in ('joueur_lit_sa_reponse','educateur_lit_reponses','educateur_gere_ses_reglages',
                         'demande_match_du_meme_educateur_ajout','demande_match_du_meme_educateur_modif')) = 5,
    '5 règles'
  union all
  select 6, 'visiteurs non connectés : aucun droit',
    not exists (select 1 from information_schema.role_table_grants
      where table_schema = 'public' and grantee in ('anon','PUBLIC')
        and table_name in ('seances_notes_demandes','seances_notes_joueurs','seances_notes_absences','charge_travail_reglages')),
    coalesce((select string_agg(distinct table_name || ':' || privilege_type, ', ') from information_schema.role_table_grants
      where table_schema = 'public' and grantee in ('anon','PUBLIC')
        and table_name in ('seances_notes_demandes','seances_notes_joueurs','seances_notes_absences','charge_travail_reglages')), 'aucun')
  union all
  select 7, 'comptes connectés : 4 droits par table, pas plus',
    (select count(*) from information_schema.role_table_grants
      where table_schema = 'public' and grantee = 'authenticated'
        and table_name in ('seances_notes_demandes','seances_notes_joueurs','seances_notes_absences','charge_travail_reglages')
        and privilege_type in ('SELECT','INSERT','UPDATE','DELETE')) = 16
    and not exists (select 1 from information_schema.role_table_grants
      where table_schema = 'public' and grantee = 'authenticated'
        and table_name in ('seances_notes_demandes','seances_notes_joueurs','seances_notes_absences','charge_travail_reglages')
        and privilege_type not in ('SELECT','INSERT','UPDATE','DELETE')),
    '16 droits attendus'
  union all
  select 8, 'colonne match_id et séance facultative',
    exists (select 1 from information_schema.columns where table_schema = 'public'
      and table_name = 'seances_notes_demandes' and column_name = 'match_id')
    and (select is_nullable from information_schema.columns where table_schema = 'public'
      and table_name = 'seances_notes_demandes' and column_name = 'entrainement_id') = 'YES',
    'match_id présent, entrainement_id facultatif'
  union all
  select 9, 'règle séance OU match',
    exists (select 1 from pg_constraint where conrelid = 'public.seances_notes_demandes'::regclass
      and conname = 'seances_notes_demandes_seance_ou_match'),
    (select pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.seances_notes_demandes'::regclass
      and conname = 'seances_notes_demandes_seance_ou_match')
  union all
  select 10, 'une demande par match',
    exists (select 1 from pg_indexes where schemaname = 'public'
      and indexname = 'seances_notes_demandes_un_par_match' and indexdef ilike '%unique%'),
    'index unique partiel'
  union all
  select 11, 'lien match en cascade',
    exists (select 1 from pg_constraint where conrelid = 'public.seances_notes_demandes'::regclass
      and contype = 'f' and confrelid = 'public.matchs_equipe'::regclass and confdeltype = 'c'),
    'clé étrangère vers matchs_equipe'
  union all
  select 12, 'réglages : une ligne par équipe',
    exists (select 1 from pg_constraint where conrelid = 'public.charge_travail_reglages'::regclass
      and conname = 'charge_travail_reglages_un_par_equipe'),
    'unicité éducateur + équipe'
  union all
  select 13, 'fonction protégée',
    exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace
      and proname = 'charge_travail_equipe' and prosecdef and proconfig = array['search_path=""']),
    coalesce((select array_to_string(proconfig, ',') from pg_proc where pronamespace = 'public'::regnamespace and proname = 'charge_travail_equipe'), 'absente')
  union all
  select 14, 'fonction fermée aux visiteurs',
    not has_function_privilege('anon', 'public.charge_travail_equipe(uuid, date)', 'execute')
    and has_function_privilege('authenticated', 'public.charge_travail_equipe(uuid, date)', 'execute'),
    'anon non, authenticated oui'
  union all
  select 15, 'données intactes',
    (select count(*) from public.seances_notes_demandes) = 5
    and (select count(*) from public.seances_notes_joueurs) = 60
    and (select count(*) from public.seances_notes_absences) = 5,
    (select count(*) from public.seances_notes_demandes) || ' demandes, '
      || (select count(*) from public.seances_notes_joueurs) || ' réponses, '
      || (select count(*) from public.seances_notes_absences) || ' absences (attendu 5, 60, 5)'
) controles order by n;
