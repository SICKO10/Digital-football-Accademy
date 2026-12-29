-- Espace sponsor, étape 3 — BLOC 1 : schéma (colonnes, tables, stockage, droits).
--
-- PRÉREQUIS : sauvegarde Supabase faite juste avant (sauvegarder.sh).
-- Source : PLAN-espace-sponsor-etape3.md, sections 2 (R1 à R15, validées le
-- 2026-12-29) et 6, état réel relevé le 2026-12-29.
--
-- Effets :
--   A. Six colonnes ajoutées à sponsors. Aucune n'est modifiable directement par
--      le club (aucun GRANT) : seules les fonctions des blocs 2 à 4 les écriront.
--      Les 10 fiches existantes reçoivent : interrupteur éteint, encarts offerts,
--      montant 0, pas de clôture, pas de reconduction. Rien ne change pour elles.
--        encarts_autorises  : « Le sponsor gère ses encarts » (R6), éteint
--        encarts_mode       : offert / payant (R7)
--        encarts_montant    : montant des encarts, 0 si offerts (R7)
--        cloture_le, cloture_par : clôture du partenariat (R10, R11)
--        reconduit_depuis   : fiche de la saison précédente (R12) ; une fiche
--                             ne peut être reconduite qu'une fois
--   B. Trois nouvelles tables, fermées à tout accès direct (RLS activée, aucune
--      policy, aucun droit pour anon / authenticated / public) :
--        sponsor_encarts          : encarts du bandeau (R1, R2, R5) ; au plus
--                                   un en ligne et un soumis par fiche
--        sponsor_affichages_jour  : affichages par fiche et par jour, sans
--                                   aucune identité (R8)
--        sponsor_contrat_versions : photo des termes d'une version (R14)
--   C. Stockage « logos-sponsors » (R4, dossier existant réutilisé) : dans le
--      sous-dossier <compte>/encarts/, le gérant peut AJOUTER un fichier, mais
--      plus le REMPLACER ni l'EFFACER. Sinon il pourrait changer l'image d'un
--      encart déjà validé par le club sans nouvelle validation. Le logo de
--      l'identité (racine du dossier du compte) garde ses droits actuels.
--
-- Aucune fonction métier ici : rien n'est visible dans l'appli après ce script.
-- Garde-fous : une seule transaction. Si un contrôle d'entrée ou de sortie
-- échoue, rien n'est modifié (message « ARRÊT : … »).
--
-- NE PAS EXÉCUTER SANS VALIDATION EXPLICITE.

begin;

-- ─────────────────────────────────────────────────────────────────────────
-- 0. Contrôles d'entrée.
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_t text;
  v_nb int;
