-- Discipline, décision réservée au club : vérification APRÈS application (lecture seule).
-- Résultat attendu : chaque ligne « true », et 8 lignes au total.
select 1 ordre, 'fonction secu_discipline_decision créée (security definer, search_path vide)' controle,
  exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'public' and p.proname = 'secu_discipline_decision'
            and p.prosecdef and p.proconfig @> array['search_path=""']) ok
union all
select 2, 'pas d''accès visiteur (anon) à la fonction',
  not has_function_privilege('anon', 'public.secu_discipline_decision(uuid, uuid)', 'execute')
union all
select 3, '5 règles d''écriture passent par la nouvelle fonction',
  (select count(*) from pg_policies where schemaname = 'public'
     and policyname in ('sd_ajout', 'sd_modif', 'sdi_ajout', 'sdi_modif', 'adt_ajout')
     and (coalesce(qual, '') || coalesce(with_check, '')) like '%secu_discipline_decision%'
     and (coalesce(qual, '') || coalesce(with_check, '')) not like '%''saisie''%') = 5
union all
select 4, 'le forçage de convocation est inchangé (règle fc_ajout et son déclencheur)',
  exists (select 1 from pg_policies where schemaname = 'public' and policyname = 'fc_ajout'
          and with_check not like '%secu_discipline_decision%')
  and exists (select 1 from pg_trigger where not tgisinternal and tgname = 'forcages_convocation_avant_ajout')
union all
select 5, 'les 3 règles de lecture (sd_lecture, sdi_lecture, adt_lecture) sont inchangées',
  (select count(*) from pg_policies where schemaname = 'public'
     and policyname in ('sd_lecture', 'sdi_lecture', 'adt_lecture')
     and (coalesce(qual, '') like '%secu_discipline_droit%')) = 3
union all
select 6, 'toujours aucune règle de suppression sur les tables de sanctions',
  not exists (select 1 from pg_policies where schemaname = 'public'
              and tablename in ('sanctions_discipline', 'sanctions_discipline_interne', 'alertes_discipline_traitees')
              and cmd in ('DELETE', 'ALL'))
union all
select 7, 'même nombre de règles qu''avant (10 sur les 4 tables du bloc 1)',
  (select count(*) from pg_policies where schemaname = 'public'
     and tablename in ('sanctions_discipline', 'sanctions_discipline_interne', 'forcages_convocation', 'alertes_discipline_traitees')) = 10
union all
select 8, 'les 5 règles sont réservées aux connectés (authenticated)',
  (select count(*) from pg_policies where schemaname = 'public'
     and policyname in ('sd_ajout', 'sd_modif', 'sdi_ajout', 'sdi_modif', 'adt_ajout')
     and roles = '{authenticated}') = 5
order by 1;
