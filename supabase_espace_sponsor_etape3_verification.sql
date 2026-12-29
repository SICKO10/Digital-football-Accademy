-- Espace sponsor, étape 3 — VÉRIFICATION (lecture seule, ne modifie rien).
-- Chaque ligne : un contrôle et ok = true / false.
-- Partie 1 : schéma (bloc 1). 14 contrôles.
-- Partie 2 : encarts, bandeau, affichages, audience (bloc 2). 13 contrôles.
-- Partie 3 : clôture (bloc 3). 10 contrôles.
-- Partie 4 : reconduction et versions du contrat (bloc 4). 10 contrôles.
-- Partie 5 : rien ne reste des tests (bloc 5). 2 contrôles.
-- Les comptes de la partie 2 ne portent que sur les fonctions du bloc 2
-- (celles des blocs 3 et 4 sont comptées dans leur partie : liste hors_b2).

with
tables_e3(t) as (values ('sponsor_encarts'), ('sponsor_affichages_jour'), ('sponsor_contrat_versions')),
hors_b2(n) as (values ('cloturer_partenariat'), ('sponsors_verrou_cloture'),
                      ('reconduire_partenariat'), ('versions_contrat_fiche'), ('sponsors_photo_version'), ('sponsor_termes_contrat')),
roles_ouverts(r) as (values ('anon'), ('authenticated'), ('public')),
privs(p) as (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')),
existantes as (select t from tables_e3 where to_regclass('public.' || t) is not null),
colonnes_e3(c, typ) as (values
  ('encarts_autorises', 'boolean'), ('encarts_mode', 'text'), ('encarts_montant', 'numeric'),
  ('cloture_le', 'timestamp with time zone'), ('cloture_par', 'uuid'), ('reconduit_depuis', 'uuid')),
col_presentes as (
  select ce.c from colonnes_e3 ce
  join information_schema.columns ic
    on ic.table_schema = 'public' and ic.table_name = 'sponsors'
   and ic.column_name = ce.c and ic.data_type = ce.typ),
regle_base(txt) as (values
  ('((bucket_id = ''logos-sponsors''::text) AND sponsor_dossier_logo_autorise((storage.foldername(name))[1]))')),
pol as (select policyname, cmd, roles, qual, with_check from pg_policies
        where schemaname = 'storage' and tablename = 'objects' and policyname like 'logos_sponsors_%')
select 'P1.01 tables créées (3)' as controle,
       (select count(*) from existantes) = 3 as ok
union all
select 'P1.02 RLS activée sur les 3 tables',
       (select count(*) from pg_class where oid in (select to_regclass('public.' || t) from existantes) and relrowsecurity) = 3
union all
select 'P1.03 aucune policy sur les 3 tables',
       (select count(*) from existantes) = 3
       and not exists (select 1 from pg_policies where schemaname = 'public' and tablename in (select t from tables_e3))
union all
select 'P1.04 aucun droit direct anon / authenticated / public sur les 3 tables',
       (select count(*) from existantes) = 3
       and not exists (select 1 from existantes, roles_ouverts, privs
                       where has_table_privilege(r, 'public.' || t, p))
       and not exists (select 1 from existantes, roles_ouverts
                       where has_any_column_privilege(r, 'public.' || t, 'SELECT')
                          or has_any_column_privilege(r, 'public.' || t, 'INSERT')
                          or has_any_column_privilege(r, 'public.' || t, 'UPDATE'))
union all
select 'P1.05 six colonnes ajoutées à sponsors, bons types',
       (select count(*) from col_presentes) = 6
union all
select 'P1.06 nouvelles colonnes de sponsors : aucune écriture directe',
       (select count(*) from col_presentes) = 6
       and not exists (select 1 from col_presentes, roles_ouverts
                       where has_column_privilege(r, 'public.sponsors', c, 'UPDATE')
                          or has_column_privilege(r, 'public.sponsors', c, 'INSERT'))
union all
select 'P1.07 droits du club sur sponsors inchangés (26 / 26, rien sur les colonnes de l''étape 1)',
       (select count(*) from information_schema.column_privileges
        where table_schema = 'public' and table_name = 'sponsors'
          and grantee = 'authenticated' and privilege_type = 'UPDATE') = 26
       and (select count(*) from information_schema.column_privileges
            where table_schema = 'public' and table_name = 'sponsors'
              and grantee = 'authenticated' and privilege_type = 'INSERT') = 26
       and not has_column_privilege('authenticated', 'public.sponsors', 'compte_sponsor_id', 'UPDATE')
       and not has_column_privilege('authenticated', 'public.sponsors', 'contrat_confirme_le', 'UPDATE')
       and not has_column_privilege('authenticated', 'public.sponsors', 'contrat_version', 'UPDATE')
       and not has_any_column_privilege('anon', 'public.sponsors', 'SELECT')
union all
select 'P1.08 contraintes de sponsors (mode, montant, clôture, reconduction)',
       (select count(*) from pg_constraint
        where conrelid = 'public.sponsors'::regclass
          and conname in ('sponsors_encarts_mode_check', 'sponsors_encarts_montant_check',
                          'sponsors_cloture_check', 'sponsors_reconduit_depuis_check')) = 4
union all
select 'P1.09 index uniques (un en ligne, un soumis, une reconduction)',
       to_regclass('public.sponsor_encarts_un_en_ligne') is not null
       and to_regclass('public.sponsor_encarts_un_soumis') is not null
       and to_regclass('public.sponsors_reconduit_depuis_unique') is not null
union all
select 'P1.10 dossier logos-sponsors : public, 2 Mo, PNG JPEG WebP',
       exists (select 1 from storage.buckets
               where id = 'logos-sponsors' and public = true and file_size_limit = 2097152
                 and allowed_mime_types @> array['image/png','image/jpeg','image/webp']
                 and cardinality(allowed_mime_types) = 3)
union all
select 'P1.11 stockage : lecture et ajout inchangés',
       (select count(*) from pol) = 4
       and (select qual from pol where policyname = 'logos_sponsors_select_gerant') = (select txt from regle_base)
       and (select with_check from pol where policyname = 'logos_sponsors_insert_gerant') = (select txt from regle_base)
union all
select 'P1.12 stockage : remplacer ou effacer interdit sous encarts/',
       exists (select 1 from pol where policyname = 'logos_sponsors_update_gerant' and roles = '{authenticated}'
                 and qual like '%encarts%' and with_check like '%encarts%')
       and exists (select 1 from pol where policyname = 'logos_sponsors_delete_gerant' and roles = '{authenticated}'
                     and qual like '%encarts%')
union all
select 'P1.13 marqueurs étape 3 (3 tables, 6 colonnes)',
       (select count(*) from existantes
        where obj_description(to_regclass('public.' || t), 'pg_class') = 'digital-football:espace-sponsor-etape3') = 3
       and (select count(*) from pg_attribute a
            where a.attrelid = 'public.sponsors'::regclass and a.attnum > 0 and not a.attisdropped
              and col_description(a.attrelid, a.attnum) = 'digital-football:espace-sponsor-etape3') = 6
union all
select 'P1.14 déclencheur des versions du contrat toujours en place',
       exists (select 1 from pg_trigger
               where tgrelid = 'public.sponsors'::regclass and tgname = 'sponsors_contrat_version' and not tgisinternal)
-- ── Partie 2 (bloc 2) ──
union all
select 'P2.01 fonctions de l''étape 3 : 8 appelées par l''appli, 4 internes',
       (select count(*) from pg_proc where obj_description(oid, 'pg_proc') = 'digital-football:espace-sponsor-etape3' and proname not in (select n from hors_b2)) = 8
       and (select count(*) from pg_proc where obj_description(oid, 'pg_proc') = 'digital-football:espace-sponsor-etape3 (interne)' and proname not in (select n from hors_b2)) = 4
union all
select 'P2.02 empreintes des 16 fonctions créées ou reprises = celles de l''essai local',
       (select md5(string_agg(p.oid::regprocedure::text || md5(pg_get_functiondef(p.oid)), '|' order by p.oid::regprocedure::text))
        from pg_proc p
        where p.pronamespace = 'public'::regnamespace
          and p.oid::regprocedure::text in (
            'compter_affichages(uuid,text,uuid[])', 'encarts_a_valider(uuid)', 'fiche_club_sponsor(uuid)',
            'mon_encart_sponsor(uuid)', 'refuser_encart(uuid,text)', 'regler_encarts_sponsor(uuid,boolean,text,numeric)',
            'soumettre_encart(uuid,text,text,text,text,boolean)', 'sponsor_encart_json(sponsor_encarts)',
            'sponsor_encart_visible(uuid)', 'sponsor_visuel_encart_ok(text,uuid)', 'sponsors_bandeau(uuid,text)',
            'sponsors_contrat_version_maj()', 'sponsors_nb_membres_club(uuid)',
            'stats_audience_partenariat(uuid,text,date,date)', 'stats_partenariat(uuid,text,date,date)', 'valider_encart(uuid)'))
       = '244e0849ef92668e9f02d512e82275c1'
union all
select 'P2.03 search_path vide et SECURITY DEFINER (sauf la mise en JSON, qui ne lit rien)',
       (select count(*) from pg_proc where obj_description(oid, 'pg_proc') like 'digital-football:espace-sponsor-etape3%' and proname not in (select n from hors_b2)) = 12
       and not exists (select 1 from pg_proc
                       where obj_description(oid, 'pg_proc') like 'digital-football:espace-sponsor-etape3%' and proname not in (select n from hors_b2)
                         and (not coalesce('search_path=""' = any (proconfig), false)
                              or (not prosecdef and proname <> 'sponsor_encart_json')))
union all
select 'P2.04 aucune fonction du bloc exécutable par anon ou par tout le monde',
       not exists (select 1 from pg_proc p
                   where (obj_description(p.oid, 'pg_proc') like 'digital-football:espace-sponsor-etape3%'
                          or p.oid in ('public.sponsors_bandeau(uuid,text)'::regprocedure, 'public.fiche_club_sponsor(uuid)'::regprocedure))
                     and (has_function_privilege('anon', p.oid, 'EXECUTE')
                          or exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                                     where a.grantee = 0 and a.privilege_type = 'EXECUTE')))