begin
  -- Étapes 1 et 2 en place.
  foreach v_t in array array['sponsors','profiles','comptes_sponsors','sponsor_membres_compte',
                             'sponsor_offres_qr','sponsor_passages','sponsor_clics_log'] loop
    if to_regclass('public.' || v_t) is null then
      raise exception 'ARRÊT : la table % est absente (étapes 1 et 2 non appliquées ?). Rien n''a été modifié.', v_t;
    end if;
  end loop;
  if to_regprocedure('public.sponsor_compte_gerant_id()') is null
     or to_regprocedure('public.sponsors_peut_acceder(uuid, boolean)') is null
     or to_regprocedure('public.sponsor_dossier_logo_autorise(text)') is null
     or to_regprocedure('public.stats_partenariat(uuid, text, date, date)') is null
     or to_regprocedure('storage.foldername(text)') is null then
    raise exception 'ARRÊT : une fonction des étapes 1 et 2 est absente. Rien n''a été modifié.';
  end if;

  -- Rien de l'étape 3.
  foreach v_t in array array['sponsor_encarts','sponsor_affichages_jour','sponsor_contrat_versions',
                             'sponsors_reconduit_depuis_unique'] loop
    if to_regclass('public.' || v_t) is not null then
      raise exception 'ARRÊT : % existe déjà (script déjà lancé ?). Rien n''a été modifié.', v_t;
    end if;
  end loop;
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'sponsors'
               and column_name in ('encarts_autorises','encarts_mode','encarts_montant',
                                   'cloture_le','cloture_par','reconduit_depuis')) then
    raise exception 'ARRÊT : une colonne de l''étape 3 existe déjà dans sponsors. Rien n''a été modifié.';
  end if;
  if exists (select 1 from pg_proc where obj_description(oid, 'pg_proc') like 'digital-football:espace-sponsor-etape3%') then
    raise exception 'ARRÊT : une fonction de l''étape 3 existe déjà. Rien n''a été modifié.';
  end if;

  -- Droits du club sur sponsors exactement ceux lus le 2026-12-29 :
  -- INSERT et UPDATE sur 26 colonnes, rien sur les 3 colonnes de l'étape 1.
  select count(*) into v_nb from information_schema.column_privileges
   where table_schema = 'public' and table_name = 'sponsors'
     and grantee = 'authenticated' and privilege_type = 'UPDATE';
  if v_nb <> 26 then
    raise exception 'ARRÊT : le club a des droits de modification sur % colonnes de sponsors (26 attendues le 2026-12-29). Rien n''a été modifié.', v_nb;
  end if;
  select count(*) into v_nb from information_schema.column_privileges
   where table_schema = 'public' and table_name = 'sponsors'
     and grantee = 'authenticated' and privilege_type = 'INSERT';
  if v_nb <> 26 then
    raise exception 'ARRÊT : le club a des droits d''ajout sur % colonnes de sponsors (26 attendues le 2026-12-29). Rien n''a été modifié.', v_nb;
  end if;
  if has_column_privilege('authenticated', 'public.sponsors', 'compte_sponsor_id', 'UPDATE')
     or has_column_privilege('authenticated', 'public.sponsors', 'contrat_confirme_le', 'UPDATE')
     or has_column_privilege('authenticated', 'public.sponsors', 'contrat_version', 'UPDATE')
     or has_any_column_privilege('anon', 'public.sponsors', 'SELECT')
     or has_any_column_privilege('anon', 'public.sponsors', 'UPDATE') then
    raise exception 'ARRÊT : les droits sur sponsors ont changé depuis le 2026-12-29. Rien n''a été modifié.';
  end if;

  -- Déclencheur des versions inchangé (le bloc 4 le complétera).
  if md5(pg_get_functiondef('public.sponsors_contrat_version_maj()'::regprocedure))
     is distinct from '0e9b15ec8a95d60c6ab7edf3ebfe8189' then
    raise exception 'ARRÊT : la fonction sponsors_contrat_version_maj a changé depuis le 2026-12-29. Rien n''a été modifié.';
  end if;

  -- Stockage : dossier et règles exactement ceux lus le 2026-12-29.
  if not exists (select 1 from storage.buckets
                 where id = 'logos-sponsors' and public = true
                   and file_size_limit = 2097152
                   and allowed_mime_types @> array['image/png','image/jpeg','image/webp']
                   and cardinality(allowed_mime_types) = 3) then
    raise exception 'ARRÊT : le dossier de stockage logos-sponsors n''est plus celui du 2026-12-29. Rien n''a été modifié.';
  end if;
  if md5(pg_get_functiondef('public.sponsor_dossier_logo_autorise(text)'::regprocedure))
     is distinct from 'e52c2452a24807e9ddeb7c8dad711d97' then
    raise exception 'ARRÊT : la fonction sponsor_dossier_logo_autorise a changé depuis le 2026-12-29. Rien n''a été modifié.';
  end if;
  if (select md5(string_agg(policyname || cmd || array_to_string(roles, ',') || coalesce(qual, '') || coalesce(with_check, ''),
                            '|' order by policyname))
      from pg_policies
      where schemaname = 'storage' and tablename = 'objects' and policyname like 'logos_sponsors_%')
     is distinct from 'f66b794b8f294c1e045e26111d14e108' then
    raise exception 'ARRÊT : les règles du stockage logos-sponsors ont changé depuis le 2026-12-29. Rien n''a été modifié.';
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────
-- A. Colonnes de sponsors.
-- ─────────────────────────────────────────────────────────────────────────
alter table public.sponsors
  add column encarts_autorises boolean not null default false,
  add column encarts_mode text not null default 'offert',
  add column encarts_montant numeric(10,2) not null default 0,
  add column cloture_le timestamptz,
  add column cloture_par uuid references auth.users(id) on delete set null,
  add column reconduit_depuis uuid references public.sponsors(id) on delete set null;

