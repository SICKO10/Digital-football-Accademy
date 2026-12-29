-- ============================================================================
-- ANNULATION de supabase_nutrition_mineurs.sql : NE PAS EXÉCUTER
-- ----------------------------------------------------------------------------
-- À lancer seulement si Claude le demande, après une sauvegarde.
-- Retire la table des réglages et les quatre fonctions de la protection des
-- mineurs en Nutrition. Les réglages déjà décidés par les éducateurs ou les
-- clubs seraient perdus. Les données nutrition des joueurs (profil, journal,
-- poids) ne sont pas touchées.
-- Attention : si l'écran du lot 6b est déjà en ligne, il retombe sur l'âge
-- saisi en Nutrition seulement.
--
-- La ligne suivante bloque volontairement le fichier : Claude la retirera
-- seulement s'il faut vraiment annuler.
-- ============================================================================

do $$ begin raise exception 'Fichier d''annulation : ne pas exécuter sans demande de Claude. Rien n''a été changé.'; end $$;

begin;

drop function if exists public.nutrition_regler_chiffres(uuid, boolean);
drop function if exists public.nutrition_etat_chiffres(uuid);
drop policy if exists nutrition_reglages_lecture on public.nutrition_reglages_joueur;
drop table if exists public.nutrition_reglages_joueur;
drop function if exists public.nutrition_peut_regler(uuid);
drop function if exists public.joueur_est_mineur(uuid);

commit;
