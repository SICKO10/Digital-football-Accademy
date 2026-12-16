-- Espace sponsor, étape 2 — BLOC 1 : schéma (tables, interrupteur, droits).
--
-- PRÉREQUIS : sauvegarde Supabase faite juste avant (sauvegarder.sh).
-- Source : PLAN-espace-sponsor-etape2.md, sections 2 (E1 à E15) et 6.
--
-- Effets :
--   A. Sept nouvelles tables, fermées à tout accès direct (RLS activée, aucune
--      policy, aucun droit pour anon / authenticated / public). Elles ne seront
--      lues et écrites que par les fonctions des blocs 2 à 5.
--        sponsor_reglages             : l'interrupteur global (une seule ligne, à false)
--        sponsor_offres_qr            : l'offre QR d'une fiche sponsor (E1 : une seule active)
--        avantages_consentements      : l'adhérent a activé ses avantages (E5)
--        cartes_avantage              : une carte par adhérent et par club
--        jetons_carte                 : QR de 5 minutes + code court de 8 caractères (E8)
--        sponsor_passages             : les achats scannés en caisse
--        sponsor_invitations_vendeurs : lien d'invitation d'un vendeur (E13)
--   B. sponsor_membres_compte : le rôle « vendeur » est accepté en plus de « gerant ».
--   C. comptes_sponsors : colonne cgu_acceptees_le (E15). La table reste fermée
--      (aucun droit direct) : aucun GRANT à donner, seule une fonction l'écrira.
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
begin
  -- Étape 1 en place.
  foreach v_t in array array['comptes_sponsors','sponsor_membres_compte','sponsor_invitations','sponsors','clubs'] loop
    if to_regclass('public.' || v_t) is null then
      raise exception 'ARRÊT : la table % est absente (étape 1 non appliquée ?). Rien n''a été modifié.', v_t;
    end if;
  end loop;
  if to_regprocedure('public.sponsor_compte_actif_id()') is null then
    raise exception 'ARRÊT : la fonction sponsor_compte_actif_id (étape 1) est absente. Rien n''a été modifié.';
  end if;
  if to_regprocedure('extensions.gen_random_bytes(integer)') is null then
    raise exception 'ARRÊT : pgcrypto (extensions.gen_random_bytes) est absent. Rien n''a été modifié.';
  end if;

  -- Rien de l'étape 2.
  foreach v_t in array array['sponsor_reglages','sponsor_offres_qr','avantages_consentements',
                             'cartes_avantage','jetons_carte','sponsor_passages','sponsor_invitations_vendeurs'] loop
    if to_regclass('public.' || v_t) is not null then
      raise exception 'ARRÊT : la table % existe déjà (script déjà lancé ?). Rien n''a été modifié.', v_t;
    end if;
  end loop;
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'comptes_sponsors' and column_name = 'cgu_acceptees_le') then
    raise exception 'ARRÊT : comptes_sponsors.cgu_acceptees_le existe déjà. Rien n''a été modifié.';
  end if;

  -- Contrainte de rôle exactement celle lue le 2026-12-11.
  if (select pg_get_constraintdef(oid) from pg_constraint
      where conrelid = 'public.sponsor_membres_compte'::regclass
        and conname = 'sponsor_membres_compte_role_check')
     is distinct from 'CHECK ((role = ''gerant''::text))' then
    raise exception 'ARRÊT : la contrainte de rôle de sponsor_membres_compte a changé depuis le 2026-12-11. Rien n''a été modifié.';
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────
-- A. Tables.
-- ─────────────────────────────────────────────────────────────────────────

-- Interrupteur : une seule ligne possible (id toujours true).
create table public.sponsor_reglages (
  id boolean primary key default true check (id),
  avantages_actifs boolean not null default false,
  modifie_le timestamptz not null default now()
);
insert into public.sponsor_reglages (id, avantages_actifs) values (true, false);

