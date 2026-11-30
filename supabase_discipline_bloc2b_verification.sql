-- Discipline, bloc 2b : vérification APRÈS application (lecture seule, aucune écriture).
-- Résultat attendu : chaque ligne « ok », et « TOTAL 6/6 » en dernière ligne.
-- Le contrôle 6 calcule, pour chaque équipe, une sanction fictive (jamais enregistrée) sur un joueur
-- absent de toutes les feuilles, et compare au même décompte écrit autrement.
-- Au 2026-11-27 : 14 matchs officiels purgeraient, 10 resteraient « sans feuille ».
with f as (select p.* from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname = 'discipline_etat_ligne'),
off as (
  select m.id, m.club_categorie_id, m.educateur_id
    from public.matchs_equipe m
   where lower(btrim(coalesce(m.competition, ''))) in ('championnat', 'coupe')
     and m.score_nous is not null and m.score_eux is not null and m.date <= current_date),
feuille as (
  select match_id
    from public.stats_match
   group by match_id
  having count(*) filter (where coalesce(minutes, 0) > 0) >= 5
     and count(*) filter (where coalesce(minutes, 0) > 0)
         >= count(*) filter (where coalesce(minutes, 0) <= 0 and (coalesce(buts, 0) > 0 or coalesce(passes_dec, 0) > 0
                                                               or coalesce(carton_jaune, false) or coalesce(carton_rouge, false)))),
attendu as (
  select count(*) filter (where o.id in (select match_id from feuille)) as purges,
         count(*) filter (where o.id not in (select match_id from feuille)) as sans_feuille
    from off o where o.club_categorie_id is not null or o.educateur_id is not null),
equipes as (
  select distinct club_categorie_id, null::uuid as educateur_id from off where club_categorie_id is not null
  union
  select distinct null::uuid, educateur_id from off where club_categorie_id is null),
calcule as (
  select coalesce(sum(e.matchs_purges), 0) as purges, coalesce(sum(e.matchs_sans_feuille), 0) as sans_feuille
    from equipes q,
         lateral public.discipline_etat_ligne(jsonb_populate_record(null::public.sanctions_discipline, jsonb_build_object(
           'equipe_joueur_id', '00000000-0000-0000-0000-000000000000', 'club_categorie_id', q.club_categorie_id,
           'educateur_id', q.educateur_id, 'statut', 'active', 'date_effet', '2020-01-01',
           'nb_matchs_fermes', 99, 'correction_matchs', 0)), current_date) e),
c(ordre, nom, ok) as (values
  (1, 'fonction présente une seule fois, mêmes paramètres', (select count(*) from f) = 1
      and (select pg_get_function_identity_arguments(oid) from f) like 's sanctions_discipline, p_date date, OUT matchs_purges integer, OUT matchs_restants integer, OUT matchs_a_preciser integer, OUT matchs_sans_feuille integer, OUT suspendu boolean, OUT terminee boolean'),
  (2, 'protégée (security definer, search_path vide)', (select bool_and(prosecdef and proconfig @> array['search_path=""']) from f)),
  (3, 'lit la vraie feuille (stats_match, seuil de 5 joueurs avec minutes)',
      (select prosrc like '%from public.stats_match st where st.match_id = m.id) as feuille%' and prosrc like '%>= 5%' from f)),
  (4, 'fermée aux visiteurs et aux comptes connectés',
      not has_function_privilege('anon', 'public.discipline_etat_ligne(public.sanctions_discipline, date)', 'execute')
      and not has_function_privilege('authenticated', 'public.discipline_etat_ligne(public.sanctions_discipline, date)', 'execute')),
  (5, 'les 3 fonctions de lecture restent ouvertes aux connectés seulement',
      has_function_privilege('authenticated', 'public.discipline_etat_sanctions(date)', 'execute')
      and has_function_privilege('authenticated', 'public.discipline_mes_sanctions(date)', 'execute')
      and has_function_privilege('authenticated', 'public.discipline_suspensions(date)', 'execute')
      and not has_function_privilege('anon', 'public.discipline_etat_sanctions(date)', 'execute')
      and not has_function_privilege('anon', 'public.discipline_mes_sanctions(date)', 'execute')
      and not has_function_privilege('anon', 'public.discipline_suspensions(date)', 'execute')),
  (6, 'décompte réel identique au calcul attendu (' || (select purges from attendu) || ' purges, '
        || (select sans_feuille from attendu) || ' sans feuille)',
      (select purges from calcule) = (select purges from attendu)
      and (select sans_feuille from calcule) = (select sans_feuille from attendu)))
select ordre, nom, case when ok then 'ok' else 'ÉCHEC' end as resultat from c
union all
select 99, 'TOTAL ' || count(*) filter (where ok) || '/' || count(*), '' from c
order by 1;
