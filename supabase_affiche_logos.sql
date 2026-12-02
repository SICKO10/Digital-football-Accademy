-- ============================================================================
-- Affiche de composition, bloc 4 (PLAN-affiche-compo.md) : 2026-12-02
-- ----------------------------------------------------------------------------
-- Logos de compétition de l'affiche : un logo « championnat » et un logo
-- « coupe » (facultatif), envoyés une fois.
--
-- Rangement : une petite table dédiée, logos_competition.
--   - Équipe d'un club : une ligne par équipe (club_categorie_id). Le logo
--     reste à l'équipe si elle change d'éducateur ou de saison.
--   - Éducateur sans club (pas d'équipe) : une ligne à son nom (educateur_id).
--   Une ligne a toujours l'un OU l'autre, jamais les deux.
--
-- Pourquoi pas des colonnes sur club_categories : l'éducateur n'a pas le droit
-- de modifier cette table (seul le club le peut), et l'ouvrir lui aurait permis
-- de changer aussi le nom ou le club de l'équipe.
--
-- Qui lit et écrit : l'éducateur de l'équipe, le compte club et le président
-- (pour une équipe de club) ; l'éducateur lui-même (sans club). Personne d'autre.
-- Les adresses d'image doivent pointer vers le stockage du site, dossier
-- documents/logos-competition/ (aucune adresse extérieure acceptée).
--
-- Fichiers image : stockage « documents » (public), dossier
-- logos-competition/<identifiant>/. Les règles de stockage existantes
-- permettent déjà l'envoi : aucune règle de stockage n'est modifiée.
--
-- Aucune table, règle ou fonction existante n'est modifiée.
-- Le fichier peut être relancé sans risque (rien n'est créé deux fois).
--
-- Avant d'exécuter : sauvegarde ~/Sauvegardes-DigitalFootball/sauvegarder.sh.
-- Tout est dans une seule transaction : en cas d'erreur, rien n'est appliqué.
-- ============================================================================

begin;

-- Garde-fou : la fonction de droits du club doit exister.
do $$
begin
  if to_regprocedure('public.secu_club_ou_president(uuid)') is null
     or to_regclass('public.club_categories') is null then
    raise exception 'Fonction secu_club_ou_president ou table club_categories absente : rien n''a été changé. Envoie ce message à Claude.';
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 1. La table
-- ----------------------------------------------------------------------------
create table if not exists public.logos_competition (
  id                    uuid primary key default gen_random_uuid(),
  club_categorie_id     uuid unique references public.club_categories(id) on delete cascade,
  educateur_id          uuid unique references public.profiles(id) on delete cascade,
  logo_championnat_url  text,
  logo_coupe_url        text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  constraint logos_competition_une_cle
    check (num_nonnulls(club_categorie_id, educateur_id) = 1),
  constraint logos_competition_championnat_stockage
    check (logo_championnat_url is null
           or (length(logo_championnat_url) <= 1000
               and logo_championnat_url like 'https://%.supabase.co/storage/v1/object/public/documents/logos-competition/%')),
  constraint logos_competition_coupe_stockage
    check (logo_coupe_url is null
           or (length(logo_coupe_url) <= 1000
               and logo_coupe_url like 'https://%.supabase.co/storage/v1/object/public/documents/logos-competition/%'))
);

comment on table public.logos_competition is
  'Affiche de composition : logos championnat et coupe, par équipe (club_categorie_id) ou par éducateur sans club (educateur_id).';

-- ----------------------------------------------------------------------------
-- 2. Fonction de droits
-- ----------------------------------------------------------------------------
-- Équipe de club : l'éducateur de l'équipe, le compte club, le président.
-- Sans équipe : l'éducateur lui-même.
create or replace function public.secu_logos_competition(p_club_categorie_id uuid, p_educateur_id uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select auth.uid() is not null and (
    (p_club_categorie_id is not null and exists (
       select 1 from public.club_categories cc
        where cc.id = p_club_categorie_id
          and (cc.educateur_id = auth.uid()
               or public.secu_club_ou_president(cc.club_id))))
    or (p_club_categorie_id is null
        and p_educateur_id is not null
        and p_educateur_id = auth.uid())
  )
$$;

-- ----------------------------------------------------------------------------
-- 3. Avant modification : date mise à jour, et la ligne ne change jamais
--    d'équipe ni d'éducateur (un « enregistrer » ne déplace rien).
-- ----------------------------------------------------------------------------
create or replace function public.logos_competition_avant_modif()
returns trigger
language plpgsql
set search_path to ''
as $$
begin
  new.club_categorie_id := old.club_categorie_id;
  new.educateur_id      := old.educateur_id;
  new.created_at        := old.created_at;
  new.updated_at        := now();
  return new;
end
$$;

drop trigger if exists logos_competition_avant_modif on public.logos_competition;
create trigger logos_competition_avant_modif
  before update on public.logos_competition
  for each row execute function public.logos_competition_avant_modif();

-- ----------------------------------------------------------------------------
-- 4. Droits d'exécution des fonctions
-- ----------------------------------------------------------------------------
revoke all on function public.secu_logos_competition(uuid, uuid) from public, anon;
revoke all on function public.logos_competition_avant_modif() from public, anon, authenticated;
grant execute on function public.secu_logos_competition(uuid, uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 5. Règles (RLS) et droits de table
-- ----------------------------------------------------------------------------
alter table public.logos_competition enable row level security;

drop policy if exists lc_lecture on public.logos_competition;
drop policy if exists lc_ajout on public.logos_competition;
drop policy if exists lc_modif on public.logos_competition;
drop policy if exists lc_suppression on public.logos_competition;

create policy lc_lecture on public.logos_competition
  for select to authenticated
  using (public.secu_logos_competition(club_categorie_id, educateur_id));

create policy lc_ajout on public.logos_competition
  for insert to authenticated
  with check (public.secu_logos_competition(club_categorie_id, educateur_id));

create policy lc_modif on public.logos_competition
  for update to authenticated
  using (public.secu_logos_competition(club_categorie_id, educateur_id))
  with check (public.secu_logos_competition(club_categorie_id, educateur_id));

create policy lc_suppression on public.logos_competition
  for delete to authenticated
  using (public.secu_logos_competition(club_categorie_id, educateur_id));

-- Visiteurs non connectés : aucun accès. Connectés : seulement les colonnes
-- utiles. Les colonnes clés sont incluses en modification pour que
-- « enregistrer » (insertion ou mise à jour en une fois) fonctionne ; le
-- déclencheur ci-dessus les empêche de changer réellement.
revoke all on table public.logos_competition from public, anon, authenticated;

grant select, delete on table public.logos_competition to authenticated;
grant insert (club_categorie_id, educateur_id, logo_championnat_url, logo_coupe_url)
  on table public.logos_competition to authenticated;
grant update (club_categorie_id, educateur_id, logo_championnat_url, logo_coupe_url)
  on table public.logos_competition to authenticated;

grant all on table public.logos_competition to service_role;

commit;
