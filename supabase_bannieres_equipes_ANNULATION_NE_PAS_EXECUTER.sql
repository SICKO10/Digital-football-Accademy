-- ============================================================================
-- ANNULATION de supabase_bannieres_equipes.sql : NE PAS EXÉCUTER
-- ----------------------------------------------------------------------------
-- À lancer seulement si Claude le demande, après une sauvegarde.
-- Retire les règles et la fonction des bannières photo. Les autres stockages
-- et leurs règles ne sont pas touchés.
--
-- Le stockage « bannieres-equipes » lui-même reste en place : Supabase refuse
-- de supprimer un stockage par SQL. Une fois ce fichier exécuté, plus personne
-- ne peut y voir une photo. Pour le faire disparaître : tableau de bord Supabase, Storage,
-- bannieres-equipes, vider puis supprimer.
-- ============================================================================

begin;

drop policy if exists bannieres_equipes_lecture           on storage.objects;
drop policy if exists bannieres_equipes_ajout             on storage.objects;
drop policy if exists bannieres_equipes_modif             on storage.objects;
drop policy if exists bannieres_equipes_suppression       on storage.objects;
drop policy if exists bannieres_equipes_garde_lecture     on storage.objects;
drop policy if exists bannieres_equipes_garde_ajout       on storage.objects;
drop policy if exists bannieres_equipes_garde_modif       on storage.objects;
drop policy if exists bannieres_equipes_garde_suppression on storage.objects;

drop function if exists public.secu_banniere_equipe(text, boolean);

commit;