alter table public.sponsors
  add constraint sponsors_encarts_mode_check
    check (encarts_mode in ('offert','payant')),
  add constraint sponsors_encarts_montant_check
    check (encarts_montant >= 0 and encarts_montant <= 1000000
           and (encarts_mode = 'payant' or encarts_montant = 0)),
  add constraint sponsors_cloture_check
    check (cloture_par is null or cloture_le is not null),
  add constraint sponsors_reconduit_depuis_check
    check (reconduit_depuis is null or reconduit_depuis <> id);

-- Une fiche ne donne qu'une seule fiche reconduite (pas de double clic).
create unique index sponsors_reconduit_depuis_unique
  on public.sponsors (reconduit_depuis) where reconduit_depuis is not null;

-- ─────────────────────────────────────────────────────────────────────────
-- B. Tables.
-- ─────────────────────────────────────────────────────────────────────────

-- Encarts (R1, R2, R5). « archive » = remplacé par un plus récent, ou fiche
-- clôturée. recopie_de : encart de la saison précédente recopié (R12).
create table public.sponsor_encarts (
  id uuid primary key default gen_random_uuid(),
  sponsor_id uuid not null references public.sponsors(id) on delete cascade,
  logo_url text check (logo_url is null or (char_length(logo_url) <= 1000 and logo_url ~ '^https://[^[:space:]]+$')),
  banniere_url text check (banniere_url is null or (char_length(banniere_url) <= 1000 and banniere_url ~ '^https://[^[:space:]]+$')),
  accroche text check (accroche is null or (char_length(btrim(accroche)) between 1 and 80 and char_length(accroche) <= 80)),
  lien_url text check (lien_url is null or (char_length(lien_url) <= 500 and lien_url ~ '^https://[^[:space:]]+$')),
  declaration_non_alcool boolean not null default false,
  statut text not null default 'soumis' check (statut in ('soumis','en_ligne','refuse','archive')),
  motif_refus text check (motif_refus is null or char_length(btrim(motif_refus)) between 1 and 500),
  soumis_par uuid references auth.users(id) on delete set null,
  soumis_le timestamptz not null default now(),
  traite_par uuid references auth.users(id) on delete set null,
  traite_le timestamptz,
  archive_le timestamptz,
  recopie_de uuid references public.sponsor_encarts(id) on delete set null,
  check (num_nonnulls(logo_url, banniere_url, accroche, lien_url) >= 1),
  check (statut <> 'refuse' or motif_refus is not null),
  check (statut not in ('en_ligne','refuse') or traite_le is not null),
  check (statut <> 'archive' or archive_le is not null),
  check (traite_le is null or traite_le >= soumis_le)
);
-- R2 : au plus un encart en ligne et un encart soumis par fiche.
create unique index sponsor_encarts_un_en_ligne
  on public.sponsor_encarts (sponsor_id) where statut = 'en_ligne';
create unique index sponsor_encarts_un_soumis
  on public.sponsor_encarts (sponsor_id) where statut = 'soumis';
create index sponsor_encarts_sponsor on public.sponsor_encarts (sponsor_id, soumis_le);

-- Affichages (R8) : un compteur par fiche et par jour, aucune identité.
create table public.sponsor_affichages_jour (
  sponsor_id uuid not null references public.sponsors(id) on delete cascade,
  jour date not null,
  nombre integer not null default 0 check (nombre >= 0),
  primary key (sponsor_id, jour)
);