union all
select 'P2.05 utilisateurs connectés : 8 fonctions + bandeau + fiche + chiffres ouverts, 4 internes fermées',
       (select count(*) from pg_proc p
        where (obj_description(p.oid, 'pg_proc') = 'digital-football:espace-sponsor-etape3' and p.proname not in (select n from hors_b2)
               or p.oid in ('public.sponsors_bandeau(uuid,text)'::regprocedure, 'public.fiche_club_sponsor(uuid)'::regprocedure,
                            'public.stats_partenariat(uuid,text,date,date)'::regprocedure))
          and has_function_privilege('authenticated', p.oid, 'EXECUTE')) = 11
       and not exists (select 1 from pg_proc p
                       where obj_description(p.oid, 'pg_proc') = 'digital-football:espace-sponsor-etape3 (interne)'
                         and has_function_privilege('authenticated', p.oid, 'EXECUTE'))
union all
select 'P2.06 bandeau : les 6 colonnes d''avant dans le même ordre, puis l''accroche',
       pg_get_function_result('public.sponsors_bandeau(uuid,text)'::regprocedure)
       = 'TABLE(id uuid, entreprise text, logo_url text, banniere_url text, lien_url text, ordre_bandeau integer, accroche text)'
union all
select 'P2.07 fiche sponsor : 21 colonnes d''avant, puis encarts, total dû, clôture',
       pg_get_function_result('public.fiche_club_sponsor(uuid)'::regprocedure)
       like 'TABLE(sponsor_id uuid, %, contrat_confirme_le timestamp with time zone, encarts_autorises boolean, encarts_mode text, encarts_montant numeric, total_du numeric, cloture_le timestamp with time zone)'
