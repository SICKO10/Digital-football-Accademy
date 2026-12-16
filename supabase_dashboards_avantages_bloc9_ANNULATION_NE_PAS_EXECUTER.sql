-- Dashboards et avantages — BLOC 9 : ANNULATION.
-- NE PAS EXÉCUTER sauf demande explicite après un problème avec mes_economies().
-- Effet : retire la fonction mes_economies(). Aucune table n'est touchée,
-- aucun achat n'est effacé. L'encadré « Ce que j'ai économisé » (bloc 10),
-- s'il est en ligne, disparaît simplement (il est caché quand rien ne revient).

-- Sécurité : la ligne suivante bloque l'exécution. La retirer seulement
-- après décision explicite.
do $$ begin raise exception 'ARRÊT : fichier d''annulation, ne pas exécuter sans décision explicite.'; end $$;

begin;
drop function if exists public.mes_economies();
commit;
