-- Espace sponsor, étape 1 — ANNULATION COMPLÈTE.
--
-- ⚠ NE PAS EXÉCUTER sauf décision explicite de Kevin, après une sauvegarde
-- Supabase (~/Sauvegardes-DigitalFootball/sauvegarder.sh).
--
-- Ce fichier est VERROUILLÉ : tel quel, il s'arrête dès la première ligne
-- sans rien modifier. Pour le rendre actif, il faudrait remplacer 'NON' par
-- 'OUI, J''ANNULE L''ESPACE SPONSOR' dans la section 0.
--
-- Ce qu'il supprime DÉFINITIVEMENT :
--  * les 12 fonctions des blocs 2 et 3 ;
--  * les comptes entreprises sponsors, leurs membres et toutes les
--    invitations (tables comptes_sponsors, sponsor_membres_compte,
--    sponsor_invitations) ;
--  * sur les fiches sponsors des clubs : le rattachement au compte, la date
--    de confirmation et le numéro de version (les fiches elles-mêmes restent,
--    avec tout ce que les clubs ont saisi) ;
--  * le déclencheur de version.
-- Ce qu'il rétablit à l'identique d'avant le bloc 1 :
--  * le droit des clubs d'écrire toutes les colonnes de sponsors ;
--  * la contrainte profiles_plan_check (6 plans, sans « sponsor ») ;
--  * handle_new_user (empreinte md5 61fc48d1… contrôlée à la fin).
--
-- Il REFUSE de tourner (rien n'est modifié) s'il existe encore des comptes
-- utilisateurs au plan « sponsor » : il faudrait d'abord décider quoi en
-- faire (les supprimer ou les passer sur un autre plan), cas par cas.
--
-- Tout se fait dans une seule transaction : au moindre contrôle raté, rien
-- n'est modifié.

begin;

-- ─────────────────────────────────────────────────────────────────────────
-- 0. Verrou et contrôles préalables.
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_confirmation constant text := 'NON';   -- seule ligne à changer, sur décision de Kevin
  v_def text;
  v_ap  constant text := $t$array['joueur_starter','joueur_pro','educateur','scout','club','dirigeant','sponsor'];$t$;
  v_nb  int;
begin
  if v_confirmation <> 'OUI, J''ANNULE L''ESPACE SPONSOR' then
    raise exception 'ARRÊT : fichier d''annulation verrouillé. Rien n''a été modifié.';
  end if;

  select count(*) into v_nb from public.profiles where plan = 'sponsor';
  if v_nb > 0 then
    raise exception 'ARRÊT : % compte(s) utilisateur au plan sponsor existent encore. Décider d''abord de leur sort. Rien n''a été modifié.', v_nb;
  end if;

  v_def := pg_get_functiondef('public.handle_new_user()'::regprocedure);
  if (char_length(v_def) - char_length(replace(v_def, v_ap, ''))) / char_length(v_ap) <> 1 then
    raise exception 'ARRÊT : handle_new_user ne contient pas exactement une fois la liste avec « sponsor » (fonction modifiée depuis le bloc 1). Rien n''a été modifié.';
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────
-- 1. Fonctions des blocs 3 et 2.
-- ─────────────────────────────────────────────────────────────────────────
drop function if exists public.confirmer_contrat_sponsor(uuid, integer);
drop function if exists public.fiche_club_sponsor(uuid);
drop function if exists public.mes_clubs_sponsor();
drop function if exists public.accepter_invitation_sponsor(uuid);
drop function if exists public.apercu_invitation_sponsor(uuid);
drop function if exists public.retirer_acces_sponsor(uuid);
drop function if exists public.etats_acces_sponsors(uuid);
drop function if exists public.creer_invitation_sponsor(uuid, text);
drop function if exists public.mon_compte_sponsor();
drop function if exists public.creer_compte_sponsor(text, text, text, text, text, text, text);
drop function if exists public.sponsor_compte_actif_id();
drop function if exists public.sponsor_secteur_regle(text);

-- ─────────────────────────────────────────────────────────────────────────
-- 2. Déclencheur de version, colonnes ajoutées, droits du club.
-- ─────────────────────────────────────────────────────────────────────────
drop trigger if exists sponsors_contrat_version on public.sponsors;
drop function if exists public.sponsors_contrat_version_maj();

alter table public.sponsors
  drop column if exists compte_sponsor_id,
  drop column if exists contrat_confirme_le,
  drop column if exists contrat_version;

-- Retour aux droits d'avant le bloc 1 : INSERT et UPDATE sur toute la table
-- (le retrait global efface aussi les droits colonne par colonne).
revoke insert, update on table public.sponsors from authenticated;
grant insert, update on table public.sponsors to authenticated;

-- ─────────────────────────────────────────────────────────────────────────
-- 3. Tables du bloc 1 (invitations, membres, comptes).
-- ─────────────────────────────────────────────────────────────────────────
drop table if exists public.sponsor_invitations;
drop table if exists public.sponsor_membres_compte;
drop table if exists public.comptes_sponsors;

-- ─────────────────────────────────────────────────────────────────────────
-- 4. Plan « sponsor » retiré : contrainte et handle_new_user d'origine.
-- ─────────────────────────────────────────────────────────────────────────
alter table public.profiles drop constraint profiles_plan_check;
alter table public.profiles add constraint profiles_plan_check
  check (plan = any (array['joueur_starter','joueur_pro','educateur','scout','club','dirigeant']));

do $$
declare
  v_def text := pg_get_functiondef('public.handle_new_user()'::regprocedure);
  v_ap  constant text := $t$array['joueur_starter','joueur_pro','educateur','scout','club','dirigeant','sponsor'];$t$;
  v_av  constant text := $t$array['joueur_starter','joueur_pro','educateur','scout','club','dirigeant'];$t$;
begin
  execute replace(v_def, v_ap, v_av);
end $$;

-- ─────────────────────────────────────────────────────────────────────────
-- 5. Contrôles finaux : tout est annulé si l'un échoue.
-- ─────────────────────────────────────────────────────────────────────────
do $$
begin
  if md5(pg_get_functiondef('public.handle_new_user()'::regprocedure)) <> '61fc48d1108b72884b035f1111a4d365' then
    raise exception 'ARRÊT : handle_new_user ne revient pas exactement au texte d''origine. Rien n''a été modifié.';
  end if;
  if (select pg_get_constraintdef(oid) from pg_constraint
      where conrelid = 'public.profiles'::regclass and conname = 'profiles_plan_check')
     is distinct from
     'CHECK ((plan = ANY (ARRAY[''joueur_starter''::text, ''joueur_pro''::text, ''educateur''::text, ''scout''::text, ''club''::text, ''dirigeant''::text])))' then
    raise exception 'ARRÊT : la contrainte profiles_plan_check ne revient pas au texte d''origine. Rien n''a été modifié.';
  end if;
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public'
               and coalesce(obj_description(p.oid, 'pg_proc'), '') like 'digital-football:espace-sponsor-etape1%') then
    raise exception 'ARRÊT : une fonction marquée espace-sponsor-etape1 existe encore. Rien n''a été modifié.';
  end if;
  if to_regclass('public.comptes_sponsors') is not null
     or to_regclass('public.sponsor_membres_compte') is not null
     or to_regclass('public.sponsor_invitations') is not null then
    raise exception 'ARRÊT : une table de l''espace sponsor existe encore. Rien n''a été modifié.';
  end if;
  if (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'sponsors') <> 26 then
    raise exception 'ARRÊT : sponsors n''a pas retrouvé ses 26 colonnes. Rien n''a été modifié.';
  end if;
  if exists (select 1 from pg_trigger where tgrelid = 'public.sponsors'::regclass and not tgisinternal) then
    raise exception 'ARRÊT : un déclencheur reste sur sponsors. Rien n''a été modifié.';
  end if;
  if not (has_table_privilege('authenticated', 'public.sponsors', 'INSERT')
          and has_table_privilege('authenticated', 'public.sponsors', 'UPDATE')
          and has_table_privilege('authenticated', 'public.sponsors', 'SELECT')
          and has_table_privilege('authenticated', 'public.sponsors', 'DELETE')) then
    raise exception 'ARRÊT : les droits du club sur sponsors ne sont pas rétablis. Rien n''a été modifié.';
  end if;
  if (select count(*) from pg_policies where schemaname = 'public' and tablename = 'sponsors') <> 7 then
    raise exception 'ARRÊT : les 7 policies de sponsors ont changé. Rien n''a été modifié.';
  end if;
  raise notice 'Annulation complète : état d''avant le bloc 1 rétabli.';
end $$;

commit;