union all
select 'P2.08 chiffres : signature inchangée, total = contrat + encarts',
       pg_get_function_result('public.stats_partenariat(uuid,text,date,date)'::regprocedure)
       like 'TABLE(entreprise text, %, montant_contrat numeric, roi numeric, contreparties_faites integer, contreparties_prevues integer, par_mois jsonb)'
       and (select prosrc from pg_proc where oid = 'public.stats_partenariat(uuid,text,date,date)'::regprocedure) like '%encarts_montant%'
union all
select 'P2.09 déclencheur des versions : mode et montant des encarts suivis',
       exists (select 1 from pg_trigger where tgrelid = 'public.sponsors'::regclass
                 and tgname = 'sponsors_contrat_version' and not tgisinternal and tgenabled = 'O')
       and (select prosrc from pg_proc where oid = 'public.sponsors_contrat_version_maj()'::regprocedure) ~ 'encarts_mode.*encarts_montant'
union all
select 'P2.10 aucune fonction du bloc ne renvoie de note, de jeton, de contact ni d''auteur',
       not exists (select 1 from pg_proc p
                   where (obj_description(p.oid, 'pg_proc') like 'digital-football:espace-sponsor-etape3%'
                          or p.oid in ('public.sponsors_bandeau(uuid,text)'::regprocedure, 'public.fiche_club_sponsor(uuid)'::regprocedure))
                     and pg_get_function_result(p.oid) ~* '(notes|acces_token|contact_|email|telephone|soumis_par|traite_par)')
