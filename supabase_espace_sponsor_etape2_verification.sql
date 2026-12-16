-- Espace sponsor, étape 2 — VÉRIFICATION (lecture seule, ne modifie rien).
-- Chaque ligne : un contrôle et ok = true / false.
-- Partie 1 : schéma (bloc 1). Partie 2 : offres, consentement, carte (bloc 2).
-- Partie 3 : caisse (bloc 3). Partie 4 : vendeurs (bloc 4).
-- Partie 5 : chiffres, export, purge (bloc 5). 34 contrôles en tout.
-- La partie suivante sera ajoutée au bloc 6.

with
tables_e2(t) as (values
  ('sponsor_reglages'), ('sponsor_offres_qr'), ('avantages_consentements'), ('cartes_avantage'),
  ('jetons_carte'), ('sponsor_passages'), ('sponsor_invitations_vendeurs')),
roles_ouverts(r) as (values ('anon'), ('authenticated'), ('public')),
privs(p) as (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')),
existantes as (select t from tables_e2 where to_regclass('public.' || t) is not null),
fonctions_b2(sig, appli) as (values
  ('public.avantages_aujourdhui()', false), ('public.avantages_ouverts_pour(uuid)', false),
  ('public.avantages_tranche_age(uuid)', false), ('public.avantages_clubs_de(uuid)', false),
  ('public.offre_qr_en_vigueur(uuid)', false), ('public.offre_qr_verifier_regles(uuid)', false),
  ('public.avantages_actifs()', true), ('public.accepter_cgu_sponsor()', true),
  ('public.offre_qr_de_fiche(uuid)', true),
  ('public.sauver_offre_qr(uuid, text, numeric, text, date, date, boolean, boolean)', true),
  ('public.soumettre_offre_qr(uuid)', true), ('public.offres_qr_club(uuid)', true),
  ('public.publier_offre_qr(uuid)', true), ('public.retirer_offre_qr(uuid)', true),
  ('public.activer_avantages()', true), ('public.desactiver_avantages()', true),
  ('public.mes_avantages()', true), ('public.jeton_carte(uuid)', true)),
f2 as (select sig, appli, to_regprocedure(sig)::oid as o from fonctions_b2),
fonctions_b3(sig, appli) as (values
  ('public.caisse_analyser(text, uuid, uuid, boolean)', false),
  ('public.verifier_carte(text)', true), ('public.valider_passage(text, numeric, boolean)', true),
  ('public.annuler_passage(uuid)', true), ('public.mes_passages_recents()', true)),
f3 as (select sig, appli, to_regprocedure(sig)::oid as o from fonctions_b3),
fonctions_b4(sig, appli) as (values
  ('public.sponsor_compte_gerant_id()', false),
  ('public.inviter_vendeur(text)', true), ('public.apercu_invitation_vendeur(uuid)', true),
  ('public.accepter_invitation_vendeur(uuid)', true), ('public.annuler_invitation_vendeur(uuid)', true),
  ('public.retirer_vendeur(uuid)', true), ('public.lister_vendeurs()', true)),
f4 as (select sig, appli, to_regprocedure(sig)::oid as o from fonctions_b4),
etape1_gerant(sig) as (values
  ('public.mes_clubs_sponsor()'), ('public.fiche_club_sponsor(uuid)'), ('public.confirmer_contrat_sponsor(uuid, integer)'),
  ('public.accepter_invitation_sponsor(uuid)'), ('public.mon_compte_sponsor()')),
e1 as (select sig, to_regprocedure(sig)::oid as o from etape1_gerant),
fonctions_b5(sig, appli) as (values
  ('public.stats_bornes(text, date, date, date, date)', false), ('public.stats_fiche_acces(uuid)', false),
  ('public.purger_liens_passages(boolean)', false),
  ('public.stats_partenariat(uuid, text, date, date)', true), ('public.stats_comparaison_clubs(text, date, date)', true),
  ('public.export_passages_partenariat(uuid, text, date, date)', true)),
f5 as (select sig, appli, to_regprocedure(sig)::oid as o from fonctions_b5)
select 'P1.01 tables créées (7)' as controle,
       (select count(*) from existantes) = 7 as ok
union all
select 'P1.02 RLS activée sur les 7 tables',
       (select count(*) from pg_class where oid in (select to_regclass('public.' || t) from existantes) and relrowsecurity) = 7
union all
select 'P1.03 aucune policy sur les 7 tables',
       (select count(*) from existantes) = 7
       and not exists (select 1 from pg_policies where schemaname = 'public' and tablename in (select t from tables_e2))
union all
select 'P1.04 aucun droit direct anon / authenticated / public sur les 7 tables',
       (select count(*) from existantes) = 7
       and not exists (select 1 from existantes, roles_ouverts, privs
                       where has_table_privilege(r, 'public.' || t, p))
       and not exists (select 1 from existantes, roles_ouverts
                       where has_any_column_privilege(r, 'public.' || t, 'SELECT')
                          or has_any_column_privilege(r, 'public.' || t, 'INSERT')
                          or has_any_column_privilege(r, 'public.' || t, 'UPDATE'))
union all
select 'P1.05 interrupteur : une seule ligne, éteint',
       to_regclass('public.sponsor_reglages') is not null
       and (xpath('/row/n/text()', query_to_xml(
             'select count(*) as n from public.sponsor_reglages where avantages_actifs = false', false, true, '')))[1]::text = '1'
       and (xpath('/row/n/text()', query_to_xml(
             'select count(*) as n from public.sponsor_reglages', false, true, '')))[1]::text = '1'
union all
select 'P1.06 rôle vendeur accepté dans sponsor_membres_compte',
       exists (select 1 from pg_constraint
               where conrelid = 'public.sponsor_membres_compte'::regclass
                 and conname = 'sponsor_membres_compte_role_check'
                 and pg_get_constraintdef(oid) like '%gerant%'
                 and pg_get_constraintdef(oid) like '%vendeur%')
union all
select 'P1.07 colonne comptes_sponsors.cgu_acceptees_le présente',
       exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name = 'comptes_sponsors' and column_name = 'cgu_acceptees_le')
