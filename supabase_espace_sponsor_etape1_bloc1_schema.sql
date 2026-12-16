-- Espace sponsor, étape 1 — BLOC 1 : schéma (tables, colonnes, droits, version du contrat, plan « sponsor »).
--
-- PRÉREQUIS : sauvegarde Supabase faite juste avant (sauvegarder.sh).
-- Source : PLAN-espace-sponsor-etape1.md, sections 3 et 5.
--
-- Effets :
--   A. Trois nouvelles tables, fermées à tout accès direct (RLS activée, aucune
--      policy, aucun droit pour anon / authenticated / public). Elles ne seront
--      lues et écrites que par les fonctions des blocs 2 et 3.
--        comptes_sponsors        : l'entreprise (raison sociale, SIRET, secteur…)
--        sponsor_membres_compte  : qui gère ce compte (1 utilisateur = 1 compte)
--        sponsor_invitations     : lien d'accès envoyé par le club (14 jours, usage unique)
--   B. Table sponsors : 3 colonnes ajoutées (compte_sponsor_id,
--      contrat_confirme_le, contrat_version). Les droits d'écriture du club
--      passent de « toute la table » à « colonne par colonne » : le club garde
--      l'écriture de ses 26 colonnes actuelles, mais ne peut pas écrire les 3
--      nouvelles (seules les fonctions de la plateforme le peuvent).
--      Rappel durable : toute FUTURE colonne de sponsors modifiable depuis
--      l'appli devra recevoir son « grant insert, update (colonne) ».
--   C. Déclencheur de version : si le club change le montant, la date de
--      signature, la date de fin, le niveau ou la liste des contreparties
--      (libellé, échéance, ajout, suppression), la version du contrat augmente
--      de 1 et la confirmation du sponsor est effacée. Un versement ajouté ou
--      une contrepartie passée « fait » / preuve ajoutée ne changent rien (D3).
--   D. Plan « sponsor » ajouté à la contrainte profiles_plan_check et à la
--      liste v_plans_valides de handle_new_user (inscription de tous les
--      comptes). handle_new_user est reconstruite à partir de son texte
--      actuel en production, avec ce seul ajout ; si son texte n'est pas
--      exactement celui lu le 2026-12-11, ARRÊT sans rien modifier.
--
-- Garde-fous : tout est dans une seule transaction. Si un contrôle d'entrée
-- ou de sortie échoue, rien n'est modifié (message « ARRÊT : … »).
--
-- NE PAS EXÉCUTER SANS VALIDATION EXPLICITE.

begin;

set local check_function_bodies = on;

-- ─────────────────────────────────────────────────────────────────────────
-- 0. Contrôles d'entrée.
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_manquantes text;
  v_attendues text[] := array[
    'id','club_id','saison','entreprise','contact_nom','contact_email','contact_telephone',
    'niveau_id','montant_contrat','date_signature','date_fin','paiements','contreparties_livrees',
    'notes','created_at','role','contact_role','contreparties_suivi','acces_token',
    'demande_renouvellement','documents','logo_url','lien_url','afficher_bandeau',
    'ordre_bandeau','banniere_url'];
