-- Dashboards et avantages — BLOC 9 : « Ce que j'ai économisé » (idée 4).
--
-- PRÉREQUIS : espace sponsor étape 2 appliqué (blocs 1 à 5) et sauvegarde
-- Supabase faite juste avant (~/Sauvegardes-DigitalFootball/sauvegarder.sh).
-- Source : PLAN-dashboards-avantages.md, bloc 9.
--
-- Effet : une seule fonction de lecture pour l'appli (authenticated) :
--   mes_economies()   le joueur connecté voit le total de SES remises
--                     depuis le début de la saison (1er juillet, heure de
--                     Paris), achats annulés exclus, une ligne par club.
--
-- Colonnes renvoyées : club_nom, club_avatar_url, total_remises,
--   total_achats, nb_achats, depuis. Aucun identifiant (ni joueur, ni club,
--   ni sponsor, ni achat), aucun nom de commerçant, aucune date d'achat.
--
-- Garde (la même que mes_avantages()) : rien n'est renvoyé si la fonction
-- est fermée pour ce joueur, si sa date de naissance est inconnue ou s'il a
-- moins de 15 ans. Aucune ligne non plus sans connexion ou sans achat.
-- Seuls les achats dont adherent_id = auth.uid() sont lus : un joueur ne
-- peut pas voir les achats d'un autre (la fonction ne prend aucun paramètre).
--
-- Rien n'est modifié dans les tables. Aucune donnée nouvelle n'est collectée.
--
-- Garde-fous : une seule transaction. Si un contrôle d'entrée ou de sortie
-- échoue, rien n'est modifié (message « ARRÊT : … »).

begin;

set local check_function_bodies = on;

-- ─────────────────────────────────────────────────────────────────────────
-- 0. Contrôles d'entrée.
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_f text;
begin
  if to_regclass('public.sponsor_passages') is null
     or coalesce(obj_description('public.sponsor_passages'::regclass, 'pg_class'), '') <> 'digital-football:espace-sponsor-etape2' then
    raise exception 'ARRÊT : la table sponsor_passages (étape 2) est absente. Rien n''a été modifié.';
  end if;
  if (select count(*) from information_schema.columns
      where table_schema = 'public' and table_name = 'sponsor_passages'
        and column_name in ('club_id','remise_appliquee','montant','cree_le','annule_le','adherent_id')) <> 6 then
    raise exception 'ARRÊT : colonnes attendues absentes dans sponsor_passages. Rien n''a été modifié.';
  end if;
  if (select confrelid from pg_constraint where conname = 'sponsor_passages_club_id_fkey'
        and conrelid = 'public.sponsor_passages'::regclass) is distinct from 'public.profiles'::regclass then
    raise exception 'ARRÊT : sponsor_passages.club_id ne pointe pas vers profiles. Rien n''a été modifié.';
  end if;
  foreach v_f in array array['public.avantages_aujourdhui()',
                             'public.avantages_ouverts_pour(uuid)',
                             'public.avantages_tranche_age(uuid)'] loop
    if to_regprocedure(v_f) is null then
      raise exception 'ARRÊT : la fonction interne % est absente. Rien n''a été modifié.', v_f;
    end if;
  end loop;
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.proname = 'mes_economies') then
    raise exception 'ARRÊT : la fonction mes_economies existe déjà (script déjà lancé ?). Rien n''a été modifié.';
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────
-- A. Joueur : ses économies de la saison, par club.
-- ─────────────────────────────────────────────────────────────────────────
create function public.mes_economies()
returns table (club_nom text, club_avatar_url text, total_remises numeric,
               total_achats numeric, nb_achats integer, depuis date)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_tranche text;
  v_auj     date;
  v_debut   date;
begin
  if v_uid is null then
    return;
  end if;
  if not public.avantages_ouverts_pour(v_uid) then
    return;
  end if;
  v_tranche := public.avantages_tranche_age(v_uid);
  if v_tranche is null or v_tranche in ('inconnu', 'moins_15') then
    return;
  end if;

  v_auj := public.avantages_aujourdhui();
  v_debut := make_date(extract(year from v_auj)::int - (extract(month from v_auj) < 7)::int, 7, 1);

  return query
  select p.club::text,
         p.avatar_url::text,
         sum(sp.remise_appliquee)::numeric,
         sum(sp.montant)::numeric,
         count(*)::integer,
         v_debut
  from public.sponsor_passages sp
  left join public.profiles p on p.id = sp.club_id
  where sp.adherent_id = v_uid
    and sp.annule_le is null
    and sp.cree_le >= (v_debut::timestamp at time zone 'Europe/Paris')
  group by sp.club_id, p.club, p.avatar_url
  order by lower(coalesce(p.club::text, '')), sp.club_id;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- B. Droits et marqueur.
-- ─────────────────────────────────────────────────────────────────────────
revoke all on function public.mes_economies() from public, anon;
grant execute on function public.mes_economies() to authenticated;
comment on function public.mes_economies() is 'digital-football:espace-sponsor-etape2 (dashboards-avantages bloc 9)';

-- ─────────────────────────────────────────────────────────────────────────
-- C. Contrôles finaux (tout est annulé si l'un échoue).
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_proc regprocedure := to_regprocedure('public.mes_economies()');
  v_res  text;
  v_mot  text;
begin
  if v_proc is null then
    raise exception 'ARRÊT : fonction mes_economies() absente.';
  end if;
  if has_function_privilege('anon', v_proc, 'EXECUTE') then
    raise exception 'ARRÊT : anon peut exécuter mes_economies().';
  end if;
  if exists (select 1 from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
             where p.oid = v_proc and a.grantee = 0 and a.privilege_type = 'EXECUTE') then
    raise exception 'ARRÊT : public peut exécuter mes_economies().';
  end if;
  if not has_function_privilege('authenticated', v_proc, 'EXECUTE') then
    raise exception 'ARRÊT : authenticated ne peut pas exécuter mes_economies().';
  end if;
  if not exists (select 1 from pg_proc p where p.oid = v_proc and p.proconfig @> array['search_path=""']) then
    raise exception 'ARRÊT : search_path non vide pour mes_economies().';
  end if;
  if not (select prosecdef from pg_proc where oid = v_proc) then
    raise exception 'ARRÊT : mes_economies() n''est pas SECURITY DEFINER.';
  end if;
  if coalesce(obj_description(v_proc, 'pg_proc'), '') not like 'digital-football:espace-sponsor-etape2%' then
    raise exception 'ARRÊT : marqueur absent sur mes_economies().';
  end if;

  v_res := lower(pg_get_function_result(v_proc));
  foreach v_mot in array array['adherent_id','user_id','code_carte','date_naissance','prenom','nom','photo_url',
                               'notes','acces_token','siret','email','testeurs','role','carte_id','club_id',
                               'sponsor_id','offre_id','entreprise','jeton','code_court','cree_le','saisi_par'] loop
    if v_res ~ ('\m' || v_mot || '\M') then
      raise exception 'ARRÊT : mes_economies() renverrait le champ interdit « % ».', v_mot;
    end if;
  end loop;

  -- Sans session : aucune ligne.
  if exists (select 1 from public.mes_economies()) then
    raise exception 'ARRÊT : mes_economies() renvoie des données sans utilisateur connecté.';
  end if;
end $$;

commit;