union all
select 'P1.08 comptes_sponsors toujours fermée (anon / authenticated)',
       not exists (select 1 from roles_ouverts
                   where has_any_column_privilege(r, 'public.comptes_sponsors', 'SELECT')
                      or has_any_column_privilege(r, 'public.comptes_sponsors', 'UPDATE')
                      or has_any_column_privilege(r, 'public.comptes_sponsors', 'INSERT'))
union all
select 'P1.09 une seule offre active par fiche (index E1)',
       to_regclass('public.sponsor_offres_qr_une_active') is not null
union all
select 'P1.10 une seule invitation vendeur en attente par e-mail',
       to_regclass('public.sponsor_invitations_vendeurs_une_attente') is not null
union all
select 'P1.11 marqueur etape2 sur les 7 tables',
       (select count(*) from existantes
        where obj_description(to_regclass('public.' || t), 'pg_class') = 'digital-football:espace-sponsor-etape2') = 7
union all
select 'P1.12 aucun sponsor ni membre ne peut écrire en direct dans sponsor_membres_compte',
       not exists (select 1 from roles_ouverts
                   where has_table_privilege(r, 'public.sponsor_membres_compte', 'INSERT')
                      or has_table_privilege(r, 'public.sponsor_membres_compte', 'UPDATE'))
-- ── Partie 2 : bloc 2 ──
union all
select 'P2.01 fonctions du bloc 2 créées (12 appli + 6 internes)',
       (select count(o) from f2) = 18
union all
select 'P2.02 anon et public ne peuvent exécuter aucune fonction du bloc 2',
       (select count(o) from f2) = 18
       and not exists (select 1 from f2 where has_function_privilege('anon', o, 'EXECUTE'))
       and not exists (select 1 from f2 join pg_proc p on p.oid = f2.o,
                              aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                       where a.grantee = 0 and a.privilege_type = 'EXECUTE')
union all
select 'P2.03 authenticated exécute les 12 de l''appli et aucune interne',
       (select count(o) from f2) = 18
       and not exists (select 1 from f2 where has_function_privilege('authenticated', o, 'EXECUTE') <> appli)
union all
select 'P2.04 search_path vide, marqueur etape2, SECURITY DEFINER attendu',
       (select count(o) from f2) = 18
       and not exists (select 1 from f2 join pg_proc p on p.oid = f2.o
                       where not coalesce(p.proconfig @> array['search_path=""'], false)
                          or coalesce(obj_description(p.oid, 'pg_proc'), '') not like 'digital-football:espace-sponsor-etape2%'
                          or p.prosecdef <> (f2.sig <> 'public.avantages_aujourdhui()'))
