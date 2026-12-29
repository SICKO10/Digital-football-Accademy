-- ============================================================================
-- ANNULATION de supabase_bannieres_clubs.sql : NE PAS EXÉCUTER
-- ----------------------------------------------------------------------------
-- À lancer seulement si Claude le demande, après une sauvegarde.
-- Retire les règles et la fonction des bannières personnalisées des clubs.
-- Les autres stockages (dont bannieres-equipes) et leurs règles ne sont pas
-- touchés.
--
-- Le stockage « bannieres-clubs » lui-même reste en place : Supabase refuse
-- de supprimer un stockage par SQL. Une fois ce fichier exécuté, plus personne
-- ne peut y voir une photo et les clubs retrouvent les photos Digital Football.
-- Pour le faire disparaître : tableau de bord Supabase, Storage,
-- bannieres-clubs, vider puis supprimer.
-- ============================================================================

begin;

drop policy if exists bannieres_clubs_lecture           on storage.objects;
drop policy if exists bannieres_clubs_ajout             on storage.objects;
drop policy if exists bannieres_clubs_modif             on storage.objects;
drop policy if exists bannieres_clubs_suppression       on storage.objects;
drop policy if exists bannieres_clubs_garde_lecture     on storage.objects;
drop policy if exists bannieres_clubs_garde_ajout       on storage.objects;
drop policy if exists bannieres_clubs_garde_modif       on storage.objects;
drop policy if exists bannieres_clubs_garde_suppression on storage.objects;

drop function if exists public.secu_banniere_club(text, boolean);

commit;
