-- Banc discipline : reproduction minimale de la prod (tables touchées et
-- fonctions de droits recopiées telles quelles depuis la prod le 2026-11-27).
do $$ begin if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; create role authenticated nologin; create role service_role nologin; end if; end $$;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('bench.uid', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to public;
grant usage on schema public to anon, authenticated, service_role;
create extension if not exists pgcrypto;
-- Supabase donne par défaut tous les droits aux rôles de l'API sur les nouveaux objets :
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;

create table public.profiles (id uuid primary key, plan text, email text);
create table public.staff_club (id uuid primary key default gen_random_uuid(), club_id uuid references profiles(id) on delete cascade, user_id uuid references profiles(id) on delete cascade, role text, unique(club_id,user_id));
create table public.role_categories_access (id uuid primary key default gen_random_uuid(), club_id uuid not null, role text not null, categories jsonb default '[]', acces_complet boolean default false, unique(club_id, role));
create table public.club_educateurs (id uuid primary key default gen_random_uuid(), club_id uuid not null references profiles(id), educateur_id uuid not null references profiles(id), statut text default 'en_attente', unique(club_id, educateur_id));
create table public.categories (id uuid primary key default gen_random_uuid(), club_id uuid not null, nom text not null, nom_cle text, mode text not null default 'par_equipe');
create table public.club_categories (id uuid primary key default gen_random_uuid(), club_id uuid not null references profiles(id), nom text not null, equipe text not null default 'A', educateur_id uuid references profiles(id), categorie_id uuid references categories(id));
create table public.equipe_joueurs (id uuid primary key default gen_random_uuid(), educateur_id uuid references profiles(id) on delete cascade, prenom text not null, nom text, poste text, categorie text, club_categorie_id uuid references club_categories(id), email text, joueur_id uuid references profiles(id), categorie_id uuid references categories(id), date_naissance date);
create table public.affiliations (id uuid primary key default gen_random_uuid(), educateur_id uuid, joueur_id uuid references profiles(id) on delete cascade, statut text default 'en_attente', created_at timestamptz default now(), equipe_joueur_id uuid references equipe_joueurs(id));
create table public.parents_acces (id uuid primary key default gen_random_uuid(), joueur_id uuid, parent_id uuid, statut text);
create table public.dirigeant_acces (id uuid primary key default gen_random_uuid(), educateur_id uuid references profiles(id) on delete cascade, dirigeant_id uuid references profiles(id), statut text, permissions jsonb);
create table public.matchs_equipe (id uuid primary key default gen_random_uuid(), educateur_id uuid not null references profiles(id) on delete cascade, date date not null, adversaire text not null default 'X', competition text, score_nous integer, score_eux integer, club_categorie_id uuid references club_categories(id));
create table public.stats_match_joueur (id uuid primary key default gen_random_uuid(), joueur_id uuid not null, match_id uuid, date date, cartons_jaunes integer, cartons_rouges integer);
create table public.stats_match (id uuid primary key default gen_random_uuid(), match_id uuid references matchs_equipe(id) on delete cascade, joueur_id uuid, educateur_id uuid, minutes integer, buts integer, passes_dec integer, clean_sheet boolean, carton_jaune boolean, carton_rouge boolean, victoire boolean, unique(match_id, joueur_id));
create table public.convocations (id uuid primary key default gen_random_uuid(), match_id uuid references matchs_equipe(id) on delete cascade, equipe_id uuid, club_id uuid, educateur_id uuid);

-- Fonctions de la prod (copie exacte du corps)
create function public.est_parent_accepte_de(p_joueur_id uuid) returns boolean language sql stable security definer set search_path to 'public' as $$
  SELECT EXISTS (SELECT 1 FROM parents_acces WHERE joueur_id = p_joueur_id AND parent_id = auth.uid() AND statut = 'accepte'); $$;
create function public.evaluation_cle_categorie(p_texte text) returns text language sql immutable set search_path to '' as $$
  select case when p_texte is null then null when upper(regexp_replace(p_texte, '\s+', '', 'g')) ~ '^[A-Z0-9]{2,12}$' then upper(regexp_replace(p_texte, '\s+', '', 'g')) else null end $$;
create function public.evaluation_famille_poste(p text) returns text language sql immutable as $$ select p $$;
create function public.secu_educateur_accepte_club(p_club_id uuid) returns boolean language sql stable security definer set search_path to '' as $$
  select auth.uid() is not null and p_club_id is not null and exists (select 1 from public.club_educateurs ce where ce.club_id = p_club_id and ce.educateur_id = auth.uid() and ce.statut = 'accepte') $$;
create function public.secu_club_ou_president(p_club_id uuid) returns boolean language sql stable security definer set search_path to '' as $$
  select auth.uid() is not null and p_club_id is not null and ((p_club_id = auth.uid() and exists (select 1 from public.profiles pr where pr.id = p_club_id and pr.plan = 'club'))
    or exists (select 1 from public.staff_club sc where sc.club_id = p_club_id and sc.user_id = auth.uid() and sc.role = 'president')) $$;
create function public.secu_club_ou_staff(p_club_id uuid) returns boolean language sql stable security definer set search_path to '' as $$
  select auth.uid() is not null and p_club_id is not null and ((p_club_id = auth.uid() and exists (select 1 from public.profiles pr where pr.id = p_club_id and pr.plan = 'club'))
    or exists (select 1 from public.staff_club sc where sc.club_id = p_club_id and sc.user_id = auth.uid() and sc.role is not null)) $$;
create function public.secu_membre_club(p_club_id uuid) returns boolean language sql stable security definer set search_path to '' as $$
  select public.secu_club_ou_staff(p_club_id) or public.secu_educateur_accepte_club(p_club_id) $$;
create function public.categories_compte_educateur(p_categorie_id uuid, p_compte uuid) returns boolean language sql stable security definer set search_path to '' as $$
  select p_categorie_id is not null and p_compte is not null and exists (select 1 from public.club_categories cc where cc.categorie_id = p_categorie_id and cc.educateur_id = p_compte) $$;
create function public.categories_commun_educateur(p_categorie_id uuid) returns boolean language sql stable security definer set search_path to '' as $$
  select p_categorie_id is not null and exists (select 1 from public.categories c where c.id = p_categorie_id and c.mode = 'commun') and public.categories_compte_educateur(p_categorie_id, auth.uid()) $$;
create function public.secu_educateur_a_le_joueur(p_club_id uuid, p_equipe_joueur_id uuid, p_joueur_id uuid) returns boolean language sql stable security definer set search_path to '' as $$
  select auth.uid() is not null and p_club_id is not null and public.secu_educateur_accepte_club(p_club_id)
    and exists (select 1 from public.equipe_joueurs ej left join public.categories c on c.id = ej.categorie_id left join public.club_categories cc on cc.id = ej.club_categorie_id
       where (ej.id = p_equipe_joueur_id or (p_joueur_id is not null and exists (select 1 from public.affiliations a where a.equipe_joueur_id = ej.id and a.joueur_id = p_joueur_id and a.statut = 'accepte')))
         and (cc.educateur_id = auth.uid() or public.categories_commun_educateur(ej.categorie_id)
              or (ej.educateur_id = auth.uid() and (coalesce(c.club_id, cc.club_id) is null or coalesce(c.club_id, cc.club_id) = p_club_id)))
         and coalesce(c.club_id, cc.club_id, p_club_id) = p_club_id) $$;
create function public.secu_est_le_joueur(p_equipe_joueur_id uuid, p_joueur_id uuid) returns boolean language sql stable security definer set search_path to '' as $$
  select auth.uid() is not null and ((p_joueur_id is not null and p_joueur_id = auth.uid())
    or (p_equipe_joueur_id is not null and exists (select 1 from public.affiliations a where a.equipe_joueur_id = p_equipe_joueur_id and a.joueur_id = auth.uid() and a.statut in ('accepte', 'archive')))) $$;
create function public.secu_est_parent_du_joueur(p_equipe_joueur_id uuid, p_joueur_id uuid) returns boolean language sql stable security definer set search_path to '' as $$
  select auth.uid() is not null and ((p_joueur_id is not null and public.est_parent_accepte_de(p_joueur_id))
    or (p_equipe_joueur_id is not null and exists (select 1 from public.affiliations a where a.equipe_joueur_id = p_equipe_joueur_id and a.joueur_id is not null and a.statut in ('accepte', 'archive') and public.est_parent_accepte_de(a.joueur_id)))) $$;
create function public.secu_staff_couvre_categorie(p_club_id uuid, p_role text, p_categorie_cle text) returns boolean language sql stable security definer set search_path to '' as $$
  select case when p_role = 'president' then true
    when exists (select 1 from public.role_categories_access r where r.club_id = p_club_id and r.role = p_role) then
      exists (select 1 from public.role_categories_access r where r.club_id = p_club_id and r.role = p_role and (r.acces_complet is true
        or (p_categorie_cle is not null and exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(r.categories) = 'array' then r.categories else '[]'::jsonb end) x(nom) where upper(regexp_replace(x.nom, '\s+', '', 'g')) = p_categorie_cle))))
    else p_role in ('directeur_sportif', 'preparateur_physique')
      or (p_role = 'responsable_formation' and p_categorie_cle in ('U15','U16','U17','U18','U19','U20','SENIORS'))
      or (p_role = 'responsable_ecole_foot' and p_categorie_cle in ('U7','U8','U9','U10'))
      or (p_role = 'responsable_preformation' and p_categorie_cle in ('U11','U12','U13','U14')) end $$;
