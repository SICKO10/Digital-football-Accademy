do $$ begin raise exception 'ANNULATION BLOQUÉE : ce fichier ne se lance que sur demande explicite de Claude, après un problème constaté. Retirer cette ligne pour l''exécuter.'; end $$;

-- =====================================================================
-- Annulation du lot 1 (PLAN-rpe-automatique.md) : NE PAS EXÉCUTER
-- sauf problème constaté et décision prise ensemble. À accompagner du
-- retour en arrière du code (sinon la fenêtre joueur appelle des
-- fonctions qui n'existent plus).
--
-- Partie A : arrête le mécanisme (fonctions, déclencheur, règles
-- restrictives). Aucune donnée perdue : les demandes automatiques déjà
-- créées restent des demandes normales.
--
-- Partie B : retire les colonnes et la table des numéros. Refuse de
-- s'appliquer si elles contiennent déjà des données (elles seraient
-- perdues).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Partie A
-- ---------------------------------------------------------------------
begin;

drop function if exists public.rpe_suivi_equipe(uuid, date);
drop function if exists public.telephone_coach(uuid);
drop function if exists public.rpe_declarer(uuid, text);
drop function if exists public.rpe_mes_demandes();
drop function if exists public.rpe_demande_en_attente(uuid, uuid);
drop function if exists public.rpe_auto_creer(uuid, uuid);
drop function if exists public.rpe_date_fr(date);
drop function if exists public.rpe_heure_envoi(date, text);

drop trigger if exists charge_travail_reglages_rpe_auto_depuis on public.charge_travail_reglages;
drop function if exists public.charge_travail_reglages_rpe_auto_depuis();

drop policy if exists demande_auto_du_meme_educateur_ajout on public.seances_notes_demandes;
drop policy if exists demande_auto_du_meme_educateur_modif on public.seances_notes_demandes;

commit;

-- ---------------------------------------------------------------------
-- Partie B
-- ---------------------------------------------------------------------
begin;

do $$
begin
  if exists (select 1 from public.seances_notes_demandes where auto)
     or exists (select 1 from public.seances_notes_absences where motif is not null)
     or exists (select 1 from public.disponibilites where source <> 'sondage')
     or exists (select 1 from public.charge_travail_reglages where rpe_auto or rpe_auto_depuis is not null)
     or exists (select 1 from public.educateur_contact_joueurs) then
    raise exception 'ARRÊT : des données du RPE automatique existent déjà (demandes, déclarations ou numéros). Partie B non appliquée, rien n''a été retiré. La partie A suffit à arrêter le mécanisme.';
  end if;
end $$;

drop table if exists public.educateur_contact_joueurs;

drop index if exists public.seances_notes_demandes_auto_un_par_seance;
alter table public.seances_notes_demandes drop constraint if exists seances_notes_demandes_cibles_source_check;
alter table public.seances_notes_demandes drop column if exists cibles_source, drop column if exists auto;

alter table public.seances_notes_absences drop constraint if exists seances_notes_absences_motif_check;
alter table public.seances_notes_absences drop column if exists motif;

alter table public.disponibilites drop constraint if exists disponibilites_source_check;
alter table public.disponibilites drop column if exists source;

alter table public.charge_travail_reglages drop column if exists rpe_auto_depuis, drop column if exists rpe_auto;

commit;
