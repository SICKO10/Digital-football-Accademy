-- Vérification après supabase_avantages_educateurs.sql (lecture seule, lancée par Claude).

-- 1. Joueurs inchangés. Photo AVANT (2026-12-17) :
--    15_17 : 25 joueurs, 25 clubs | inconnu : 16, 16 | majeur : 1, 1 | moins_15 : 1, 1
select public.avantages_tranche_age(u.id) as tranche, count(*) as n,
       sum((select count(*) from public.avantages_clubs_de(u.id)))::int as clubs
from (select distinct joueur_id as id from public.affiliations
      where statut = 'accepte' and joueur_id is not null) u
group by 1 order by 1;

-- 2. Éducateurs rattachés : chacun doit avoir au moins un club ; âge « inconnu »
--    tant qu'il n'a rien déclaré (sauf s'il a aussi une fiche joueur datée).
select public.avantages_tranche_age(u.id) as tranche, count(*) as n,
       count(*) filter (where exists (select 1 from public.avantages_clubs_de(u.id))) as avec_club
from (select distinct educateur_id as id from public.club_educateurs
      where statut = 'accepte' and club_id is not null) u
group by 1 order by 1;

-- 3. Table, droits, règle.
select to_regclass('public.avantages_dates_naissance') as table_ok,
       (select count(*) from public.avantages_dates_naissance) as lignes,
       (select count(*) from pg_policy where polrelid = 'public.avantages_dates_naissance'::regclass) as regles,
       has_function_privilege('authenticated', 'public.declarer_date_naissance_avantages(date)', 'execute') as declarer_ok,
       has_function_privilege('authenticated', 'public.avantages_tranche_age(uuid)', 'execute') as interne_ouverte_ko,
       (select avantages_actifs from public.sponsor_reglages) as interrupteur;
