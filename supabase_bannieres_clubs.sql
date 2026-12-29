-- ============================================================================
-- Bannières personnalisées du dashboard club, bloc 0 (PLAN-bannieres-club.md)
-- 2026-12-29
-- ----------------------------------------------------------------------------
-- Service Digital Football : Kevin dépose, club par club, des photos aux
-- couleurs du club pour les rubriques du dashboard club. Le club n'a aucun
-- bouton : il voit seulement ses photos.
--
-- Rangement : stockage PRIVÉ « bannieres-clubs » (2 Mo maximum, images jpeg,
-- png ou webp). Une photo par rubrique et par club, remplacée à la place :
--   club/<identifiant du compte club>/<rubrique>.webp
-- La rubrique est l'un des 15 noms des photos actuelles du dashboard club
-- (public/images/bannieres-club) ; tout autre nom est refusé. « finance » sert
-- à la fois à Budget et à Sponsors, comme aujourd'hui.
-- Le fichier lui-même fait foi : s'il existe, la photo du club est affichée,
-- sinon c'est la photo Digital Football. Aucune table n'est créée ni modifiée.
--
-- Qui peut envoyer, remplacer ou retirer une photo : les comptes admin
-- Digital Football seulement (est_admin_coach), et seulement dans le dossier
-- d'un vrai compte club.
-- Qui peut la voir : les admins, et pour son propre dossier le compte club,
-- son président et son staff (secu_club_ou_staff). Personne d'autre, et
-- jamais un visiteur non connecté (stockage privé : l'adresse est signée et
-- expire, elle ne se devine pas).
--
-- Garde-fou : quatre règles « restrictives » ferment ce stockage à tout ce
-- qui n'est pas listé ci-dessus, même si une autre règle de stockage, ancienne
-- ou future, était trop large. Elles ne concernent QUE ce stockage : les
-- autres stockages ne changent pas.
--
-- Aucune table, règle ou fonction existante n'est modifiée.
-- Le fichier peut être relancé sans risque (rien n'est créé deux fois).
--
-- Avant d'exécuter : sauvegarde ~/Sauvegardes-DigitalFootball/sauvegarder.sh.
-- Tout est dans une seule transaction : en cas d'erreur, rien n'est appliqué.
-- ============================================================================

begin;

-- Garde-fou : ce dont les règles ont besoin doit exister.
do $$
begin
  if to_regprocedure('public.est_admin_coach()') is null
     or to_regprocedure('public.secu_club_ou_staff(uuid)') is null
     or to_regprocedure('storage.foldername(text)') is null
     or to_regprocedure('storage.filename(text)') is null
     or to_regclass('public.profiles') is null then
    raise exception 'Fonction ou table attendue absente : rien n''a été changé. Envoie ce message à Claude.';
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 1. Le stockage (privé)
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bannieres-clubs', 'bannieres-clubs', false, 2097152,
        array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = 2097152,
      allowed_mime_types = array['image/jpeg','image/png','image/webp'];

-- ----------------------------------------------------------------------------
-- 2. Fonction de droits
-- ----------------------------------------------------------------------------
-- p_name     : chemin du fichier dans le stockage
-- p_ecriture : true pour envoyer, remplacer ou retirer ; false pour voir
-- Tout chemin qui n'a pas exactement la forme prévue est refusé.
create or replace function public.secu_banniere_club(p_name text, p_ecriture boolean)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select coalesce((
    select auth.uid() is not null
       and coalesce(array_length(d.f, 1), 0) = 2
       and d.f[1] = 'club'
       and d.f[2] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       and d.fn = any (array[
             'bibliotheque.webp', 'categories.webp', 'configuration.webp',
             'deplacements.webp', 'discipline.webp', 'educateurs.webp',
             'evenements.webp', 'finance.webp', 'mon-club.webp',
             'newsletter.webp', 'planning.webp', 'profil.webp',
             'projet-sportif.webp', 'stats-equipe.webp', 'taches.webp'])
       and case
         when p_ecriture then
           public.est_admin_coach()
           and exists (select 1 from public.profiles pr
                        where pr.id = d.f[2]::uuid and pr.plan = 'club')
         else
           public.est_admin_coach()
           or public.secu_club_ou_staff(d.f[2]::uuid)
       end
    from (select storage.foldername(p_name) as f, storage.filename(p_name) as fn) d
  ), false)
$$;

comment on function public.secu_banniere_club(text, boolean) is
  'Bannières personnalisées du dashboard club : droit de voir (false) ou de modifier (true) un fichier du stockage bannieres-clubs. Écriture : admins Digital Football seulement.';

-- Exécution : connectés et visiteurs (la fonction répond toujours « non » à un
-- visiteur non connecté ; elle doit pouvoir être appelée par les règles
-- restrictives ci-dessous, qui s'appliquent à tout le monde).
revoke all on function public.secu_banniere_club(text, boolean) from public;
grant execute on function public.secu_banniere_club(text, boolean) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. Règles d'accès du stockage bannieres-clubs
-- ----------------------------------------------------------------------------
drop policy if exists bannieres_clubs_lecture           on storage.objects;
drop policy if exists bannieres_clubs_ajout             on storage.objects;
drop policy if exists bannieres_clubs_modif             on storage.objects;
drop policy if exists bannieres_clubs_suppression       on storage.objects;
drop policy if exists bannieres_clubs_garde_lecture     on storage.objects;
drop policy if exists bannieres_clubs_garde_ajout       on storage.objects;
drop policy if exists bannieres_clubs_garde_modif       on storage.objects;
drop policy if exists bannieres_clubs_garde_suppression on storage.objects;

-- 3a. Ce qui est permis (comptes connectés seulement).
create policy bannieres_clubs_lecture on storage.objects
  for select to authenticated
  using (bucket_id = 'bannieres-clubs'
         and public.secu_banniere_club(name, false));

create policy bannieres_clubs_ajout on storage.objects
  for insert to authenticated
  with check (bucket_id = 'bannieres-clubs'
              and public.secu_banniere_club(name, true));

create policy bannieres_clubs_modif on storage.objects
  for update to authenticated
  using (bucket_id = 'bannieres-clubs'
         and public.secu_banniere_club(name, true))
  with check (bucket_id = 'bannieres-clubs'
              and public.secu_banniere_club(name, true));

create policy bannieres_clubs_suppression on storage.objects
  for delete to authenticated
  using (bucket_id = 'bannieres-clubs'
         and public.secu_banniere_club(name, true));

-- 3b. Garde-fou restrictif : dans ce stockage, rien d'autre n'est permis,
-- quelles que soient les autres règles. Hors de ce stockage : sans effet.
create policy bannieres_clubs_garde_lecture on storage.objects
  as restrictive for select to public
  using (bucket_id <> 'bannieres-clubs'
         or public.secu_banniere_club(name, false));

create policy bannieres_clubs_garde_ajout on storage.objects
  as restrictive for insert to public
  with check (bucket_id <> 'bannieres-clubs'
              or public.secu_banniere_club(name, true));

create policy bannieres_clubs_garde_modif on storage.objects
  as restrictive for update to public
  using (bucket_id <> 'bannieres-clubs'
         or public.secu_banniere_club(name, true))
  with check (bucket_id <> 'bannieres-clubs'
              or public.secu_banniere_club(name, true));

create policy bannieres_clubs_garde_suppression on storage.objects
  as restrictive for delete to public
  using (bucket_id <> 'bannieres-clubs'
         or public.secu_banniere_club(name, true));

commit;
