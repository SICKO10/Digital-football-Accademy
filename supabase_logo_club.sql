-- ============================================================================
-- Logo du club posé par Digital Football depuis /coach
-- Bloc 7 de PLAN-bannieres-club.md, 2026-12-29
-- ----------------------------------------------------------------------------
-- Depuis l'onglet admin « Bannières clubs », Kevin pourra poser ou remplacer
-- le logo (écusson) d'un club payant.
--
-- Fonction admin_logo_club(club, adresse)
--   Réservée aux comptes admin Digital Football (est_admin_coach), seulement
--   pour un vrai compte club (plan = 'club').
--   L'adresse doit être une image envoyée par le site dans le dossier logo de
--   CE club chez Cloudinary :
--     https://res.cloudinary.com/dkz9ozvgc/image/upload/v<numéro>/
--       digital-football/<id du club>/avatar_club/avatar_club_<horodatage>_<aléatoire>.<png|jpg|jpeg|webp>
--   Toute autre adresse (autre club, autre dossier, autre site, http, avec
--   ? ou #, vide) est refusée.
--   Elle ne modifie QUE avatar_url : la table profiles n'est pas ouverte
--   davantage. Pas de retrait : un logo en remplace un autre. Le club garde
--   son crayon sur l'écusson et peut toujours changer son logo lui-même.
--
-- Aucune table, règle ou fonction existante n'est modifiée.
-- Le fichier peut être relancé sans risque.
--
-- Avant d'exécuter : sauvegarde ~/Sauvegardes-DigitalFootball/sauvegarder.sh.
-- Tout est dans une seule transaction : en cas d'erreur, rien n'est appliqué.
-- ============================================================================

begin;

-- Garde-fou : ce dont ce fichier a besoin doit exister.
do $$
begin
  if to_regprocedure('public.est_admin_coach()') is null
     or to_regclass('public.profiles') is null
     or not exists (select 1 from information_schema.columns
                     where table_schema = 'public' and table_name = 'profiles'
                       and column_name = 'avatar_url') then
    raise exception 'Fonction, table ou colonne attendue absente : rien n''a été changé. Envoie ce message à Claude.';
  end if;
end $$;

create or replace function public.admin_logo_club(
  p_club_id uuid,
  p_url text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text := trim(coalesce(p_url, ''));
begin
  if not public.est_admin_coach() then
    raise exception 'Réservé à Digital Football.' using errcode = '42501';
  end if;
  if p_club_id is null then
    raise exception 'Club manquant.' using errcode = '22023';
  end if;
  -- p_club_id::text ne contient que des chiffres, a à f et tirets : sûr dans le motif.
  if v_url !~ ('^https://res\.cloudinary\.com/dkz9ozvgc/image/upload/(v[0-9]+/)?digital-football/'
               || p_club_id::text
               || '/avatar_club/avatar_club_[0-9]+_[a-z0-9]+\.(png|jpg|jpeg|webp)$') then
    raise exception 'Adresse du logo refusée : image envoyée par le site pour ce club attendue.' using errcode = '22023';
  end if;

  update public.profiles
     set avatar_url = v_url
   where id = p_club_id
     and plan = 'club';

  if not found then
    raise exception 'Ce compte n''est pas un club.' using errcode = '22023';
  end if;

  return jsonb_build_object('avatar_url', v_url);
end;
$$;

revoke all on function public.admin_logo_club(uuid, text) from public, anon;
grant execute on function public.admin_logo_club(uuid, text) to authenticated;

comment on function public.admin_logo_club(uuid, text) is
  'Bannières clubs (/coach) : logo d''un club posé par un admin Digital Football. Adresse Cloudinary du dossier avatar_club du club seulement. Ne touche que avatar_url.';

commit;
