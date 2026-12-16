-- Dashboards et avantages — BLOC 9 : vérification de mes_economies().
-- Lecture seule. Lancée par Claude (supabase db query --linked) après
-- l'exécution de supabase_dashboards_avantages_bloc9_economies.sql.
-- Aucune table n'est modifiée : la partie 2 se termine par ROLLBACK.

-- ─────────────────────────────────────────────────────────────────────────
-- Partie 1 : structure et droits. Tout doit valoir true.
-- ─────────────────────────────────────────────────────────────────────────
select
  to_regprocedure('public.mes_economies()') is not null                                         as fonction_presente,
  has_function_privilege('authenticated', 'public.mes_economies()', 'EXECUTE')                  as authenticated_peut,
  not has_function_privilege('anon', 'public.mes_economies()', 'EXECUTE')                       as anon_refuse,
  not exists (select 1 from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
              where p.oid = 'public.mes_economies()'::regprocedure
                and a.grantee = 0 and a.privilege_type = 'EXECUTE')                             as public_refuse,
  (select prosecdef from pg_proc where oid = 'public.mes_economies()'::regprocedure)            as security_definer,
  (select proconfig @> array['search_path=""'] from pg_proc
    where oid = 'public.mes_economies()'::regprocedure)                                         as search_path_vide,
  coalesce(obj_description('public.mes_economies()'::regprocedure, 'pg_proc'), '')
    like 'digital-football:espace-sponsor-etape2%'                                              as marqueur,
  pg_get_function_result('public.mes_economies()'::regprocedure)
    = 'TABLE(club_nom text, club_avatar_url text, total_remises numeric, total_achats numeric, nb_achats integer, depuis date)'
                                                                                                as colonnes_attendues,
  not exists (select 1 from public.mes_economies())                                             as rien_sans_connexion;

-- ─────────────────────────────────────────────────────────────────────────
-- Partie 2 : un joueur ne voit que ses achats.
-- Pour chaque adhérent ayant des achats (et pour un identifiant inventé),
-- on compare ce que renvoie mes_economies() en se faisant passer pour lui
-- avec le calcul direct sur la table. Une ligne par joueur, sans nom.
-- attendu_* = calcul direct ; vu_* = ce que la fonction lui renvoie.
-- Si la fonction est fermée pour ce joueur (pas testeur), vu_* = 0 est normal :
-- la colonne « ouverte » le dit.
-- ─────────────────────────────────────────────────────────────────────────
begin;

create temporary table t_bloc9 on commit drop as
with debut as (
  select make_date(extract(year from public.avantages_aujourdhui())::int
                   - (extract(month from public.avantages_aujourdhui()) < 7)::int, 7, 1) as d
)
select x.uid,
       public.avantages_ouverts_pour(x.uid)
         and public.avantages_tranche_age(x.uid) not in ('inconnu','moins_15')         as ouverte,
       coalesce((select sum(sp.remise_appliquee) from public.sponsor_passages sp, debut
                 where sp.adherent_id = x.uid and sp.annule_le is null
                   and sp.cree_le >= (debut.d::timestamp at time zone 'Europe/Paris')), 0) as attendu_remises,
       coalesce((select count(*) from public.sponsor_passages sp, debut
                 where sp.adherent_id = x.uid and sp.annule_le is null
                   and sp.cree_le >= (debut.d::timestamp at time zone 'Europe/Paris')), 0) as attendu_achats,
       null::numeric as vu_remises,
       null::bigint  as vu_achats
from (select distinct adherent_id as uid from public.sponsor_passages where adherent_id is not null
      union all select gen_random_uuid()) x;

do $$
declare
  r record;
begin
  for r in select uid from t_bloc9 loop
    -- auth.uid() lit l'identité dans request.jwt.claims : on se fait passer pour ce joueur.
    perform set_config('request.jwt.claims', json_build_object('sub', r.uid, 'role', 'authenticated')::text, true);
    update t_bloc9 t
       set vu_remises = coalesce((select sum(e.total_remises) from public.mes_economies() e), 0),
           vu_achats  = coalesce((select sum(e.nb_achats)     from public.mes_economies() e), 0)
     where t.uid = r.uid;
  end loop;
  perform set_config('request.jwt.claims', '', true);
end $$;

select row_number() over (order by attendu_achats desc) as joueur,
       ouverte, attendu_remises, vu_remises, attendu_achats, vu_achats,
       case when ouverte then vu_remises = attendu_remises and vu_achats = attendu_achats
            else vu_remises = 0 and vu_achats = 0 end                                    as conforme
from t_bloc9;

rollback;