-- Versions du contrat (R14) : photo des termes de la version « version »,
-- prise quand le club la remplace après une confirmation du sponsor.
create table public.sponsor_contrat_versions (
  id uuid primary key default gen_random_uuid(),
  sponsor_id uuid not null references public.sponsors(id) on delete cascade,
  version integer not null check (version >= 1),
  termes jsonb not null check (jsonb_typeof(termes) = 'object'),
  cree_le timestamptz not null default now(),
  cree_par uuid references auth.users(id) on delete set null,
  confirmee_le timestamptz,
  unique (sponsor_id, version)
);

-- ─────────────────────────────────────────────────────────────────────────
-- C. Stockage : sous-dossier <compte>/encarts/ en ajout seul (R4).
--    Lecture et ajout inchangés. Remplacer, déplacer ou effacer un fichier
--    reste permis partout dans le dossier du compte, sauf sous encarts/.
-- ─────────────────────────────────────────────────────────────────────────
alter policy "logos_sponsors_update_gerant" on storage.objects
  using (bucket_id = 'logos-sponsors'
         and public.sponsor_dossier_logo_autorise((storage.foldername(name))[1])
         and coalesce(lower((storage.foldername(name))[2]), '') <> 'encarts')
  with check (bucket_id = 'logos-sponsors'
              and public.sponsor_dossier_logo_autorise((storage.foldername(name))[1])
              and coalesce(lower((storage.foldername(name))[2]), '') <> 'encarts');

alter policy "logos_sponsors_delete_gerant" on storage.objects
  using (bucket_id = 'logos-sponsors'
         and public.sponsor_dossier_logo_autorise((storage.foldername(name))[1])
         and coalesce(lower((storage.foldername(name))[2]), '') <> 'encarts');

-- ─────────────────────────────────────────────────────────────────────────
-- D. Fermeture et marqueurs.
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_t text;
begin
  foreach v_t in array array['sponsor_encarts','sponsor_affichages_jour','sponsor_contrat_versions'] loop
    execute format('alter table public.%I enable row level security', v_t);
    execute format('revoke all on table public.%I from public, anon, authenticated', v_t);
    execute format('comment on table public.%I is %L', v_t, 'digital-football:espace-sponsor-etape3');
  end loop;
  foreach v_t in array array['encarts_autorises','encarts_mode','encarts_montant',
                             'cloture_le','cloture_par','reconduit_depuis'] loop
    execute format('comment on column public.sponsors.%I is %L', v_t, 'digital-football:espace-sponsor-etape3');
  end loop;
end $$;
-- Les sauvegardes et l'administration (service_role) gardent leur accès.
-- Aucun GRANT sur les nouvelles colonnes de sponsors : le club ne les modifie
-- que par les fonctions des blocs 2 à 4.

