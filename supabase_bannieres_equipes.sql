-- ============================================================================
-- Bannières photo des équipes, bloc 1 (PLAN-bannieres.md) : 2026-12-27
-- ----------------------------------------------------------------------------
-- Une photo de bannière par équipe, affichée en haut de « Mon équipe ».
--
-- Rangement : stockage PRIVÉ « bannieres-equipes » (2 Mo maximum, images
-- jpeg, png ou webp). Une seule photo par dossier, toujours nommée
-- banniere.webp (remplacée à la place) :
--   - Équipe d'un club  : equipe/<identifiant de l'équipe>/banniere.webp
--   - Éducateur sans club : educateur/<identifiant de l'éducateur>/banniere.webp
-- Le fichier lui-même fait foi : s'il existe, la photo est affichée, sinon
-- c'est la photo générique. Aucune table n'est créée ni modifiée.
--
-- Qui peut envoyer, remplacer ou retirer la photo :
--   - équipe d'un club : l'éducateur de l'équipe, le compte club, le président ;
--   - éducateur sans club : l'éducateur lui-même.
-- Qui peut la voir : les mêmes, plus les dirigeants délégués acceptés par
-- l'éducateur. Personne d'autre, et jamais un visiteur non connecté
-- (stockage privé : l'adresse est signée et expire, elle ne se devine pas).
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
  if to_regprocedure('public.secu_club_ou_president(uuid)') is null
     or to_regprocedure('public.est_dirigeant_accepte_de(uuid)') is null
     or to_regprocedure('storage.foldername(text)') is null
     or to_regprocedure('storage.filename(text)') is null
     or to_regclass('public.club_categories') is null then
    raise exception 'Fonction ou table attendue absente : rien n''a été changé. Envoie ce message à Claude.';
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 1. Le stockage (privé)
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bannieres-equipes', 'bannieres-equipes', false, 2097152,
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
create or replace function public.secu_banniere_equipe(p_name text, p_ecriture boolean)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select coalesce((
    select auth.uid() is not null
       and coalesce(array_length(d.f, 1), 0) = 2
       and d.fn = 'banniere.webp'
       and d.f[2] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       and case d.f[1]
         when 'equipe' then exists (
           select 1 from public.club_categories cc
            where cc.id = d.f[2]::uuid
              and (cc.educateur_id = auth.uid()
                   or public.secu_club_ou_president(cc.club_id)
                   or (not p_ecriture
                       and cc.educateur_id is not null
                       and public.est_dirigeant_accepte_de(cc.educateur_id))))
         when 'educateur' then
           (d.f[2]::uuid = auth.uid()
            and exists (select 1 from public.profiles pr
                         where pr.id = auth.uid() and pr.plan like 'educateur%'))
           or (not p_ecriture and public.est_dirigeant_accepte_de(d.f[2]::uuid))
         else false
       end
    from (select storage.foldername(p_name) as f, storage.filename(p_name) as fn) d
  ), false)
$$;

comment on function public.secu_banniere_equipe(text, boolean) is
  'Bannières photo : droit de voir (false) ou de modifier (true) un fichier du stockage bannieres-equipes.';

-- Exécution : connectés et visiteurs (la fonction répond toujours « non » à un
-- visiteur non connecté ; elle doit pouvoir être appelée par les règles
-- restrictives ci-dessous, qui s'appliquent à tout le monde).
revoke all on function public.secu_banniere_equipe(text, boolean) from public;
grant execute on function public.secu_banniere_equipe(text, boolean) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. Règles d'accès du stockage bannieres-equipes
-- ----------------------------------------------------------------------------
drop policy if exists bannieres_equipes_lecture      on storage.objects;
drop policy if exists bannieres_equipes_ajout        on storage.objects;
drop policy if exists bannieres_equipes_modif        on storage.objects;
drop policy if exists bannieres_equipes_suppression  on storage.objects;
drop policy if exists bannieres_equipes_garde_lecture     on storage.objects;
drop policy if exists bannieres_equipes_garde_ajout       on storage.objects;
drop policy if exists bannieres_equipes_garde_modif       on storage.objects;
drop policy if exists bannieres_equipes_garde_suppression on storage.objects;

-- 3a. Ce qui est permis (comptes connectés seulement).
create policy bannieres_equipes_lecture on storage.objects
  for select to authenticated
  using (bucket_id = 'bannieres-equipes'
         and public.secu_banniere_equipe(name, false));

create policy bannieres_equipes_ajout on storage.objects
  for insert to authenticated
  with check (bucket_id = 'bannieres-equipes'
              and public.secu_banniere_equipe(name, true));

create policy bannieres_equipes_modif on storage.objects
  for update to authenticated
  using (bucket_id = 'bannieres-equipes'
         and public.secu_banniere_equipe(name, true))
  with check (bucket_id = 'bannieres-equipes'
              and public.secu_banniere_equipe(name, true));

create policy bannieres_equipes_suppression on storage.objects
  for delete to authenticated
  using (bucket_id = 'bannieres-equipes'
         and public.secu_banniere_equipe(name, true));

-- 3b. Garde-fou restrictif : dans ce stockage, rien d'autre n'est permis,
-- quelles que soient les autres règles. Hors de ce stockage : sans effet.
create policy bannieres_equipes_garde_lecture on storage.objects
  as restrictive for select to public
  using (bucket_id <> 'bannieres-equipes'
         or public.secu_banniere_equipe(name, false));

create policy bannieres_equipes_garde_ajout on storage.objects
  as restrictive for insert to public
  with check (bucket_id <> 'bannieres-equipes'
              or public.secu_banniere_equipe(name, true));

create policy bannieres_equipes_garde_modif on storage.objects
  as restrictive for update to public
  using (bucket_id <> 'bannieres-equipes'
         or public.secu_banniere_equipe(name, true))
  with check (bucket_id <> 'bannieres-equipes'
              or public.secu_banniere_equipe(name, true));

create policy bannieres_equipes_garde_suppression on storage.objects
  as restrictive for delete to public
  using (bucket_id <> 'bannieres-equipes'
         or public.secu_banniere_equipe(name, true));

commit;
