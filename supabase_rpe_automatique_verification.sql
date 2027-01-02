-- Vérifications du lot 1 (PLAN-rpe-automatique.md) : lecture seule.
-- Lancées par Claude après l'exécution de supabase_rpe_automatique.sql.
-- Chaque ligne : contrôle, ok (true attendu), détail.
-- Les contrôles 13 et 14 ne valent que juste après l'exécution (avant
-- que l'interrupteur serve).
select * from (
  select 1 as n, 'colonnes ajoutées' as controle,
    (select count(*) from information_schema.columns where table_schema = 'public'
      and (table_name, column_name) in (('charge_travail_reglages','rpe_auto'),('charge_travail_reglages','rpe_auto_depuis'),
        ('seances_notes_demandes','auto'),('seances_notes_demandes','cibles_source'),
        ('seances_notes_absences','motif'),('disponibilites','source'))) = 6 as ok,
    '6 attendues' as detail
  union all
  select 2, 'contraintes de valeur',
    (select count(*) from pg_constraint where conname in ('seances_notes_demandes_cibles_source_check',
      'seances_notes_absences_motif_check','disponibilites_source_check')) = 3,
    'cibles_source, motif, source'
  union all
  select 3, 'une seule demande automatique par séance',
    exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'seances_notes_demandes_auto_un_par_seance'),
    'index unique partiel'
  union all
  select 4, 'date d''activation posée par la base',
    exists (select 1 from pg_trigger where tgname = 'charge_travail_reglages_rpe_auto_depuis' and not tgisinternal and tgenabled = 'O'),
    'déclencheur actif'
  union all
  select 5, 'table des numéros : RLS active, une seule règle',
    (select relrowsecurity from pg_class where oid = 'public.educateur_contact_joueurs'::regclass)
    and (select count(*) from pg_policies where schemaname = 'public' and tablename = 'educateur_contact_joueurs') = 1,
    'règle : l''éducateur et sa ligne'
  union all
  select 6, 'table des numéros : aucun droit sans compte',
    not has_table_privilege('anon', 'public.educateur_contact_joueurs', 'select')
    and not has_table_privilege('anon', 'public.educateur_contact_joueurs', 'insert')
    and not has_table_privilege('anon', 'public.educateur_contact_joueurs', 'update'),
    'anon'
  union all
  select 7, 'demande automatique réservée à ses séances',
    (select count(*) from pg_policies where schemaname = 'public' and tablename = 'seances_notes_demandes'
      and policyname in ('demande_auto_du_meme_educateur_ajout','demande_auto_du_meme_educateur_modif') and permissive = 'RESTRICTIVE') = 2,
    '2 règles restrictives'
  union all
  select 8, 'fonctions à droits élevés, search_path vide',
    (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and prosecdef
      and 'search_path=""' = any (proconfig)
      and proname in ('rpe_auto_creer','rpe_demande_en_attente','rpe_mes_demandes','rpe_declarer','telephone_coach','rpe_suivi_equipe')) = 6,
    '6 attendues'
  union all
  select 9, 'fonctions de calcul, search_path vide',
    (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and 'search_path=""' = any (proconfig)
      and proname in ('rpe_heure_envoi','rpe_date_fr','charge_travail_reglages_rpe_auto_depuis')) = 3,
    '3 attendues'
  union all
  select 10, 'aucune nouvelle fonction ouverte sans compte',
    not exists (select 1 from pg_proc p where pronamespace = 'public'::regnamespace
      and proname in ('rpe_auto_creer','rpe_demande_en_attente','rpe_mes_demandes','rpe_declarer','telephone_coach','rpe_suivi_equipe','rpe_heure_envoi','rpe_date_fr','charge_travail_reglages_rpe_auto_depuis')
      and (has_function_privilege('anon', p.oid, 'execute')
           or exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a where a.grantee = 0 and a.privilege_type = 'EXECUTE'))),
    'anon et PUBLIC'
  union all
  select 11, 'fonctions internes fermées aux comptes connectés',
    not has_function_privilege('authenticated', 'public.rpe_auto_creer(uuid, uuid)', 'execute')
    and not has_function_privilege('authenticated', 'public.rpe_demande_en_attente(uuid, uuid)', 'execute')
    and not has_function_privilege('authenticated', 'public.rpe_date_fr(date)', 'execute'),
    'rpe_auto_creer, rpe_demande_en_attente, rpe_date_fr'
  union all
  select 12, 'fonctions utiles ouvertes aux comptes connectés',
    has_function_privilege('authenticated', 'public.rpe_mes_demandes()', 'execute')
    and has_function_privilege('authenticated', 'public.rpe_declarer(uuid, text)', 'execute')
    and has_function_privilege('authenticated', 'public.telephone_coach(uuid)', 'execute')
    and has_function_privilege('authenticated', 'public.rpe_suivi_equipe(uuid, date)', 'execute'),
    '4 attendues'
  union all
  select 13, 'données existantes : rien d''automatique (juste après)',
    not exists (select 1 from public.seances_notes_demandes where auto)
    and not exists (select 1 from public.charge_travail_reglages where rpe_auto),
    (select count(*) from public.seances_notes_demandes)::text || ' demandes'
  union all
  select 14, 'données existantes : valeurs par défaut (juste après)',
    not exists (select 1 from public.seances_notes_absences where motif is not null)
    and not exists (select 1 from public.disponibilites where source <> 'sondage'),
    (select count(*) from public.disponibilites)::text || ' réponses au sondage'
  union all
  select 15, 'règles existantes gardées',
    (select count(*) from pg_policies where schemaname = 'public' and tablename = 'seances_notes_demandes') = 6
    and (select count(*) from pg_policies where schemaname = 'public' and tablename = 'seances_notes_joueurs') = 3
    and (select count(*) from pg_policies where schemaname = 'public' and tablename = 'seances_notes_absences') = 3,
    '6 / 3 / 3'
  union all
  select 16, 'aucune règle de lecture ouverte à tous',
    not exists (select 1 from pg_policies where schemaname = 'public'
      and tablename in ('seances_notes_demandes','seances_notes_joueurs','seances_notes_absences','charge_travail_reglages','educateur_contact_joueurs')
      and cmd in ('SELECT','ALL') and qual = 'true'),
    'aucune règle « true »'
  union all
  select 17, 'heure d''envoi : 9 cas fixes',
    public.rpe_heure_envoi('2027-01-05', '20:00') = '2027-01-05 21:00:00+00'::timestamptz
    and public.rpe_heure_envoi('2027-07-06', '20h30') = '2027-07-06 20:30:00+00'::timestamptz
    and public.rpe_heure_envoi('2027-01-05', null) = '2027-01-05 23:00:00+00'::timestamptz
    and public.rpe_heure_envoi('2027-07-06', '') = '2027-07-06 22:00:00+00'::timestamptz
    and public.rpe_heure_envoi('2027-01-05', '23:15') = '2027-01-06 00:15:00+00'::timestamptz
    and public.rpe_heure_envoi('2027-03-28', '01:30') = '2027-03-28 02:30:00+00'::timestamptz
    and public.rpe_heure_envoi('2027-10-31', '02:30') = '2027-10-31 03:30:00+00'::timestamptz
    and public.rpe_heure_envoi('2027-03-27', null) = '2027-03-27 23:00:00+00'::timestamptz
    and public.rpe_heure_envoi('2027-01-05', '25:00') = '2027-01-05 23:00:00+00'::timestamptz,
    'hiver, été, sans heure, minuit, changements d''heure, heure illisible'
) c order by n;
