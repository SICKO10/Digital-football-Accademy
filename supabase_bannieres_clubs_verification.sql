-- ============================================================================
-- Vérification de supabase_bannieres_clubs.sql (PLAN-bannieres-club.md, bloc 0)
-- Lecture seule : ne modifie rien. Attendu : toutes les lignes avec ok = true.
-- ============================================================================

with
b as (
  select * from storage.buckets where id = 'bannieres-clubs'
),
f as (
  select p.prosecdef, p.proconfig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'secu_banniere_club'
),
r as (
  select policyname, permissive, cmd, roles
    from pg_policies
   where schemaname = 'storage' and tablename = 'objects'
     and policyname like 'bannieres_clubs_%'
)
select * from (values
  ('01 stockage bannieres-clubs créé',
     (select count(*) from b) = 1),
  ('02 stockage privé (pas d''adresse publique)',
     coalesce((select not public from b), false)),
  ('03 taille maximale 2 Mo',
     coalesce((select file_size_limit = 2097152 from b), false)),
  ('04 images seulement (jpeg, png, webp)',
     coalesce((select allowed_mime_types @> array['image/jpeg','image/png','image/webp']
                  and array_length(allowed_mime_types, 1) = 3 from b), false)),
  ('05 fonction de droits présente et protégée',
     coalesce((select prosecdef and proconfig @> array['search_path=""'] from f), false)),
  ('06 fonction : réponse « non » sans connexion',
     public.secu_banniere_club(
       'club/' || coalesce((select id::text from public.profiles where plan = 'club' limit 1),
                           '00000000-0000-0000-0000-000000000000') || '/profil.webp', false) = false),
  ('07 fonction : refuse un chemin mal formé',
     public.secu_banniere_club('club/abc/profil.webp', true) = false),
  ('08 quatre règles d''accès (comptes connectés seulement)',
     (select count(*) from r where permissive = 'PERMISSIVE' and roles = array['authenticated']::name[]) = 4),
  ('09 quatre garde-fous restrictifs',
     (select count(*) from r where permissive = 'RESTRICTIVE') = 4),
  ('10 une règle par geste (voir, envoyer, remplacer, retirer)',
     (select count(distinct cmd) from r where permissive = 'PERMISSIVE') = 4
     and (select count(distinct cmd) from r where permissive = 'RESTRICTIVE') = 4),
  ('11 visiteur non connecté : aucune règle qui lui ouvre ce stockage',
     not exists (select 1 from r where permissive = 'PERMISSIVE' and roles && array['anon','public']::name[])),
  ('12 autres règles du stockage inchangées (29)',
     (select count(*) from pg_policies
       where schemaname = 'storage' and tablename = 'objects'
         and policyname not like 'bannieres_clubs_%') = 29),
  ('13 bannières d''équipe intactes (fonction et 8 règles)',
     to_regprocedure('public.secu_banniere_equipe(text, boolean)') is not null
     and (select count(*) from pg_policies
           where schemaname = 'storage' and tablename = 'objects'
             and policyname like 'bannieres_equipes_%') = 8)
) as t(controle, ok)
union all
select '14 info : photos déjà déposées = ' || count(*), true
  from storage.objects where bucket_id = 'bannieres-clubs'
order by 1;
