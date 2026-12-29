-- Stat équipe — noms de compétition en double (PLAN-stat-equipe-categories.md, bloc 0)
-- LECTURE SEULE : ne modifie rien. Peut être relancé à tout moment.
--
-- Cause du doublon « Amical » dans les filtres de Stat équipe : le nom de la
-- compétition est un texte libre saisi sur chaque match (matchs_equipe.competition).
-- Deux saisies qui ne diffèrent que par une espace en trop, ou par la casse,
-- font deux boutons de filtre.

-- 1. Groupes de noms qui n'en font qu'un après nettoyage (espaces et casse).
--    Résultat attendu aujourd'hui : 1 groupe (« amical », 2 variantes, 21 matchs).
select lower(regexp_replace(btrim(competition), '\s+', ' ', 'g')) as nom_nettoye,
       array_agg(distinct '[' || competition || ']') as variantes_en_base,
       count(*) as nb_matchs
from public.matchs_equipe
where competition is not null
group by 1
having count(distinct competition) > 1
order by nb_matchs desc;

-- 2. Lignes précises que le correctif nettoierait (espaces au début, à la fin
--    ou en double). Résultat attendu aujourd'hui : 1 ligne ('[Amical ]' → '[Amical]').
select id,
       '[' || competition || ']' as nom_en_base,
       '[' || regexp_replace(btrim(competition), '\s+', ' ', 'g') || ']' as nom_apres_correctif,
       created_at::date as saisi_le
from public.matchs_equipe
where competition is distinct from regexp_replace(btrim(competition), '\s+', ' ', 'g')
order by created_at;