-- ─────────────────────────────────────────────────────────────────────────
-- E. Contrôles finaux (tout est annulé si l'un échoue).
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_t text;
  v_r text;
  v_p text;
  v_c text;
begin
  -- Tables fermées.
  foreach v_t in array array['sponsor_encarts','sponsor_affichages_jour','sponsor_contrat_versions'] loop
    if not (select relrowsecurity from pg_class where oid = ('public.' || v_t)::regclass) then
      raise exception 'ARRÊT : RLS non activée sur %.', v_t;
    end if;
    if exists (select 1 from pg_policies where schemaname = 'public' and tablename = v_t) then
      raise exception 'ARRÊT : une policy existe sur %.', v_t;
    end if;
    foreach v_r in array array['anon','authenticated','public'] loop
      foreach v_p in array array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] loop
        if has_table_privilege(v_r, 'public.' || v_t, v_p) then
          raise exception 'ARRÊT : % a le droit % sur %.', v_r, v_p, v_t;
        end if;
      end loop;
      foreach v_p in array array['SELECT','INSERT','UPDATE','REFERENCES'] loop
        if has_any_column_privilege(v_r, 'public.' || v_t, v_p) then
          raise exception 'ARRÊT : % a un droit % par colonne sur %.', v_r, v_p, v_t;
        end if;
      end loop;
    end loop;
  end loop;

  -- Nouvelles colonnes de sponsors : aucun droit d'écriture direct.
  foreach v_c in array array['encarts_autorises','encarts_mode','encarts_montant',
                             'cloture_le','cloture_par','reconduit_depuis'] loop
    foreach v_r in array array['anon','authenticated','public'] loop
      if has_column_privilege(v_r, 'public.sponsors', v_c, 'UPDATE')
         or has_column_privilege(v_r, 'public.sponsors', v_c, 'INSERT') then
        raise exception 'ARRÊT : % peut écrire directement sponsors.%.', v_r, v_c;
      end if;
    end loop;
  end loop;

  -- Droits du club sur ses colonnes : inchangés (26 et 26).
  if (select count(*) from information_schema.column_privileges
      where table_schema = 'public' and table_name = 'sponsors'
        and grantee = 'authenticated' and privilege_type = 'UPDATE') <> 26
     or (select count(*) from information_schema.column_privileges
         where table_schema = 'public' and table_name = 'sponsors'
           and grantee = 'authenticated' and privilege_type = 'INSERT') <> 26 then
    raise exception 'ARRÊT : les droits du club sur les colonnes de sponsors ont bougé.';
  end if;

  -- Fiches existantes : rien ne change pour elles.
  if exists (select 1 from public.sponsors
             where encarts_autorises or encarts_mode <> 'offert' or encarts_montant <> 0
                or cloture_le is not null or cloture_par is not null or reconduit_depuis is not null) then
    raise exception 'ARRÊT : une fiche existante n''a pas les valeurs de départ.';
  end if;

  -- Déclencheur des versions toujours identique.
  if md5(pg_get_functiondef('public.sponsors_contrat_version_maj()'::regprocedure))
     is distinct from '0e9b15ec8a95d60c6ab7edf3ebfe8189' then
    raise exception 'ARRÊT : sponsors_contrat_version_maj a changé.';
  end if;

  -- Index R2 et reconduction.
  if to_regclass('public.sponsor_encarts_un_en_ligne') is null
     or to_regclass('public.sponsor_encarts_un_soumis') is null
     or to_regclass('public.sponsors_reconduit_depuis_unique') is null then
    raise exception 'ARRÊT : un index unique est absent.';
  end if;

  -- Stockage : 4 règles, lecture et ajout inchangés, remplacement et
  -- effacement fermés sous encarts/.
  if (select count(*) from pg_policies
      where schemaname = 'storage' and tablename = 'objects' and policyname like 'logos_sponsors_%') <> 4 then
    raise exception 'ARRÊT : le nombre de règles du stockage logos-sponsors a changé.';
  end if;
  if (select qual from pg_policies where schemaname = 'storage' and tablename = 'objects'
        and policyname = 'logos_sponsors_select_gerant')
     is distinct from '((bucket_id = ''logos-sponsors''::text) AND sponsor_dossier_logo_autorise((storage.foldername(name))[1]))'
     or (select with_check from pg_policies where schemaname = 'storage' and tablename = 'objects'
           and policyname = 'logos_sponsors_insert_gerant')
     is distinct from '((bucket_id = ''logos-sponsors''::text) AND sponsor_dossier_logo_autorise((storage.foldername(name))[1]))' then
    raise exception 'ARRÊT : les règles de lecture ou d''ajout du stockage ont bougé.';
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
                   and policyname = 'logos_sponsors_update_gerant' and roles = '{authenticated}'
                   and qual like '%encarts%' and with_check like '%encarts%')
     or not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
                      and policyname = 'logos_sponsors_delete_gerant' and roles = '{authenticated}'
                      and qual like '%encarts%') then
    raise exception 'ARRÊT : remplacement ou effacement sous encarts/ encore ouvert.';
  end if;
end $$;

commit;