union all
select 'P2.11 visuels acceptés : adresse du stockage réel de ce projet',
       to_regprocedure('public.sponsor_visuel_encart_ok(text,uuid)') is not null
       and not exists (select 1 from public.comptes_sponsors c
                       where c.logo_url is not null
                         and position(split_part(c.logo_url, '/storage/', 1) || '/storage/v1/object/public/logos-sponsors/'
                                      in (select prosrc from pg_proc where oid = to_regprocedure('public.sponsor_visuel_encart_ok(text,uuid)'))) = 0)
union all
select 'P2.12 tables du bloc 1 toujours fermées',
       (select count(*) from existantes) = 3
       and not exists (select 1 from existantes, roles_ouverts, privs where has_table_privilege(r, 'public.' || t, p))
union all
select 'P2.13 encarts cohérents : au plus un en ligne et un soumis par fiche, refus motivés',
       not exists (select 1 from public.sponsor_encarts group by sponsor_id
                   having count(*) filter (where statut = 'en_ligne') > 1 or count(*) filter (where statut = 'soumis') > 1)
       and not exists (select 1 from public.sponsor_encarts where statut = 'refuse' and motif_refus is null)
-- ── Partie 3 (bloc 3) ──
union all
select 'P3.01 clôture et verrou présents, marqués étape 3',
       to_regprocedure('public.cloturer_partenariat(uuid,text)') is not null
       and to_regprocedure('public.sponsors_verrou_cloture()') is not null
       and obj_description(to_regprocedure('public.cloturer_partenariat(uuid,text)'), 'pg_proc') = 'digital-football:espace-sponsor-etape3'
       and obj_description(to_regprocedure('public.sponsors_verrou_cloture()'), 'pg_proc') like 'digital-football:espace-sponsor-etape3 (interne)%'
union all
select 'P3.02 verrou posé avant modification et suppression, actif, après celui des versions, sans privilège',
       exists (select 1 from pg_trigger t
               where t.tgrelid = 'public.sponsors'::regclass and t.tgname = 'sponsors_verrou_cloture' and not t.tgisinternal
                 and t.tgenabled = 'O' and t.tgfoid = to_regprocedure('public.sponsors_verrou_cloture()')
                 and (t.tgtype & 2) = 2 and (t.tgtype & 1) = 1 and (t.tgtype & 8) = 8 and (t.tgtype & 16) = 16)
       and (select string_agg(tgname, ',' order by tgname) from pg_trigger
            where tgrelid = 'public.sponsors'::regclass and not tgisinternal
              and tgname <> 'sponsors_versions_photo') = 'sponsors_contrat_version,sponsors_verrou_cloture'
       and exists (select 1 from pg_proc where oid = to_regprocedure('public.sponsors_verrou_cloture()')
                     and not prosecdef and coalesce('search_path=""' = any (proconfig), false))