-- Offre QR (E1, E4, E7). « soumise » = envoyée au club, en attente de relecture.
create table public.sponsor_offres_qr (
  id uuid primary key default gen_random_uuid(),
  sponsor_id uuid not null references public.sponsors(id) on delete cascade,
  type_remise text not null check (type_remise in ('aucune','pourcentage','montant')),
  valeur numeric(10,2),
  conditions text check (conditions is null or char_length(conditions) <= 500),
  date_debut date not null,
  date_fin date,
  statut text not null default 'brouillon' check (statut in ('brouillon','soumise','publiee','retiree')),
  reservee_majeurs boolean not null default false,
  declaration_non_alcool boolean not null default false,
  cree_par uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  modifie_le timestamptz not null default now(),
  soumise_le timestamptz,
  publiee_le timestamptz,
  publiee_par uuid references auth.users(id) on delete set null,
  retiree_le timestamptz,
  retiree_par uuid references auth.users(id) on delete set null,
  check (date_fin is null or date_fin >= date_debut),
  check (
    (type_remise = 'aucune' and valeur is null)
    or (type_remise = 'pourcentage' and valeur > 0 and valeur <= 100)
    or (type_remise = 'montant' and valeur > 0 and valeur <= 10000)
  ),
  check (statut <> 'publiee' or publiee_le is not null),
  check (statut <> 'retiree' or retiree_le is not null)
);
-- E1 : une seule offre non retirée par fiche sponsor (= club + saison).
create unique index sponsor_offres_qr_une_active
  on public.sponsor_offres_qr (sponsor_id) where statut <> 'retiree';

-- Consentement de l'adhérent (E5).
create table public.avantages_consentements (
  user_id uuid primary key references auth.users(id) on delete cascade,
  actif boolean not null default false,
  active_le timestamptz,
  desactive_le timestamptz,
  check (not actif or active_le is not null)
);

-- Carte : une par adhérent et par club. code_carte n'est jamais affiché.
create table public.cartes_avantage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  club_id uuid not null references public.clubs(id) on delete cascade,
  code_carte uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now(),
  unique (user_id, club_id)
);

-- Jetons de QR (E8) : 5 minutes, usage unique à la validation.
create table public.jetons_carte (
  id uuid primary key default gen_random_uuid(),
  carte_id uuid not null references public.cartes_avantage(id) on delete cascade,
  jeton text not null unique check (char_length(jeton) between 32 and 128),
  code_court text not null unique check (code_court ~ '^[A-Z0-9]{8}$'),
  created_at timestamptz not null default now(),
  expire_le timestamptz not null,
  utilise_le timestamptz,
  check (expire_le > created_at and expire_le <= created_at + interval '10 minutes')
);
create index jetons_carte_carte on public.jetons_carte (carte_id);
create index jetons_carte_expire on public.jetons_carte (expire_le);

-- Passages en caisse. Les montants restent si la fiche, l'offre ou le compte
-- disparaissent (set null) ; adherent_id est effaçable (E12) et jamais renvoyé
-- à un sponsor.
create table public.sponsor_passages (
  id uuid primary key default gen_random_uuid(),
  offre_id uuid references public.sponsor_offres_qr(id) on delete set null,
  sponsor_id uuid references public.sponsors(id) on delete set null,
  compte_sponsor_id uuid references public.comptes_sponsors(id) on delete set null,
  club_id uuid not null references public.clubs(id) on delete cascade,
  saison text,
  montant numeric(10,2) not null check (montant > 0 and montant <= 100000),
  remise_appliquee numeric(10,2) not null default 0 check (remise_appliquee >= 0 and remise_appliquee <= montant),
  saisi_par uuid references auth.users(id) on delete set null,
  cree_le timestamptz not null default now(),
  annule_le timestamptz,
  annule_par uuid references auth.users(id) on delete set null,
  adherent_id uuid references auth.users(id) on delete set null,
  check (annule_le is null or annule_le >= cree_le)
);
create index sponsor_passages_sponsor on public.sponsor_passages (sponsor_id, cree_le);
create index sponsor_passages_club on public.sponsor_passages (club_id, cree_le);
create index sponsor_passages_compte on public.sponsor_passages (compte_sponsor_id, cree_le);
create index sponsor_passages_offre on public.sponsor_passages (offre_id);
create index sponsor_passages_adherent on public.sponsor_passages (adherent_id) where adherent_id is not null;

