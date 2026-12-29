-- ============================================================================
-- ANNULATION de supabase_logo_club.sql : NE PAS EXÉCUTER
-- ----------------------------------------------------------------------------
-- À lancer seulement si Claude le demande, après une sauvegarde.
-- Retire la fonction du logo posé par Digital Football. Les logos déjà posés
-- sur les clubs restent tels quels. Rien d'autre n'est touché.
--
-- La ligne suivante bloque volontairement le fichier : Claude la retirera
-- seulement s'il faut vraiment annuler.
-- ============================================================================

do $$ begin raise exception 'Fichier d''annulation : ne pas exécuter sans demande de Claude. Rien n''a été changé.'; end $$;

begin;

drop function if exists public.admin_logo_club(uuid, text);

commit;