union all
select 'P3.03 clôture : SECURITY DEFINER, connectés seulement ; verrou fermé à tous',
       exists (select 1 from pg_proc where oid = to_regprocedure('public.cloturer_partenariat(uuid,text)')
                 and prosecdef and coalesce('search_path=""' = any (proconfig), false))
       and has_function_privilege('authenticated', 'public.cloturer_partenariat(uuid,text)', 'EXECUTE')
       and not has_function_privilege('anon', 'public.cloturer_partenariat(uuid,text)', 'EXECUTE')
       and not has_function_privilege('authenticated', 'public.sponsors_verrou_cloture()', 'EXECUTE')
       and not has_function_privilege('anon', 'public.sponsors_verrou_cloture()', 'EXECUTE')
       and not exists (select 1 from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                       where p.oid in (to_regprocedure('public.cloturer_partenariat(uuid,text)'), to_regprocedure('public.sponsors_verrou_cloture()'))
                         and a.grantee = 0)
union all
select 'P3.04 empreintes des 9 fonctions créées ou reprises = celles de l''essai local',
       (select md5(string_agg(p.oid::regprocedure::text || md5(pg_get_functiondef(p.oid)), '|' order by p.oid::regprocedure::text))
        from pg_proc p
        where p.pronamespace = 'public'::regnamespace
          and p.oid::regprocedure::text in (
            'cloturer_partenariat(uuid,text)', 'sponsors_verrou_cloture()', 'offre_qr_en_vigueur(uuid)',
            'offre_qr_verifier_regles(uuid)', 'offre_qr_de_fiche(uuid)', 'mes_clubs_sponsor()',
            'sponsors_clic_autorise(uuid,uuid)', 'creer_invitation_sponsor(uuid,text)', 'sponsor_portail(uuid)'))
       = 'b1c590094dfbae1304d3e49779e86282'
union all
select 'P3.05 fonctions reprises : mêmes colonnes, mêmes droits (portail ouvert comme avant, internes fermées)',
       pg_get_function_result('public.sponsor_portail(uuid)'::regprocedure) = 'TABLE(entreprise text, date_signature text, date_fin text, montant_contrat numeric, paiements jsonb, contreparties_suivi jsonb, documents jsonb, demande_renouvellement boolean, club_nom text, club_avatar_url text, club_couleur text)'
       and pg_get_function_result('public.mes_clubs_sponsor()'::regprocedure) = 'TABLE(sponsor_id uuid, entreprise text, saison text, club_nom text, club_avatar_url text, club_couleur text, date_fin date, statut_contrat text, contrat_a_confirmer boolean, autres_saisons jsonb)'
       and pg_get_function_result('public.creer_invitation_sponsor(uuid,text)'::regprocedure) = 'TABLE(jeton uuid, expire_le timestamp with time zone)'
       and pg_get_function_result('public.offre_qr_de_fiche(uuid)'::regprocedure) like 'TABLE(sponsor_id uuid, offre_id uuid, %, contrat_termine boolean)'
       and has_function_privilege('anon', 'public.sponsor_portail(uuid)', 'EXECUTE')
       and not has_function_privilege('anon', 'public.mes_clubs_sponsor()', 'EXECUTE')
       and not has_function_privilege('anon', 'public.creer_invitation_sponsor(uuid,text)', 'EXECUTE')
       and not has_function_privilege('anon', 'public.offre_qr_de_fiche(uuid)', 'EXECUTE')
       and has_function_privilege('authenticated', 'public.sponsors_clic_autorise(uuid,uuid)', 'EXECUTE')
       and not has_function_privilege('authenticated', 'public.offre_qr_en_vigueur(uuid)', 'EXECUTE')
       and not has_function_privilege('authenticated', 'public.offre_qr_verifier_regles(uuid)', 'EXECUTE')
