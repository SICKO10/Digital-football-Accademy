-- Stat équipe — nettoyage des espaces dans les noms de compétition
-- (PLAN-stat-equipe-categories.md, bloc 0). FACULTATIF : l'affichage regroupe déjà
-- ces noms ; ce correctif ne fait que rendre la base propre.
--
-- À lancer par Kevin, après ~/Sauvegardes-DigitalFootball/sauvegarder.sh.
-- Ne touche que matchs_equipe.competition, et seulement les lignes dont le nom
-- change réellement (espaces au début, à la fin ou en double). La casse n'est pas
-- modifiée. Aucune autre colonne, aucune autre table.
-- Effet de bord attendu : la colonne updated_at des lignes touchées passe à
-- maintenant (déclencheur trg_matchs_equipe_updated_at).
--
-- Avant de lancer : exécuter supabase_stat_equipe_competitions_lecture.sql.
-- Résultat attendu aujourd'hui : 1 ligne touchée ('Amical ' devient 'Amical').

begin;

do $$
declare
  nb integer;
begin
  select count(*) into nb
  from public.matchs_equipe
  where competition is distinct from regexp_replace(btrim(competition), '\s+', ' ', 'g');
  if nb > 25 then
    raise exception 'ARRÊT : % lignes seraient modifiées (25 maximum attendu). Rien n''a été modifié, à vérifier avec Claude.', nb;
  end if;
end $$;

update public.matchs_equipe
set competition = regexp_replace(btrim(competition), '\s+', ' ', 'g')
where competition is distinct from regexp_replace(btrim(competition), '\s+', ' ', 'g');

-- Vérification : doit renvoyer 0 ligne (sinon le correctif est incomplet).
select count(*) as lignes_restantes_a_nettoyer
from public.matchs_equipe
where competition is distinct from regexp_replace(btrim(competition), '\s+', ' ', 'g');

commit;