-- Invitations de vendeurs (E13).
create table public.sponsor_invitations_vendeurs (
  id uuid primary key default gen_random_uuid(),
  compte_sponsor_id uuid not null references public.comptes_sponsors(id) on delete cascade,
  email text not null check (char_length(email) <= 254 and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  jeton uuid not null unique default gen_random_uuid(),
  statut text not null default 'en_attente' check (statut in ('en_attente','acceptee','annulee')),
  created_at timestamptz not null default now(),
  expire_le timestamptz not null default now() + interval '14 days',
  cree_par uuid references auth.users(id) on delete set null,
  acceptee_le timestamptz,
  acceptee_par uuid references auth.users(id) on delete set null,
  check (statut <> 'acceptee' or acceptee_le is not null)
);
-- Une seule invitation en attente par e-mail et par compte.
create unique index sponsor_invitations_vendeurs_une_attente
  on public.sponsor_invitations_vendeurs (compte_sponsor_id, lower(email)) where statut = 'en_attente';

-- ─────────────────────────────────────────────────────────────────────────
-- B. Rôle vendeur. C. CGU sponsor.
-- ─────────────────────────────────────────────────────────────────────────
alter table public.sponsor_membres_compte drop constraint sponsor_membres_compte_role_check;
alter table public.sponsor_membres_compte
  add constraint sponsor_membres_compte_role_check check (role in ('gerant','vendeur'));

alter table public.comptes_sponsors add column cgu_acceptees_le timestamptz;

-- ─────────────────────────────────────────────────────────────────────────
-- D. Fermeture et marqueurs.
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_t text;
begin
  foreach v_t in array array['sponsor_reglages','sponsor_offres_qr','avantages_consentements',
                             'cartes_avantage','jetons_carte','sponsor_passages','sponsor_invitations_vendeurs'] loop
    execute format('alter table public.%I enable row level security', v_t);
    execute format('revoke all on table public.%I from public, anon, authenticated', v_t);
    execute format('comment on table public.%I is %L', v_t, 'digital-football:espace-sponsor-etape2');
  end loop;
end $$;
-- Les sauvegardes et l'administration (service_role) gardent leur accès.
-- Le marqueur de la colonne ajoutée sert au script d'annulation.
comment on column public.comptes_sponsors.cgu_acceptees_le is 'digital-football:espace-sponsor-etape2';

-- ─────────────────────────────────────────────────────────────────────────
-- E. Contrôles finaux (tout est annulé si l'un échoue).
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_t text;
  v_r text;
  v_p text;
begin
  foreach v_t in array array['sponsor_reglages','sponsor_offres_qr','avantages_consentements',
                             'cartes_avantage','jetons_carte','sponsor_passages','sponsor_invitations_vendeurs'] loop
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

  -- comptes_sponsors reste fermée.
  foreach v_r in array array['anon','authenticated','public'] loop
    if has_any_column_privilege(v_r, 'public.comptes_sponsors', 'SELECT')
       or has_any_column_privilege(v_r, 'public.comptes_sponsors', 'UPDATE')
       or has_any_column_privilege(v_r, 'public.comptes_sponsors', 'INSERT') then
      raise exception 'ARRÊT : % a un droit sur comptes_sponsors.', v_r;
    end if;
  end loop;

  -- Interrupteur : une ligne, éteint.
  if (select count(*) from public.sponsor_reglages) <> 1
     or (select avantages_actifs from public.sponsor_reglages) is distinct from false then
    raise exception 'ARRÊT : l''interrupteur n''est pas une ligne unique à false.';
  end if;

  -- Rôle vendeur accepté, rôle inconnu refusé (essais sans rien écrire).
  if (select pg_get_constraintdef(oid) from pg_constraint
      where conrelid = 'public.sponsor_membres_compte'::regclass
        and conname = 'sponsor_membres_compte_role_check')
     not like '%vendeur%' then
    raise exception 'ARRÊT : la contrainte de rôle n''accepte pas vendeur.';
  end if;

  -- Index E1 présent.
  if to_regclass('public.sponsor_offres_qr_une_active') is null then
    raise exception 'ARRÊT : index « une offre active par fiche » absent.';
  end if;
end $$;

commit;
