-- ============================================================================
-- NE PAS EXÉCUTER sauf décision explicite de rendre aux éducateurs de club le
-- droit de saisir, modifier et annuler une sanction (et de traiter une alerte).
-- Rétablit les 5 règles d'origine du bloc 1, puis supprime la fonction ajoutée.
-- Aucune donnée n'est touchée.
-- ============================================================================
begin;

drop policy if exists sd_ajout on public.sanctions_discipline;
create policy sd_ajout on public.sanctions_discipline
  for insert to authenticated
  with check (public.secu_discipline_droit(club_id, equipe_joueur_id, joueur_id, educateur_id, categorie_cle, 'saisie'));

drop policy if exists sd_modif on public.sanctions_discipline;
create policy sd_modif on public.sanctions_discipline
  for update to authenticated
  using (public.secu_discipline_droit(club_id, equipe_joueur_id, joueur_id, educateur_id, categorie_cle, 'saisie'))
  with check (public.secu_discipline_droit(club_id, equipe_joueur_id, joueur_id, educateur_id, categorie_cle, 'saisie'));

drop policy if exists sdi_ajout on public.sanctions_discipline_interne;
create policy sdi_ajout on public.sanctions_discipline_interne
  for insert to authenticated
  with check (exists (select 1 from public.sanctions_discipline s
                      where s.id = sanction_id and s.statut = 'active'
                        and public.secu_discipline_droit(s.club_id, s.equipe_joueur_id, s.joueur_id,
                                                         s.educateur_id, s.categorie_cle, 'saisie')));

drop policy if exists sdi_modif on public.sanctions_discipline_interne;
create policy sdi_modif on public.sanctions_discipline_interne
  for update to authenticated
  using (exists (select 1 from public.sanctions_discipline s
                 where s.id = sanction_id and s.statut = 'active'
                   and public.secu_discipline_droit(s.club_id, s.equipe_joueur_id, s.joueur_id,
                                                    s.educateur_id, s.categorie_cle, 'saisie')))
  with check (exists (select 1 from public.sanctions_discipline s
                      where s.id = sanction_id and s.statut = 'active'
                        and public.secu_discipline_droit(s.club_id, s.equipe_joueur_id, s.joueur_id,
                                                         s.educateur_id, s.categorie_cle, 'saisie')));

drop policy if exists adt_ajout on public.alertes_discipline_traitees;
create policy adt_ajout on public.alertes_discipline_traitees
  for insert to authenticated
  with check (public.secu_discipline_droit(club_id, equipe_joueur_id, joueur_id, educateur_id, categorie_cle, 'saisie'));

drop function if exists public.secu_discipline_decision(uuid, uuid);
commit;
