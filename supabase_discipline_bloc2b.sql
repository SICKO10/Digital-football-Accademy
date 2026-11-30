-- ============================================================================
-- Discipline, bloc 2b (PLAN-discipline.md) : 2026-11-27
-- ----------------------------------------------------------------------------
-- Correction de la règle de purge : elle lit la vraie feuille de match.
--
-- Avant : la purge lisait stats_match_joueur, qui n'est qu'une copie partielle
-- de la feuille (remplie seulement par « remonter les stats »). Une seule ligne
-- copiée suffisait à faire passer un match pour « avec feuille » : tous les
-- autres joueurs étaient alors comptés absents, donc purgés à tort.
--
-- Après : la feuille est celle que saisit l'éducateur (stats_match).
--   - Feuille complète = au moins 5 joueurs avec des minutes, et au moins
--     autant de joueurs avec minutes que de joueurs notés sans minutes
--     (buteur, passeur, carton). Une liste de buteurs seule ne dit pas qui
--     était absent : le match reste « sans feuille » et ne purge pas.
--   - Le joueur est présent s'il a n'importe quelle ligne sur la feuille
--     (même 0 minute : remplaçant non entré), ou une ligne dans l'ancienne
--     copie stats_match_joueur. Une présence en plus ne fait que retarder la
--     purge : le doute ne libère jamais un joueur.
--   - stats_match_joueur ne peut donc plus créer de purge à elle seule (elle
--     est modifiable par tout compte connecté, voir PLAN-discipline.md).
--
-- Seule la fonction interne discipline_etat_ligne change (même nom, mêmes
-- paramètres, mêmes sorties). Aucune table, aucune règle, aucun droit modifié.
-- 0 sanction en base au 2026-11-27 : rien de déjà affiché ne bouge.
-- ============================================================================

create or replace function public.discipline_etat_ligne(
  s public.sanctions_discipline, p_date date,
  out matchs_purges integer, out matchs_restants integer,
  out matchs_a_preciser integer, out matchs_sans_feuille integer,
  out suspendu boolean, out terminee boolean)
language plpgsql
stable
security definer
set search_path to ''
as $$
begin
  select count(*) filter (where x.officiel and x.feuille and not x.present),
         count(*) filter (where not x.officiel and x.comp <> 'amical' and not x.present),
         count(*) filter (where x.officiel and not x.feuille)
    into matchs_purges, matchs_a_preciser, matchs_sans_feuille
    from (
      select lower(btrim(coalesce(m.competition, ''))) as comp,
             lower(btrim(coalesce(m.competition, ''))) in ('championnat', 'coupe') as officiel,
             (select count(*) filter (where coalesce(st.minutes, 0) > 0) >= 5
                     and count(*) filter (where coalesce(st.minutes, 0) > 0)
                         >= count(*) filter (where coalesce(st.minutes, 0) <= 0
                                               and (coalesce(st.buts, 0) > 0 or coalesce(st.passes_dec, 0) > 0
                                                    or coalesce(st.carton_jaune, false) or coalesce(st.carton_rouge, false)))
                from public.stats_match st where st.match_id = m.id) as feuille,
             (exists (select 1 from public.stats_match st
                       where st.match_id = m.id and st.joueur_id = s.equipe_joueur_id)
              or exists (select 1 from public.stats_match_joueur sj
                          where sj.match_id = m.id
                            and (sj.joueur_id = s.equipe_joueur_id or sj.joueur_id = s.joueur_id))) as present
        from public.matchs_equipe m
       where ((s.club_categorie_id is not null and m.club_categorie_id = s.club_categorie_id)
              or (s.club_categorie_id is null and s.educateur_id is not null
                  and m.educateur_id = s.educateur_id and m.club_categorie_id is null))
         and m.date >= s.date_effet
         and m.date <= current_date
         and m.score_nous is not null
         and m.score_eux is not null
    ) x;

  -- Joueur plus relié à rien : impossible de savoir s'il était sur la feuille.
  if s.equipe_joueur_id is null and s.joueur_id is null then
    matchs_purges := 0;
  end if;

  matchs_restants := case when s.nb_matchs_fermes is null then null
                          else greatest(s.nb_matchs_fermes - matchs_purges - s.correction_matchs, 0) end;
  suspendu := s.statut = 'active'
              and coalesce(p_date, current_date) >= s.date_effet
              and ((matchs_restants is not null and matchs_restants > 0)
                   or (s.date_fin is not null and coalesce(p_date, current_date) <= s.date_fin));
  terminee := s.statut = 'active'
              and coalesce(matchs_restants, 0) = 0
              and (s.date_fin is null or coalesce(p_date, current_date) > s.date_fin);
end;
$$;

-- Droits inchangés (fonction interne, appelée seulement par les 3 fonctions de lecture).
revoke all on function public.discipline_etat_ligne(public.sanctions_discipline, date) from public, anon, authenticated;
