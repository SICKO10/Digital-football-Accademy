-- ============================================================================
-- Discipline : la décision de sanction est réservée au club (2026-11-30)
-- ----------------------------------------------------------------------------
-- Règle voulue par Kevin : seul le compte club ou le président décide d'une
-- sanction (saisir, modifier, annuler, « pas de sanction »). L'éducateur d'un
-- club ne le peut plus. Un éducateur SANS club garde la saisie sur ses joueurs.
-- Le forçage d'une convocation reste ouvert à l'éducateur (règle inchangée).
--
-- Ce que fait ce fichier :
--   1. crée une fonction secu_discipline_decision (même forme que
--      secu_discipline_droit, sans la branche « éducateur du joueur »);
--   2. remplace 5 règles : sd_ajout, sd_modif, sdi_ajout, sdi_modif, adt_ajout.
-- Rien d'autre n'est touché : aucune table, aucune donnée, aucun déclencheur,
-- et les lectures restent identiques.
-- Avant : sauvegarde (~/Sauvegardes-DigitalFootball/sauvegarder.sh), puis
-- empreinte (supabase_discipline_decision_club_empreinte.sql), appliquer ce
-- fichier, relancer l'empreinte, puis lancer la vérification.
-- ============================================================================
begin;

create or replace function public.secu_discipline_decision(
  p_club_id uuid, p_educateur_id uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select auth.uid() is not null
    and (
      (p_club_id is null and p_educateur_id is not null and p_educateur_id = auth.uid())
      or (p_club_id is not null and public.secu_club_ou_president(p_club_id))
    )
$$;

revoke all on function public.secu_discipline_decision(uuid, uuid) from public, anon;
grant execute on function public.secu_discipline_decision(uuid, uuid) to authenticated;

drop policy if exists sd_ajout on public.sanctions_discipline;
create policy sd_ajout on public.sanctions_discipline
  for insert to authenticated
  with check (public.secu_discipline_decision(club_id, educateur_id));

drop policy if exists sd_modif on public.sanctions_discipline;
create policy sd_modif on public.sanctions_discipline
  for update to authenticated
  using (public.secu_discipline_decision(club_id, educateur_id))
  with check (public.secu_discipline_decision(club_id, educateur_id));

drop policy if exists sdi_ajout on public.sanctions_discipline_interne;
create policy sdi_ajout on public.sanctions_discipline_interne
  for insert to authenticated
  with check (exists (select 1 from public.sanctions_discipline s
                      where s.id = sanction_id and s.statut = 'active'
                        and public.secu_discipline_decision(s.club_id, s.educateur_id)));

drop policy if exists sdi_modif on public.sanctions_discipline_interne;
create policy sdi_modif on public.sanctions_discipline_interne
  for update to authenticated
  using (exists (select 1 from public.sanctions_discipline s
                 where s.id = sanction_id and s.statut = 'active'
                   and public.secu_discipline_decision(s.club_id, s.educateur_id)))
  with check (exists (select 1 from public.sanctions_discipline s
                      where s.id = sanction_id and s.statut = 'active'
                        and public.secu_discipline_decision(s.club_id, s.educateur_id)));

drop policy if exists adt_ajout on public.alertes_discipline_traitees;
create policy adt_ajout on public.alertes_discipline_traitees
  for insert to authenticated
  with check (public.secu_discipline_decision(club_id, educateur_id));

commit;
