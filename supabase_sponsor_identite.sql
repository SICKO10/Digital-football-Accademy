-- ============================================================================
-- Espace sponsor, design, BLOC 1 (PLAN-sponsor-design.md) : 2026-12-17
-- Logo et couleur de marque du sponsor.
-- ----------------------------------------------------------------------------
-- A. Deux colonnes sur comptes_sponsors : logo_url et couleur_marque.
--    - logo_url : doit pointer vers le dossier du compte dans le stockage
--      « logos-sponsors » (aucune adresse extérieure acceptée).
--    - couleur_marque : format #RRGGBB.
--    La table reste fermée au navigateur (aucun droit direct, comme avant) :
--    tout passe par les deux fonctions ci-dessous.
-- B. mon_identite_sponsor() : raison sociale, logo, couleur et rôle. Lisible par
--    le gérant ET par ses vendeurs. mon_compte_sponsor() n'est pas touchée.
-- C. modifier_identite_sponsor(p_logo_url, p_couleur) : réservée au gérant d'un
--    compte actif. Les deux valeurs sont remplacées (null = retirer).
-- D. Stockage dédié « logos-sponsors » : lecture publique par adresse, écriture
--    réservée au gérant, uniquement dans le dossier de son compte. PNG, JPEG ou
--    WebP, 2 Mo au plus (pas de SVG). Règles écrites pour ce stockage seul : aucune
--    règle d'un autre stockage n'est modifiée ou réutilisée.
--
-- Fichier relançable sans risque. Une seule transaction : en cas d'erreur, rien
-- n'est appliqué.
-- Avant d'exécuter : sauvegarde ~/Sauvegardes-DigitalFootball/sauvegarder.sh.
-- ============================================================================

begin;

-- Garde-fous
do $$
begin
  if to_regclass('public.comptes_sponsors') is null
     or to_regclass('public.sponsor_membres_compte') is null
     or to_regprocedure('public.sponsor_compte_gerant_id()') is null then
    raise exception 'ARRÊT : table ou fonction de l''espace sponsor absente. Rien n''a été modifié. Envoie ce message à Claude.';
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- A. Colonnes
-- ----------------------------------------------------------------------------
alter table public.comptes_sponsors add column if not exists logo_url text;
alter table public.comptes_sponsors add column if not exists couleur_marque text;

alter table public.comptes_sponsors drop constraint if exists comptes_sponsors_logo_url_check;
alter table public.comptes_sponsors add constraint comptes_sponsors_logo_url_check
  check (logo_url is null
         or (char_length(logo_url) <= 1000
             and logo_url like 'https://%.supabase.co/storage/v1/object/public/logos-sponsors/' || id::text || '/%'));

alter table public.comptes_sponsors drop constraint if exists comptes_sponsors_couleur_marque_check;
alter table public.comptes_sponsors add constraint comptes_sponsors_couleur_marque_check
  check (couleur_marque is null or couleur_marque ~ '^#[0-9A-Fa-f]{6}$');

-- Rien n'est ouvert au navigateur : la table reste fermée (revoke déjà en place).
revoke all on table public.comptes_sponsors from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- B. Lire l'identité (gérant et vendeurs)
-- ----------------------------------------------------------------------------
create or replace function public.mon_identite_sponsor()
returns table(raison_sociale text, logo_url text, couleur_marque text, role text)
language sql
stable
security definer
set search_path = ''
as $$
  select c.raison_sociale, c.logo_url, c.couleur_marque, m.role
  from public.sponsor_membres_compte m
  join public.comptes_sponsors c on c.id = m.compte_id
  where auth.uid() is not null
    and m.user_id = auth.uid()
$$;