union all
select 'P3.06 aucune fonction ne teste la fin du contrat sans tenir compte de la clôture (lectures de chiffres à part)',
       not exists (select 1 from pg_proc p
                   where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
                     and p.prosrc ~* 'public\.sponsors\y' and p.prosrc ~* 'date_fin'
                     and p.prosrc !~* '(cloture_le|offre_qr_en_vigueur|offre_qr_verifier_regles)'
                     and p.proname not in ('stats_partenariat', 'stats_audience_partenariat',
                                           'export_passages_partenariat', 'sponsor_portail'))
union all
select 'P3.07 aucune écriture d''offre, d''achat ou d''encart sans contrôle de clôture',
       not exists (select 1 from pg_proc p
                   where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
                     and p.prosrc ~* '(insert\s+into|update|delete\s+from)\s+public\.(sponsor_offres_qr|sponsor_passages|sponsor_encarts)\y'
                     and p.prosrc !~* '(cloture_le|offre_qr_verifier_regles|caisse_analyser)'
                     and p.proname not in ('retirer_offre_qr', 'annuler_passage', 'purger_liens_passages'))
union all
select 'P3.08 caisse et carte : passent par l''offre en vigueur, qui exclut les fiches clôturées',
       (select prosrc from pg_proc where oid = 'public.caisse_analyser(text,uuid,uuid,boolean)'::regprocedure) ~ 'offre_qr_en_vigueur'
       and (select prosrc from pg_proc where oid = 'public.mes_avantages()'::regprocedure) ~ 'offre_qr_en_vigueur'
       and (select prosrc from pg_proc where oid = 'public.offre_qr_en_vigueur(uuid)'::regprocedure) ~ 's\.cloture_le is null'
       and (select prosrc from pg_proc where oid = 'public.offre_qr_verifier_regles(uuid)'::regprocedure) ~ 'PARTENARIAT_CLOTURE'
union all
select 'P3.09 fiches clôturées cohérentes : ni offre active, ni encart en ligne ou soumis, ni invitation ouverte',
       not exists (select 1 from public.sponsors s
                   where s.cloture_le is not null
                     and (exists (select 1 from public.sponsor_offres_qr o where o.sponsor_id = s.id and o.statut <> 'retiree')
                          or exists (select 1 from public.sponsor_encarts e where e.sponsor_id = s.id and e.statut in ('en_ligne', 'soumis'))
                          or exists (select 1 from public.sponsor_invitations i where i.sponsor_id = s.id and i.statut = 'en_attente')))
       and not exists (select 1 from public.sponsors where cloture_par is not null and cloture_le is null)
union all
select 'P3.10 les fonctions du bloc 3 ne lisent ni notes, ni jeton, ni contacts',
       not exists (select 1 from pg_proc
                   where oid in (to_regprocedure('public.cloturer_partenariat(uuid,text)'), to_regprocedure('public.sponsors_verrou_cloture()'))
                     and prosrc ~* '(\.notes|acces_token|contact_)')
       and coalesce(pg_get_function_result(to_regprocedure('public.cloturer_partenariat(uuid,text)')), '')
           = 'TABLE(sponsor_id uuid, cloture_le timestamp with time zone, offres_retirees integer, encarts_archives integer, invitations_annulees integer)'
-- ── Partie 4 (bloc 4) ──
union all
select 'P4.01 reconduction et versions présentes, marquées étape 3 (2 appelées par l''appli, 2 internes)',
       obj_description(to_regprocedure('public.reconduire_partenariat(uuid)'), 'pg_proc') = 'digital-football:espace-sponsor-etape3'
       and obj_description(to_regprocedure('public.versions_contrat_fiche(uuid)'), 'pg_proc') = 'digital-football:espace-sponsor-etape3'
       and obj_description(to_regprocedure('public.sponsors_photo_version()'), 'pg_proc') = 'digital-football:espace-sponsor-etape3 (interne)'
       and obj_description(to_regprocedure('public.sponsor_termes_contrat(public.sponsors)'), 'pg_proc') = 'digital-football:espace-sponsor-etape3 (interne)'
       and (select count(*) from pg_proc where obj_description(oid, 'pg_proc') like 'digital-football:espace-sponsor-etape3%') = 18