begin
  -- Phase 1 et phase 3 du chantier Sécurité Sponsors appliquées.
  if coalesce(obj_description(to_regprocedure('public.sponsors_peut_acceder(uuid, boolean)'), 'pg_proc'), '')
       not like 'digital-football:sponsors-phase1%' then
    raise exception 'ARRÊT : sponsors_peut_acceder (phase 1) absente. Rien n''a été modifié.';
  end if;
  if (select count(*) from pg_policies where schemaname = 'public' and tablename = 'sponsors'
        and policyname in ('sponsors_select_gestion','sponsors_insert_gestion',
                           'sponsors_update_gestion','sponsors_delete_gestion')) <> 4
     or exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'sponsors'
                and policyname in ('Club manages sponsors','sponsors_all','sponsors_bandeau_select')) then
    raise exception 'ARRÊT : policies de la phase 3 absentes ou anciennes policies présentes. Rien n''a été modifié.';
  end if;

  -- Colonnes attendues de sponsors, et nouvelles colonnes encore absentes.
  select string_agg(c, ', ') into v_manquantes
  from unnest(v_attendues) c
  where not exists (select 1 from information_schema.columns
                    where table_schema = 'public' and table_name = 'sponsors' and column_name = c);
  if v_manquantes is not null then
    raise exception 'ARRÊT : colonnes absentes de sponsors : %. Rien n''a été modifié.', v_manquantes;
  end if;
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'sponsors'
               and column_name in ('compte_sponsor_id','contrat_confirme_le','contrat_version')) then
    raise exception 'ARRÊT : les colonnes de l''espace sponsor existent déjà (script déjà lancé ?). Rien n''a été modifié.';
  end if;
  if (select count(*) from information_schema.columns
      where table_schema = 'public' and table_name = 'sponsors') <> 26 then
    raise exception 'ARRÊT : sponsors n''a pas exactement 26 colonnes (une colonne a été ajoutée depuis le 2026-12-11). Rien n''a été modifié.';
  end if;

  -- Aucune table, aucun déclencheur, aucune fonction du même nom.
  if to_regclass('public.comptes_sponsors') is not null
     or to_regclass('public.sponsor_membres_compte') is not null
     or to_regclass('public.sponsor_invitations') is not null then
    raise exception 'ARRÊT : une table de l''espace sponsor existe déjà (script déjà lancé ?). Rien n''a été modifié.';
  end if;
  if exists (select 1 from pg_trigger where tgrelid = 'public.sponsors'::regclass and not tgisinternal) then
    raise exception 'ARRÊT : un déclencheur existe déjà sur sponsors. Rien n''a été modifié.';
  end if;
  if to_regprocedure('public.sponsors_contrat_version_maj()') is not null then
    raise exception 'ARRÊT : la fonction sponsors_contrat_version_maj existe déjà. Rien n''a été modifié.';
  end if;

  -- Tronc commun de l'inscription : exactement le texte lu le 2026-12-11.
  if md5(pg_get_functiondef('public.handle_new_user()'::regprocedure)) <> '61fc48d1108b72884b035f1111a4d365' then
    raise exception 'ARRÊT : handle_new_user a changé depuis le 2026-12-11. Rien n''a été modifié.';
  end if;
  if (select pg_get_constraintdef(oid) from pg_constraint
      where conrelid = 'public.profiles'::regclass and conname = 'profiles_plan_check')
     is distinct from
     'CHECK ((plan = ANY (ARRAY[''joueur_starter''::text, ''joueur_pro''::text, ''educateur''::text, ''scout''::text, ''club''::text, ''dirigeant''::text])))' then
    raise exception 'ARRÊT : la contrainte profiles_plan_check a changé depuis le 2026-12-11. Rien n''a été modifié.';
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────
-- A. Nouvelles tables.
-- ─────────────────────────────────────────────────────────────────────────