-- ----------------------------------------------------------------------------
-- C. Modifier l'identité (gérant seul)
-- ----------------------------------------------------------------------------
create or replace function public.modifier_identite_sponsor(p_logo_url text, p_couleur text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_compte uuid;
begin
  v_compte := public.sponsor_compte_gerant_id();
  if v_compte is null then
    raise exception using message = 'RESERVE_GERANT',
      detail = 'Seul le gérant d''un compte actif peut modifier le logo et la couleur.';
  end if;

  p_logo_url := nullif(btrim(p_logo_url), '');
  p_couleur  := nullif(btrim(p_couleur), '');

  if p_couleur is not null and p_couleur !~ '^#[0-9A-Fa-f]{6}$' then
    raise exception using message = 'COULEUR_INVALIDE',
      detail = 'La couleur doit avoir la forme #RRGGBB.';
  end if;
  if p_logo_url is not null
     and (char_length(p_logo_url) > 1000
          or p_logo_url not like 'https://%.supabase.co/storage/v1/object/public/logos-sponsors/' || v_compte::text || '/%') then
    raise exception using message = 'LOGO_INVALIDE',
      detail = 'Le logo doit être un fichier envoyé dans le dossier de votre compte.';
  end if;

  update public.comptes_sponsors
     set logo_url = p_logo_url,
         couleur_marque = upper(p_couleur)
   where id = v_compte;
end;
$$;

-- ----------------------------------------------------------------------------
-- D. Stockage
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos-sponsors', 'logos-sponsors', true, 2097152,
        array['image/png','image/jpeg','image/webp'])
on conflict (id) do update
  set public = true,
      file_size_limit = 2097152,
      allowed_mime_types = array['image/png','image/jpeg','image/webp'];

-- Aide aux règles : « le dossier est celui du compte dont je suis le gérant ».
-- (sponsor_compte_gerant_id() est fermée au navigateur : on passe par cette aide.)
create or replace function public.sponsor_dossier_logo_autorise(p_dossier text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_dossier is not null
     and p_dossier = (public.sponsor_compte_gerant_id())::text
$$;

drop policy if exists "logos_sponsors_select_gerant" on storage.objects;
create policy "logos_sponsors_select_gerant"
  on storage.objects for select to authenticated
  using (bucket_id = 'logos-sponsors'
         and public.sponsor_dossier_logo_autorise((storage.foldername(name))[1]));

drop policy if exists "logos_sponsors_insert_gerant" on storage.objects;
create policy "logos_sponsors_insert_gerant"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'logos-sponsors'
              and public.sponsor_dossier_logo_autorise((storage.foldername(name))[1]));

drop policy if exists "logos_sponsors_update_gerant" on storage.objects;
create policy "logos_sponsors_update_gerant"
  on storage.objects for update to authenticated
  using (bucket_id = 'logos-sponsors'
         and public.sponsor_dossier_logo_autorise((storage.foldername(name))[1]))
  with check (bucket_id = 'logos-sponsors'
              and public.sponsor_dossier_logo_autorise((storage.foldername(name))[1]));

drop policy if exists "logos_sponsors_delete_gerant" on storage.objects;
create policy "logos_sponsors_delete_gerant"
  on storage.objects for delete to authenticated
  using (bucket_id = 'logos-sponsors'
         and public.sponsor_dossier_logo_autorise((storage.foldername(name))[1]));

-- ----------------------------------------------------------------------------
-- E. Droits des fonctions
-- ----------------------------------------------------------------------------
revoke all on function public.mon_identite_sponsor()                     from public, anon;
revoke all on function public.modifier_identite_sponsor(text, text)      from public, anon;
revoke all on function public.sponsor_dossier_logo_autorise(text)        from public, anon;
grant execute on function public.mon_identite_sponsor()                  to authenticated;
grant execute on function public.modifier_identite_sponsor(text, text)   to authenticated;
grant execute on function public.sponsor_dossier_logo_autorise(text)     to authenticated;

comment on function public.mon_identite_sponsor()                   is 'digital-football:sponsor-design';
comment on function public.modifier_identite_sponsor(text, text)    is 'digital-football:sponsor-design';
comment on function public.sponsor_dossier_logo_autorise(text)      is 'digital-football:sponsor-design (aide aux règles de stockage)';

commit;
