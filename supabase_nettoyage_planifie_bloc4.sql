-- Nettoyage du stockage, bloc 4 (PLAN-nettoyage-stockage.md) :
-- nettoyage planifié des PDF de fiches de séance, À BLANC pour commencer.
--
-- Ce que fait ce fichier :
--   1. Réglages (table nettoyage_stockage_reglages) : une ligne « fiches »,
--      mode « a_blanc » (rien n'est supprimé), délai 30 jours, 100 fichiers
--      au plus par passage. Le mode « reel » se mettra plus tard, seulement
--      avec l'accord de Kevin, après quelques semaines à blanc.
--   2. Passages (nettoyage_stockage_passages) : une ligne par passage, un seul
--      passage par jour et par cible (verrou en base).
--   3. Journal (nettoyage_stockage_journal) : une ligne par fichier repéré,
--      avec l'action « a_blanc » (aurait été supprimé), « supprime » ou « erreur ».
--   4. Fonctions serveur :
--        - nettoyage_commencer(cible) : ouvre le passage du jour, ou rien
--          s'il a déjà eu lieu ;
--        - nettoyage_fiches_candidats(delai, limite) : PDF de documents/fiches/
--          créés il y a plus de « delai » jours. Un PDF rattaché à une séance
--          dont la fiche n'est pas en base (impossible à recréer) n'est jamais
--          proposé ;
--        - nettoyage_fiches_detacher(chemin) : vide fichier_url des séances qui
--          pointent encore vers ce PDF (l'app recrée un PDF léger au partage).
--      Réservées au serveur : ni les visiteurs ni les comptes connectés ne
--      peuvent les appeler.
--   5. Extension pg_net (appel web depuis la base) et tâche pg_cron
--      « nettoyage-stockage-fiches », chaque nuit à 02:45 UTC (3 h 45 en hiver,
--      4 h 45 en été, heure de Paris), qui appelle la fonction en ligne
--      nettoyage-stockage.
--
-- Aucune suppression directe dans storage.objects : les fichiers ne seront
-- supprimés que par la fonction en ligne (droits serveur), et seulement une
-- fois le mode « reel » activé. Les fiches elles-mêmes (seances_uploadees)
-- ne sont jamais supprimées.
--
-- Garde-fou : le script s'arrête sans rien changer s'il a déjà été lancé, si
-- pg_cron ou pg_net ne sont pas disponibles, ou si la table des séances manque.
--
-- Exécution : lancer d'abord ~/Sauvegardes-DigitalFootball/sauvegarder.sh, puis
-- ce fichier en entier, puis supabase_nettoyage_planifie_bloc4_verification.sql.

begin;

-- ── 0. Garde-fou ─────────────────────────────────────────────────────────────

do $$
begin
  if to_regclass('public.nettoyage_stockage_reglages') is not null then
    raise exception 'Déjà en place : rien à refaire. Lance seulement supabase_nettoyage_planifie_bloc4_verification.sql.';
  end if;
  if to_regclass('public.seances_uploadees') is null then
    raise exception 'La table seances_uploadees est introuvable : rien n''a été changé. Envoie ce message à Claude.';
  end if;
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron')
     or not exists (select 1 from pg_available_extensions where name = 'pg_net') then
    raise exception 'pg_cron ou pg_net n''est pas disponible sur cette base : rien n''a été changé. Envoie ce message à Claude.';
  end if;
end $$;

-- Sur Supabase, les extensions peuvent aussi s'activer depuis Database > Extensions.
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- ── 1. Réglages ──────────────────────────────────────────────────────────────

create table public.nettoyage_stockage_reglages (
  cible text primary key,
  bucket text not null,
  prefixe text not null,
  mode text not null default 'a_blanc' check (mode in ('a_blanc', 'reel')),
  -- Kevin : un lien de PDF de plus d'une semaine peut cesser de fonctionner.
  delai_jours integer not null default 30 check (delai_jours >= 8),
  max_par_passage integer not null default 100 check (max_par_passage between 1 and 500),
  actif boolean not null default true,
  modifie_le timestamptz not null default now()
);

insert into public.nettoyage_stockage_reglages (cible, bucket, prefixe, mode, delai_jours, max_par_passage, actif)
values ('fiches', 'documents', 'fiches/', 'a_blanc', 30, 100, true);

-- ── 2. Passages (un par jour et par cible) ───────────────────────────────────

create table public.nettoyage_stockage_passages (
  id bigint generated always as identity primary key,
  cible text not null references public.nettoyage_stockage_reglages(cible),
  jour date not null default ((now() at time zone 'utc')::date),
  mode text not null check (mode in ('a_blanc', 'reel')),
  lance_le timestamptz not null default now(),
  termine_le timestamptz,
  nb_candidats integer,
  nb_supprimes integer,
  octets_liberes bigint,
  nb_erreurs integer,
  message text,
  unique (cible, jour)
);

-- ── 3. Journal (un fichier par ligne) ────────────────────────────────────────

create table public.nettoyage_stockage_journal (
  id bigint generated always as identity primary key,
  passage_id bigint not null references public.nettoyage_stockage_passages(id) on delete cascade,
  bucket text not null,
  chemin text not null,
  octets bigint,
  fichier_cree_le timestamptz,
  seance_ids uuid[] not null default '{}',
  raison text not null check (raison in ('orphelin', 'ancien')),
  action text not null check (action in ('a_blanc', 'supprime', 'erreur')),
  erreur text,
  le timestamptz not null default now()
);

create index nettoyage_stockage_journal_passage_idx on public.nettoyage_stockage_journal (passage_id);

-- Serveur seul : aucune lecture ni écriture depuis l'app.
alter table public.nettoyage_stockage_reglages enable row level security;
alter table public.nettoyage_stockage_passages enable row level security;
alter table public.nettoyage_stockage_journal enable row level security;

revoke all on public.nettoyage_stockage_reglages, public.nettoyage_stockage_passages,
              public.nettoyage_stockage_journal from anon, authenticated;
grant select on public.nettoyage_stockage_reglages to service_role;
grant select, insert, update on public.nettoyage_stockage_passages, public.nettoyage_stockage_journal to service_role;

-- ── 4. Fonctions serveur ─────────────────────────────────────────────────────

-- Ouvre le passage du jour. Ne renvoie rien si le passage a déjà eu lieu
-- aujourd'hui (UTC) ou si la cible est désactivée : un second appel le même
-- jour, même lancé de l'extérieur, ne fait donc rien.
create function public.nettoyage_commencer(p_cible text)
returns table (passage_id bigint, mode text, delai_jours integer, max_par_passage integer)
language sql
security definer
set search_path = public
as $$
  with nouveau as (
    insert into public.nettoyage_stockage_passages (cible, mode)
    select r.cible, r.mode
    from public.nettoyage_stockage_reglages r
    where r.cible = p_cible and r.actif
    on conflict (cible, jour) do nothing
    returning id, cible, mode
  )
  select n.id, n.mode, r.delai_jours, r.max_par_passage
  from nouveau n
  join public.nettoyage_stockage_reglages r on r.cible = n.cible;
$$;

-- PDF de documents/fiches/ créés il y a plus de p_delai jours, les plus anciens
-- d'abord. « orphelin » : aucune séance ne pointe vers lui. « ancien » : une ou
-- plusieurs séances pointent vers lui et toutes ont leur fiche en base, donc
-- l'app saura recréer un PDF léger. Un PDF dont une séance n'a pas sa fiche en
-- base n'est jamais proposé.
create function public.nettoyage_fiches_candidats(p_delai integer, p_limite integer)
returns table (chemin text, octets bigint, fichier_cree_le timestamptz, seance_ids uuid[], raison text)
language sql
stable
security definer
set search_path = public
as $$
  with fichiers as (
    select o.name, coalesce((o.metadata->>'size')::bigint, 0) as octets, o.created_at
    from storage.objects o
    where o.bucket_id = 'documents'
      and o.name like 'fiches/%'
      and o.name not like '%/.emptyFolderPlaceholder'
      and o.created_at < now() - make_interval(days => greatest(p_delai, 8))
  ),
  liens as (
    select f.name,
           coalesce(array_agg(s.id) filter (where s.id is not null), '{}') as ids,
           coalesce(bool_or(s.id is not null and s.fiche_seance is null), false) as non_recreable
    from fichiers f
    left join public.seances_uploadees s
      on split_part(split_part(s.fichier_url, '/documents/', 2), '?', 1) = f.name
    group by f.name
  )
  select f.name, f.octets, f.created_at, l.ids,
         case when cardinality(l.ids) = 0 then 'orphelin' else 'ancien' end
  from fichiers f
  join liens l on l.name = f.name
  where not l.non_recreable
  order by f.created_at
  limit least(greatest(p_limite, 1), 500);
$$;

-- Vide fichier_url des séances qui pointent encore vers ce PDF, et seulement
-- celles-là : si l'éducateur vient de régénérer sa fiche, son nouveau lien
-- pointe vers un autre fichier et n'est pas touché. Renvoie le nombre de séances.
create function public.nettoyage_fiches_detacher(p_chemin text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
begin
  if p_chemin is null or p_chemin not like 'fiches/%' then
    raise exception 'Chemin refusé : %', p_chemin;
  end if;
  update public.seances_uploadees
     set fichier_url = null
   where split_part(split_part(fichier_url, '/documents/', 2), '?', 1) = p_chemin;
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.nettoyage_commencer(text) from public, anon, authenticated;
revoke all on function public.nettoyage_fiches_candidats(integer, integer) from public, anon, authenticated;
revoke all on function public.nettoyage_fiches_detacher(text) from public, anon, authenticated;
grant execute on function public.nettoyage_commencer(text) to service_role;
grant execute on function public.nettoyage_fiches_candidats(integer, integer) to service_role;
grant execute on function public.nettoyage_fiches_detacher(text) to service_role;

-- ── 5. Tâche de nuit ─────────────────────────────────────────────────────────

-- Appelle la fonction en ligne nettoyage-stockage. Aucune clé dans la tâche :
-- la fonction ne fait que ce que disent les réglages ci-dessus, une fois par jour.
select cron.schedule(
  'nettoyage-stockage-fiches',
  '45 2 * * *',
  $tache$
  select net.http_post(
    url := 'https://ogxladkyvcnhwctyiknu.supabase.co/functions/v1/nettoyage-stockage',
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := jsonb_build_object('cible', 'fiches'),
    timeout_milliseconds := 120000
  );
  $tache$
);

commit;
