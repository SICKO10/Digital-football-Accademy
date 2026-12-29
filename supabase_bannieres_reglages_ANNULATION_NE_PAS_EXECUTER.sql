-- ============================================================================
-- ANNULATION de supabase_bannieres_reglages.sql : NE PAS EXÉCUTER
-- ----------------------------------------------------------------------------
-- À lancer seulement si Claude le demande, après une sauvegarde.
-- Retire la fonction des couleurs posées par Digital Football et la table des
-- réglages du voile (les réglages enregistrés sont PERDUS ; les clubs
-- retrouvent le voile standard). Les couleurs déjà posées sur les clubs
-- restent telles quelles. Rien d'autre n'est touché.
--
-- La ligne suivante bloque volontairement le fichier : Claude la retirera
-- seulement s'il faut vraiment annuler.
-- ============================================================================

do $$ begin raise exception 'Fichier d''annulation : ne pas exécuter sans demande de Claude. Rien n''a été changé.'; end $$;

begin;

drop table if exists public.bannieres_clubs_reglages;
drop function if exists public.bannieres_clubs_reglages_date();
drop function if exists public.admin_identite_club(uuid, text, text);

commit;