create function public.evaluation_contexte_joueur(p_equipe_joueur_id uuid, OUT club_id uuid, OUT educateur_effectif uuid, OUT educateur_equipe uuid, OUT joueur_id uuid, OUT joueur_nom text, OUT categorie_cle text, OUT club_categorie_id uuid, OUT categorie_id uuid, OUT poste text)
 returns record language sql stable security definer set search_path to '' as $$
  select coalesce(c.club_id, cc.club_id), ej.educateur_id, cc.educateur_id,
         (select a.joueur_id from public.affiliations a where a.equipe_joueur_id = ej.id and a.statut = 'accepte' and a.joueur_id is not null order by a.created_at desc nulls last limit 1),
         left(btrim(coalesce(ej.prenom, '') || ' ' || coalesce(ej.nom, '')), 120), coalesce(c.nom_cle, public.evaluation_cle_categorie(ej.categorie)),
         ej.club_categorie_id, ej.categorie_id, public.evaluation_famille_poste(ej.poste)
    from public.equipe_joueurs ej left join public.categories c on c.id = ej.categorie_id left join public.club_categories cc on cc.id = ej.club_categorie_id
   where ej.id = p_equipe_joueur_id $$;

-- Comme en prod : les tables existantes sont lisibles par l'API (leurs propres règles s'appliquent)
grant select, insert, update, delete on all tables in schema public to authenticated;