union all
select 'P2.05 aucun champ d''identité, de contact ou de QR renvoyé (hors jeton_carte)',
       (select count(o) from f2) = 18
       and not exists (select 1 from f2
                       where appli
                         and (lower(pg_get_function_result(o)) ~ '\m(adherent_id|user_id|code_carte|date_naissance|prenom|nom|photo_url|notes|acces_token|siret|email|testeurs|role|carte_id|club_id|contact_[a-z_]+)\M'
                              or (sig <> 'public.jeton_carte(uuid)' and lower(pg_get_function_result(o)) ~ '\m(jeton|code_court)\M')))
union all
select 'P2.06 cartes et achats reliés aux clubs de l''appli (profiles), plus à l''ancienne table clubs',
       (select confrelid from pg_constraint where conname = 'cartes_avantage_club_id_fkey'
          and conrelid = to_regclass('public.cartes_avantage')) = 'public.profiles'::regclass
       and (select confrelid from pg_constraint where conname = 'sponsor_passages_club_id_fkey'
              and conrelid = to_regclass('public.sponsor_passages')) = 'public.profiles'::regclass
union all
select 'P2.07 liste des testeurs présente (au plus 20 comptes)',
       case when exists (select 1 from information_schema.columns
                         where table_schema = 'public' and table_name = 'sponsor_reglages' and column_name = 'testeurs')
            then coalesce((xpath('/row/n/text()', query_to_xml(
                   'select count(*) as n from public.sponsor_reglages where cardinality(testeurs) <= 20', false, true, '')))[1]::text, '0') = '1'
            else false end
-- ── Partie 3 : bloc 3 (caisse) ──
union all
select 'P3.01 fonctions de la caisse créées (4 appli + 1 interne)',
       (select count(o) from f3) = 5
union all
select 'P3.02 anon et public n''exécutent rien ; authenticated les 4 de l''appli, pas l''interne',
       (select count(o) from f3) = 5
       and not exists (select 1 from f3 where has_function_privilege('anon', o, 'EXECUTE'))
       and not exists (select 1 from f3 join pg_proc p on p.oid = f3.o,
                              aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                       where a.grantee = 0 and a.privilege_type = 'EXECUTE')
       and not exists (select 1 from f3 where has_function_privilege('authenticated', o, 'EXECUTE') <> appli)
union all
select 'P3.03 search_path vide, marqueur etape2, SECURITY DEFINER',
       (select count(o) from f3) = 5
       and not exists (select 1 from f3 join pg_proc p on p.oid = f3.o
                       where not coalesce(p.proconfig @> array['search_path=""'], false)
                          or coalesce(obj_description(p.oid, 'pg_proc'), '') not like 'digital-football:espace-sponsor-etape2%'
                          or not p.prosecdef)
union all
select 'P3.04 la caisse ne renvoie ni adhérent, ni QR, ni vendeur, ni contact',
       (select count(o) from f3) = 5
       and not exists (select 1 from f3
                       where appli
                         and lower(pg_get_function_result(o)) ~ '\m(adherent|adherent_id|user_id|code_carte|date_naissance|prenom|nom|photo_url|notes|acces_token|siret|email|testeurs|role|carte_id|club_id|jeton|jeton_id|code_court|saisi_par|annule_par|compte_sponsor_id|contact_[a-z_]+)\M')
union all
select 'P3.05 QR relié à son achat (jetons_carte.passage_id marqué)',
       exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name = 'jetons_carte' and column_name = 'passage_id')
       and coalesce(col_description(to_regclass('public.jetons_carte'),
             (select attnum from pg_attribute where attrelid = to_regclass('public.jetons_carte') and attname = 'passage_id')), '')
           = 'digital-football:espace-sponsor-etape2'
-- ── Partie 4 : bloc 4 (vendeurs) ──
union all
select 'P4.01 fonctions des vendeurs créées (6 appli + 1 interne)',
       (select count(o) from f4) = 7
union all
select 'P4.02 anon et public n''exécutent rien ; authenticated les 6 de l''appli, pas l''interne',
       (select count(o) from f4) = 7
       and not exists (select 1 from f4 where has_function_privilege('anon', o, 'EXECUTE'))
       and not exists (select 1 from f4 join pg_proc p on p.oid = f4.o,
                              aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                       where a.grantee = 0 and a.privilege_type = 'EXECUTE')
       and not exists (select 1 from f4 where has_function_privilege('authenticated', o, 'EXECUTE') <> appli)