-- Compte entreprise. Secteurs = liste D10 ; « tabac » n'y figure pas : il est
-- refusé, aucun compte ne peut porter ce secteur. alcool et jeux_argent
-- ouvrent un compte en_attente_validation (règle appliquée au bloc 2).
-- cree_par : suppression du compte utilisateur => suppression du compte
-- entreprise (1 utilisateur = 1 compte à l'étape 1) ; les fiches sponsors du
-- club restent, simplement détachées (compte_sponsor_id remis à null).
create table public.comptes_sponsors (
  id                 uuid primary key default gen_random_uuid(),
  raison_sociale     text not null check (char_length(btrim(raison_sociale)) between 2 and 120),
  siret              text not null check (siret ~ '^[0-9]{14}$'),
  secteur            text not null check (secteur in (
                       'restauration','commerce_detail','equipement_sportif','sante_bien_etre',
                       'automobile','immobilier_btp','banque_assurance','numerique_telecoms',
                       'services_entreprises','energie','agriculture_alimentation',
                       'alcool','jeux_argent','autre')),
  adresse            text check (adresse is null or char_length(adresse) <= 300),
  contact_nom        text check (contact_nom is null or char_length(contact_nom) <= 120),
  contact_email      text check (contact_email is null or char_length(contact_email) <= 254),
  contact_telephone  text check (contact_telephone is null or char_length(contact_telephone) <= 40),
  statut             text not null default 'actif'
                       check (statut in ('actif','en_attente_validation','refuse')),
  cree_par           uuid not null references auth.users(id) on delete cascade,
  created_at         timestamptz not null default now(),
  statut_modifie_le  timestamptz
);
create index comptes_sponsors_cree_par_idx on public.comptes_sponsors (cree_par);

-- Membres d'un compte. user_id unique : un utilisateur appartient à un seul
-- compte. Rôle « gerant » seulement à l'étape 1 (vendeur à l'étape 2).
create table public.sponsor_membres_compte (
  id          uuid primary key default gen_random_uuid(),
  compte_id   uuid not null references public.comptes_sponsors(id) on delete cascade,
  user_id     uuid not null unique references auth.users(id) on delete cascade,
  role        text not null default 'gerant' check (role in ('gerant')),
  created_at  timestamptz not null default now()
);
create index sponsor_membres_compte_compte_idx on public.sponsor_membres_compte (compte_id);

-- Invitations envoyées par le club. « Expirée » = en_attente et expire_le
-- dépassée (calculé à la lecture). Une seule invitation en attente par fiche.
create table public.sponsor_invitations (
  id                 uuid primary key default gen_random_uuid(),
  sponsor_id         uuid not null references public.sponsors(id) on delete cascade,
  email              text not null check (char_length(email) <= 254
                                          and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  jeton              uuid not null unique default gen_random_uuid(),
  statut             text not null default 'en_attente'
                       check (statut in ('en_attente','acceptee','annulee')),
  expire_le          timestamptz not null default (now() + interval '14 days'),
  cree_par           uuid references auth.users(id) on delete set null,
  created_at         timestamptz not null default now(),
  acceptee_le        timestamptz,
  compte_sponsor_id  uuid references public.comptes_sponsors(id) on delete set null,
  check (statut <> 'acceptee' or acceptee_le is not null)
);
create unique index sponsor_invitations_une_en_attente
  on public.sponsor_invitations (sponsor_id) where statut = 'en_attente';

-- Fermeture : RLS sans aucune policy, aucun droit direct. (Les droits par
-- défaut du schéma public donnent tout à anon et authenticated : on les retire.)
alter table public.comptes_sponsors       enable row level security;
alter table public.sponsor_membres_compte enable row level security;
alter table public.sponsor_invitations    enable row level security;
revoke all on table public.comptes_sponsors       from public, anon, authenticated;
revoke all on table public.sponsor_membres_compte from public, anon, authenticated;
revoke all on table public.sponsor_invitations    from public, anon, authenticated;

comment on table public.comptes_sponsors       is 'digital-football:espace-sponsor-etape1 — compte entreprise sponsor (accès uniquement par fonctions)';
comment on table public.sponsor_membres_compte is 'digital-football:espace-sponsor-etape1 — membres d''un compte sponsor (accès uniquement par fonctions)';
comment on table public.sponsor_invitations    is 'digital-football:espace-sponsor-etape1 — invitations club vers sponsor, jeton 14 jours usage unique (accès uniquement par fonctions)';

-- ─────────────────────────────────────────────────────────────────────────
-- B. Colonnes de sponsors et droits par colonne.
-- ─────────────────────────────────────────────────────────────────────────
alter table public.sponsors
  add column compte_sponsor_id   uuid references public.comptes_sponsors(id) on delete set null,
  add column contrat_confirme_le timestamptz,
  add column contrat_version     integer not null default 1 check (contrat_version >= 1);
create index sponsors_compte_sponsor_idx on public.sponsors (compte_sponsor_id) where compte_sponsor_id is not null;

-- Retirer INSERT / UPDATE sur toute la table retire aussi ces droits sur
-- chaque colonne ; on les redonne ensuite colonne par colonne, sauf les 3
-- nouvelles. SELECT et DELETE ne changent pas.
revoke insert, update on table public.sponsors from authenticated;
do $$
declare
  v_cols text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_cols
  from information_schema.columns
  where table_schema = 'public' and table_name = 'sponsors'
    and column_name not in ('compte_sponsor_id','contrat_confirme_le','contrat_version');
  execute format('grant insert (%s), update (%s) on table public.sponsors to authenticated', v_cols, v_cols);
end $$;

-- ─────────────────────────────────────────────────────────────────────────
-- C. Déclencheur de version du contrat.
-- ─────────────────────────────────────────────────────────────────────────
-- Les termes d'une contrepartie = (id, label, echeance), triés pour qu'un
-- simple réordonnancement ne compte pas. statut et preuve_url sont ignorés.
create function public.sponsors_contrat_version_maj()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_old jsonb;
  v_new jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object('id', e->'id', 'label', e->'label', 'echeance', e->'echeance')
                            order by coalesce(e->>'id', ''), coalesce(e->>'label', ''), coalesce(e->>'echeance', '')),
                  '[]'::jsonb)
    into v_old
  from jsonb_array_elements(case when jsonb_typeof(old.contreparties_suivi) = 'array'
                                 then old.contreparties_suivi else '[]'::jsonb end) e;
  select coalesce(jsonb_agg(jsonb_build_object('id', e->'id', 'label', e->'label', 'echeance', e->'echeance')
                            order by coalesce(e->>'id', ''), coalesce(e->>'label', ''), coalesce(e->>'echeance', '')),
                  '[]'::jsonb)
    into v_new
  from jsonb_array_elements(case when jsonb_typeof(new.contreparties_suivi) = 'array'
                                 then new.contreparties_suivi else '[]'::jsonb end) e;

  if new.montant_contrat is distinct from old.montant_contrat
     or new.date_signature is distinct from old.date_signature
     or new.date_fin       is distinct from old.date_fin
     or new.niveau_id      is distinct from old.niveau_id
     or v_new is distinct from v_old then
    new.contrat_version     := old.contrat_version + 1;
    new.contrat_confirme_le := null;
  end if;
  return new;
