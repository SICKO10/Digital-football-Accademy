-- Coupe et tour sur les matchs (PLAN-competition.md, bloc 13).
-- Ajoute 3 colonnes vides à matchs_equipe : coupe, coupe_tour, coupe_nom_libre.
-- Aucune ligne existante n'est modifiée : les 124 matchs gardent toutes leurs valeurs,
-- les nouvelles colonnes valent NULL pour eux.
-- Droits : matchs_equipe a ses droits posés au niveau de la table (pas colonne par
-- colonne), donc aucun GRANT à ajouter. La sécurité (RLS) filtre par ligne : les
-- nouvelles colonnes sont protégées exactement comme les autres.

begin;

alter table public.matchs_equipe
  add column if not exists coupe text,
  add column if not exists coupe_tour text,
  add column if not exists coupe_nom_libre text;

-- coupe : une des 5 valeurs prévues, ou vide.
alter table public.matchs_equipe drop constraint if exists matchs_equipe_coupe_check;
alter table public.matchs_equipe
  add constraint matchs_equipe_coupe_check
  check (coupe is null or coupe in ('france', 'gambardella', 'regionale', 'district', 'autre'));

-- Longueurs raisonnables pour les textes libres (évite les saisies géantes).
alter table public.matchs_equipe drop constraint if exists matchs_equipe_coupe_textes_check;
alter table public.matchs_equipe
  add constraint matchs_equipe_coupe_textes_check
  check (
    (coupe_tour is null or char_length(coupe_tour) <= 60)
    and (coupe_nom_libre is null or char_length(coupe_nom_libre) <= 80)
  );

comment on column public.matchs_equipe.coupe is
  'Coupe du match : france, gambardella, regionale, district, autre. NULL si pas une coupe ou non précisée.';
comment on column public.matchs_equipe.coupe_tour is
  'Tour de coupe (liste définie dans src/lib/coupes.js). NULL si non précisé.';
comment on column public.matchs_equipe.coupe_nom_libre is
  'Nom de la coupe quand coupe = autre.';

commit;