union all
select 'P4.03 search_path vide, marqueur etape2, SECURITY DEFINER',
       (select count(o) from f4) = 7
       and not exists (select 1 from f4 join pg_proc p on p.oid = f4.o
                       where not coalesce(p.proconfig @> array['search_path=""'], false)
                          or coalesce(obj_description(p.oid, 'pg_proc'), '') not like 'digital-football:espace-sponsor-etape2%'
                          or not p.prosecdef)
union all
select 'P4.04 aucun identifiant, SIRET, contact ni donnée d''adhérent renvoyé (hors nom et e-mail des vendeurs)',
       (select count(o) from f4) = 7
       and not exists (select 1 from f4
                       where appli
                         and lower(pg_get_function_result(o)) ~ '\m(adherent|adherent_id|user_id|acceptee_par|cree_par|code_carte|date_naissance|prenom|nom|email|photo_url|notes|acces_token|siret|testeurs|role|carte_id|club_id|code_court|saisi_par|compte_sponsor_id|compte_id|contact_[a-z_]+)\M')
union all
select 'P4.05 étape 1 réservée au gérant (contrats, versements, rattachement, données du compte)',
       (select count(o) from e1) = 5
       and not exists (select 1 from e1 join pg_proc p on p.oid = e1.o
                       where p.prosrc !~ 'gerant'
                          or has_function_privilege('anon', e1.o, 'EXECUTE')
                          or not has_function_privilege('authenticated', e1.o, 'EXECUTE')
                          or coalesce(obj_description(p.oid, 'pg_proc'), '') not like 'digital-football:espace-sponsor-etape1%')
       and not exists (select 1 from e1 join pg_proc p on p.oid = e1.o
                       where e1.sig in ('public.mes_clubs_sponsor()', 'public.fiche_club_sponsor(uuid)')
                         and p.prosrc ~ 'sponsor_compte_actif_id')
-- ── Partie 5 : bloc 5 (chiffres, export, purge) ──
union all
select 'P5.01 fonctions des chiffres créées (3 appli + 2 internes + purge)',
       (select count(o) from f5) = 6
union all
select 'P5.02 anon et public n''exécutent rien ; authenticated les 3 de l''appli, ni les internes ni la purge',
       (select count(o) from f5) = 6
       and not exists (select 1 from f5 where has_function_privilege('anon', o, 'EXECUTE'))
       and not exists (select 1 from f5 join pg_proc p on p.oid = f5.o,
                              aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                       where a.grantee = 0 and a.privilege_type = 'EXECUTE')
       and not exists (select 1 from f5 where has_function_privilege('authenticated', o, 'EXECUTE') <> appli)
union all
select 'P5.03 search_path vide, marqueur etape2, SECURITY DEFINER (sauf la purge)',
       (select count(o) from f5) = 6
       and not exists (select 1 from f5 join pg_proc p on p.oid = f5.o
                       where not coalesce(p.proconfig @> array['search_path=""'], false)
                          or coalesce(obj_description(p.oid, 'pg_proc'), '') not like 'digital-football:espace-sponsor-etape2%'
                          or p.prosecdef <> (f5.sig <> 'public.purger_liens_passages(boolean)'))
union all
select 'P5.04 chiffres et export sans adhérent, vendeur, compte, QR ni contact',
       (select count(o) from f5) = 6
       and not exists (select 1 from f5
                       where appli
                         and lower(pg_get_function_result(o)) ~ '\m(adherent|adherents|adherent_id|user_id|code_carte|date_naissance|prenom|nom|email|photo_url|notes|acces_token|siret|testeurs|role|carte_id|club_id|jeton|jeton_id|code_court|saisi_par|annule_par|compte_sponsor_id|compte_id|offre_id|vendeur|contact_[a-z_]+)\M')
union all
select 'P5.05 adhérents seulement en tranche de 5, jamais dans la comparaison ni l''export',
       (select count(o) from f5) = 6
       and (select prosrc from pg_proc where oid = to_regprocedure('public.stats_partenariat(uuid, text, date, date)'))
           ~ '\(t\.x_adh / 5\) \* 5'
       and not exists (select 1 from f5
                       where sig in ('public.stats_comparaison_clubs(text, date, date)',
                                     'public.export_passages_partenariat(uuid, text, date, date)')
                         and lower(pg_get_function_result(o)) ~ 'adherent');