union all
select 'P4.02 SECURITY DEFINER et search_path vide',
       (select count(*) from pg_proc
        where oid in (to_regprocedure('public.reconduire_partenariat(uuid)'), to_regprocedure('public.versions_contrat_fiche(uuid)'),
                      to_regprocedure('public.sponsors_photo_version()'), to_regprocedure('public.sponsor_termes_contrat(public.sponsors)'))
          and prosecdef and coalesce('search_path=""' = any (proconfig), false)) = 4
union all
select 'P4.03 connectés : reconduction et versions ; internes fermées ; rien pour anon ni pour tout le monde',
       coalesce(has_function_privilege('authenticated', to_regprocedure('public.reconduire_partenariat(uuid)'), 'EXECUTE'), false)
       and coalesce(has_function_privilege('authenticated', to_regprocedure('public.versions_contrat_fiche(uuid)'), 'EXECUTE'), false)
       and not coalesce(has_function_privilege('authenticated', to_regprocedure('public.sponsors_photo_version()'), 'EXECUTE'), false)
       and not coalesce(has_function_privilege('authenticated', to_regprocedure('public.sponsor_termes_contrat(public.sponsors)'), 'EXECUTE'), false)
       and not exists (select 1 from pg_proc p
                       where p.oid in (to_regprocedure('public.reconduire_partenariat(uuid)'), to_regprocedure('public.versions_contrat_fiche(uuid)'),
                                       to_regprocedure('public.sponsors_photo_version()'), to_regprocedure('public.sponsor_termes_contrat(public.sponsors)'))
                         and (has_function_privilege('anon', p.oid, 'EXECUTE')
                              or exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a where a.grantee = 0)))
union all
select 'P4.04 déclencheur des versions gardées : après modification, actif, sur les contrats confirmés non clôturés',
       exists (select 1 from pg_trigger t
               where t.tgrelid = 'public.sponsors'::regclass and t.tgname = 'sponsors_versions_photo' and not t.tgisinternal
                 and t.tgenabled = 'O' and t.tgfoid = to_regprocedure('public.sponsors_photo_version()')
                 and (t.tgtype & 1) = 1 and (t.tgtype & 2) = 0 and (t.tgtype & 16) = 16 and (t.tgtype & 4) = 0 and (t.tgtype & 8) = 0
                 and pg_get_triggerdef(t.oid) ~ 'old\.contrat_confirme_le IS NOT NULL'
                 and pg_get_triggerdef(t.oid) ~ 'old\.cloture_le IS NULL')
       and (select string_agg(tgname, ',' order by tgname) from pg_trigger
            where tgrelid = 'public.sponsors'::regclass and not tgisinternal)
           = 'sponsors_contrat_version,sponsors_verrou_cloture,sponsors_versions_photo'
union all
select 'P4.05 empreintes des 5 fonctions créées ou reprises = celles de l''essai local',
       (select md5(string_agg(p.oid::regprocedure::text || md5(pg_get_functiondef(p.oid)), '|' order by p.oid::regprocedure::text))
        from pg_proc p
        where p.pronamespace = 'public'::regnamespace
          and p.oid::regprocedure::text in (
            'reconduire_partenariat(uuid)', 'versions_contrat_fiche(uuid)', 'sponsors_photo_version()',
            'sponsor_termes_contrat(sponsors)', 'publier_offre_qr(uuid)'))
       = '57146bc8ace039017f574ed43ec73f64'
union all
select 'P4.06 publication d''offre : mêmes colonnes, mêmes droits, marqueur de l''étape 2 gardé',
       pg_get_function_result('public.publier_offre_qr(uuid)'::regprocedure) = 'TABLE(offre_id uuid, statut text, publiee_le timestamp with time zone)'
       and has_function_privilege('authenticated', 'public.publier_offre_qr(uuid)', 'EXECUTE')
       and not has_function_privilege('anon', 'public.publier_offre_qr(uuid)', 'EXECUTE')
       and obj_description('public.publier_offre_qr(uuid)'::regprocedure, 'pg_proc') = 'digital-football:espace-sponsor-etape2'
       and (select prosrc from pg_proc where oid = 'public.publier_offre_qr(uuid)'::regprocedure) ~ 'offre_qr_verifier_regles'