end;
$$;
revoke all on function public.sponsors_contrat_version_maj() from public, anon, authenticated;
comment on function public.sponsors_contrat_version_maj() is
  'digital-football:espace-sponsor-etape1 — version du contrat +1 et confirmation effacée si montant, dates, niveau ou contreparties (libellé, échéance) changent';

create trigger sponsors_contrat_version
  before update on public.sponsors
  for each row execute function public.sponsors_contrat_version_maj();

-- ─────────────────────────────────────────────────────────────────────────
-- D. Plan « sponsor ».
-- ─────────────────────────────────────────────────────────────────────────
alter table public.profiles drop constraint profiles_plan_check;
alter table public.profiles add constraint profiles_plan_check
  check (plan = any (array['joueur_starter','joueur_pro','educateur','scout','club','dirigeant','sponsor']));

-- handle_new_user : texte actuel de production (contrôlé en section 0), avec
-- pour seul changement 'sponsor' ajouté à v_plans_valides. v_plans_gratuits
-- n'est pas touché : un compte sponsor n'a aucun abonnement actif.
do $$
declare
  v_def  text := pg_get_functiondef('public.handle_new_user()'::regprocedure);
  v_av   constant text := $t$array['joueur_starter','joueur_pro','educateur','scout','club','dirigeant'];$t$;
  v_ap   constant text := $t$array['joueur_starter','joueur_pro','educateur','scout','club','dirigeant','sponsor'];$t$;
  v_new  text;