union all
select 'P4.07 colonnes renvoyées : ni note, ni jeton, ni contact, ni paiement',
       pg_get_function_result(to_regprocedure('public.reconduire_partenariat(uuid)'))
         = 'TABLE(sponsor_id uuid, saison text, encart_recopie boolean, offre_recopiee boolean, deja_reconduit boolean)'
       and pg_get_function_result(to_regprocedure('public.versions_contrat_fiche(uuid)'))
         = 'TABLE(version integer, actuelle boolean, termes jsonb, confirmee_le timestamp with time zone, modifiee_le timestamp with time zone, remplacee_le timestamp with time zone, changements jsonb)'
       and not exists (select 1 from pg_proc
                       where oid in (to_regprocedure('public.versions_contrat_fiche(uuid)'), to_regprocedure('public.sponsors_photo_version()'),
                                     to_regprocedure('public.sponsor_termes_contrat(public.sponsors)'))
                         and prosrc ~* '(\.notes|acces_token|contact_|paiements|documents)')
union all
select 'P4.08 versions gardées cohérentes : antérieures à la version actuelle, confirmées, compte noté',
       not exists (select 1 from public.sponsor_contrat_versions v
                   left join public.sponsors s on s.id = v.sponsor_id
                   where s.id is null or v.version >= s.contrat_version or v.confirmee_le is null
                      or not (v.termes ? '_compte') or not (v.termes ? 'montant_contrat'))
union all
select 'P4.09 reconductions cohérentes : même club, saison suivante, une seule par fiche, encarts recopiés d''une fiche d''origine',
       not exists (select 1 from public.sponsors n
                   join public.sponsors o on o.id = n.reconduit_depuis
                   where n.club_id <> o.club_id
                      or n.saison <> (split_part(o.saison, '-', 1)::int + 1)::text || '-' || (split_part(o.saison, '-', 2)::int + 1)::text)
       and not exists (select 1 from public.sponsor_encarts e
                       join public.sponsor_encarts src on src.id = e.recopie_de
                       join public.sponsors n on n.id = e.sponsor_id
                       where n.reconduit_depuis is distinct from src.sponsor_id)
union all
select 'P4.10 une seule offre en vigueur par sponsor et par club',
       not exists (select 1 from public.sponsor_offres_qr o
                   join public.sponsors s on s.id = o.sponsor_id
                   where s.compte_sponsor_id is not null and public.offre_qr_en_vigueur(o.id)
                   group by s.club_id, s.compte_sponsor_id having count(*) > 1)
union all
-- ── Partie 5 (bloc 5) : rien ne reste des tests ──
select 'P5.01 aucune donnée des tests T3 (fiches, comptes, encarts, offres)',
       not exists (select 1 from public.sponsors where entreprise like 'T3-TEST%' or notes like 'T3-NOTE%' or contact_nom like 'T3-CONTACT%')
       and not exists (select 1 from public.comptes_sponsors where raison_sociale like 'T3-TEST%' or contact_email like 't3-%@exemple.invalid')
       and not exists (select 1 from public.sponsor_encarts where accroche like 'T3 %' or lien_url like 'https://exemple.invalid/t3-%')
       and not exists (select 1 from public.sponsor_offres_qr o join public.sponsors s on s.id = o.sponsor_id where s.entreprise like 'T3-TEST%')
union all
select 'P5.02 aucun QR, effectif ni version de test',
       not exists (select 1 from public.jetons_carte where code_court in ('T3AAAAAA', 'T3BBBBBB', 'T3CCCCCC'))
       and not exists (select 1 from public.equipe_joueurs where prenom like 'T3-%')
       and not exists (select 1 from public.sponsor_contrat_versions v where not exists (select 1 from public.sponsors s where s.id = v.sponsor_id));