begin
  if (char_length(v_def) - char_length(replace(v_def, v_av, ''))) / char_length(v_av) <> 1 then
    raise exception 'ARRÊT : la liste v_plans_valides n''apparaît pas exactement une fois dans handle_new_user. Rien n''a été modifié.';
  end if;
  v_new := replace(v_def, v_av, v_ap);
  execute v_new;
  if pg_get_functiondef('public.handle_new_user()'::regprocedure) is distinct from v_new then
    raise exception 'ARRÊT : handle_new_user recréée ne correspond pas au texte attendu. Rien n''a été modifié.';
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────
-- E. Contrôles finaux (tout est annulé si l'un échoue).
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_t text;
  v_r text;
  v_p text;
  v_c text;
  v_id uuid;
  v_v0 int; v_v1 int; v_v2 int; v_v3 int; v_v4 int; v_v5 int;
  v_conf timestamptz;
begin
  -- Tables fermées.
  foreach v_t in array array['comptes_sponsors','sponsor_membres_compte','sponsor_invitations'] loop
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

  -- sponsors : plus d'écriture sur toute la table, lecture et suppression inchangées.
  if has_table_privilege('authenticated', 'public.sponsors', 'INSERT')
     or has_table_privilege('authenticated', 'public.sponsors', 'UPDATE') then
    raise exception 'ARRÊT : authenticated garde INSERT ou UPDATE sur toute la table sponsors.';
  end if;
  if not has_table_privilege('authenticated', 'public.sponsors', 'SELECT')
     or not has_table_privilege('authenticated', 'public.sponsors', 'DELETE') then
    raise exception 'ARRÊT : authenticated a perdu SELECT ou DELETE sur sponsors.';
  end if;
  -- Les 26 colonnes actuelles restent modifiables (celles écrites par GestionSponsors en tête).
  for v_c in select column_name from information_schema.columns
             where table_schema = 'public' and table_name = 'sponsors'
               and column_name not in ('compte_sponsor_id','contrat_confirme_le','contrat_version') loop
    if not has_column_privilege('authenticated', 'public.sponsors', v_c, 'INSERT')
       or not has_column_privilege('authenticated', 'public.sponsors', v_c, 'UPDATE') then
      raise exception 'ARRÊT : authenticated ne peut plus écrire la colonne sponsors.%.', v_c;
    end if;
  end loop;
  foreach v_c in array array['compte_sponsor_id','contrat_confirme_le','contrat_version'] loop
    if has_column_privilege('authenticated', 'public.sponsors', v_c, 'INSERT')
       or has_column_privilege('authenticated', 'public.sponsors', v_c, 'UPDATE') then
      raise exception 'ARRÊT : authenticated peut écrire la colonne sponsors.%.', v_c;
    end if;
    if not has_column_privilege('authenticated', 'public.sponsors', v_c, 'SELECT') then
      raise exception 'ARRÊT : authenticated ne peut pas lire la colonne sponsors.%.', v_c;
    end if;
  end loop;
  if has_any_column_privilege('anon', 'public.sponsors', 'SELECT')
     or has_any_column_privilege('anon', 'public.sponsors', 'INSERT')
     or has_any_column_privilege('anon', 'public.sponsors', 'UPDATE') then
    raise exception 'ARRÊT : anon a un droit sur sponsors.';
  end if;
  if (select count(*) from pg_policies where schemaname = 'public' and tablename = 'sponsors') <> 7 then
    raise exception 'ARRÊT : le nombre de policies de sponsors a changé (7 attendues).';
  end if;

  -- Déclencheur présent et actif.
  if not exists (select 1 from pg_trigger where tgrelid = 'public.sponsors'::regclass
                 and tgname = 'sponsors_contrat_version' and tgenabled = 'O') then
    raise exception 'ARRÊT : déclencheur sponsors_contrat_version absent ou inactif.';
  end if;
  if has_function_privilege('anon', 'public.sponsors_contrat_version_maj()', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.sponsors_contrat_version_maj()', 'EXECUTE') then
    raise exception 'ARRÊT : la fonction du déclencheur est exécutable par anon ou authenticated.';
  end if;

  -- Essai réel du déclencheur sur une fiche existante, annulé aussitôt.
  select id into v_id from public.sponsors order by created_at nulls last limit 1;
  if v_id is not null then
    begin
      select contrat_version into v_v0 from public.sponsors where id = v_id;
      -- 1. Confirmation seule : version inchangée.
      update public.sponsors set contrat_confirme_le = now() where id = v_id;
      select contrat_version, contrat_confirme_le into v_v1, v_conf from public.sponsors where id = v_id;
      if v_conf is null then raise exception 'ARRÊT : la confirmation seule a été effacée.'; end if;
      -- 2. Versement ajouté : version inchangée, confirmation gardée.
      update public.sponsors set paiements = coalesce(paiements, '[]'::jsonb)
             || '[{"date":"2026-12-11","mode":"test","montant":1}]'::jsonb where id = v_id;
      select contrat_version, contrat_confirme_le into v_v2, v_conf from public.sponsors where id = v_id;
      if v_conf is null then raise exception 'ARRÊT : un versement a effacé la confirmation.'; end if;
      -- 3. Contrepartie ajoutée puis passée « fait » avec preuve.
      update public.sponsors set contreparties_suivi = coalesce(contreparties_suivi, '[]'::jsonb)
             || '[{"id":"test-bloc1","label":"Essai","echeance":null,"statut":"a_faire","preuve_url":null}]'::jsonb
       where id = v_id;
      select contrat_version into v_v3 from public.sponsors where id = v_id;
      update public.sponsors set contrat_confirme_le = now() where id = v_id;
      update public.sponsors set contreparties_suivi = (
               select jsonb_agg(case when e->>'id' = 'test-bloc1'
                                     then e || '{"statut":"fait","preuve_url":"https://exemple.test/p.jpg"}'::jsonb
                                     else e end)
               from jsonb_array_elements(contreparties_suivi) e)
       where id = v_id;
      select contrat_version, contrat_confirme_le into v_v4, v_conf from public.sponsors where id = v_id;
      if v_conf is null then raise exception 'ARRÊT : passer une contrepartie « fait » a effacé la confirmation.'; end if;
      -- 4. Montant changé : version +1, confirmation effacée.
      update public.sponsors set montant_contrat = coalesce(montant_contrat, 0) + 1 where id = v_id;
      select contrat_version, contrat_confirme_le into v_v5, v_conf from public.sponsors where id = v_id;
      if v_conf is not null then raise exception 'ARRÊT : changer le montant n''a pas effacé la confirmation.'; end if;
      raise exception 'df_essai_bloc1_annule';
    exception when others then
      if sqlerrm <> 'df_essai_bloc1_annule' then raise; end if;
    end;
    if not (v_v0 = 1 and v_v1 = 1 and v_v2 = 1 and v_v3 = 2 and v_v4 = 2 and v_v5 = 3) then
      raise exception 'ARRÊT : déclencheur de version incorrect (versions % % % % % %).', v_v0, v_v1, v_v2, v_v3, v_v4, v_v5;
    end if;
    if exists (select 1 from public.sponsors where id = v_id and contrat_version <> 1) then
      raise exception 'ARRÊT : l''essai du déclencheur n''a pas été annulé.';
    end if;
  end if;

  -- Plan sponsor.
  if (select pg_get_constraintdef(oid) from pg_constraint
      where conrelid = 'public.profiles'::regclass and conname = 'profiles_plan_check') not like '%''sponsor''::text%' then
    raise exception 'ARRÊT : profiles_plan_check n''accepte pas sponsor.';
  end if;
  if pg_get_functiondef('public.handle_new_user()'::regprocedure)
       not like $t$%'club','dirigeant','sponsor'];%$t$ then
    raise exception 'ARRÊT : handle_new_user n''accepte pas sponsor.';
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'on_auth_user_created'
                 and tgrelid = 'auth.users'::regclass and tgfoid = 'public.handle_new_user()'::regprocedure) then
    raise exception 'ARRÊT : le déclencheur d''inscription on_auth_user_created n''est plus relié à handle_new_user.';
  end if;

  raise notice 'Bloc 1 espace sponsor : tous les contrôles sont OK.';
end $$;

commit;
