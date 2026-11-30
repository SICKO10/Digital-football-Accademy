-- ============================================================================
-- Discipline, bloc 1 (PLAN-discipline.md) : 2026-11-27
-- ----------------------------------------------------------------------------
-- Sanctions officielles. Cadrage : docs/discipline/bloc0-cadrage.md (D1 à D12
-- validées). Aucune table, règle ou fonction existante n'est modifiée : on
-- réutilise telles quelles les fonctions secu_* des fiches d'évaluation.
--
-- Contenu :
--   1. sanctions_discipline : décision de la commission, rattachée à la ligne
--      d'effectif. Jamais supprimée : on l'annule avec un motif.
--   2. sanctions_discipline_interne : la précision interne (staff seulement),
--      à part pour que la secrétaire et le trésorier ne la voient pas.
--   3. forcages_convocation : « convoquer quand même ». Jamais modifié ni effacé.
--   4. alertes_discipline_traitees : « Pas de sanction » sur une alerte.
--   5. Calcul des matchs purgés côté base (règle du cadrage, section 3) et
--      trois fonctions de lecture : équipe et club, famille, grille.
--
-- Avant d'exécuter : sauvegarde ~/Sauvegardes-DigitalFootball/sauvegarder.sh.
-- Tout est dans une seule transaction : en cas d'erreur, rien n'est appliqué.
-- ============================================================================

begin;

-- Garde-fou : les fonctions de droits des fiches d'évaluation doivent exister.
do $$
begin
  if to_regprocedure('public.secu_educateur_a_le_joueur(uuid, uuid, uuid)') is null
     or to_regprocedure('public.secu_staff_couvre_categorie(uuid, text, text)') is null
     or to_regprocedure('public.evaluation_contexte_joueur(uuid)') is null
     or to_regprocedure('public.secu_est_parent_du_joueur(uuid, uuid)') is null then
    raise exception 'Fonctions de droits des fiches d''évaluation absentes : rien n''a été changé. Envoie ce message à Claude.';
  end if;
  if to_regclass('public.sanctions_discipline') is not null then
    raise exception 'La table sanctions_discipline existe déjà : rien n''a été changé. Envoie ce message à Claude.';
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- Saison d'une date (même règle que src/lib/saison.js : juillet → juin)
-- ----------------------------------------------------------------------------
create or replace function public.discipline_saison(p_date date)
returns text
language sql
immutable
set search_path to ''
as $$
  select case
    when p_date is null then null
    when extract(month from p_date) >= 7
      then extract(year from p_date)::int || '-' || (extract(year from p_date)::int + 1)
    else (extract(year from p_date)::int - 1) || '-' || extract(year from p_date)::int
  end
$$;

-- ----------------------------------------------------------------------------
-- Droits (matrice du cadrage, section 5)
--   saisie  : éducateur de la catégorie (encore au club), compte club, président,
--             éducateur indépendant sur ses joueurs.
--   gestion : saisie + staff dont le rôle couvre la catégorie (lecture, précision
--             interne comprise).
--   lecture : gestion + secrétaire et trésorier du club (registre, sans la
--             précision interne).
-- ----------------------------------------------------------------------------
create or replace function public.secu_discipline_droit(
  p_club_id uuid, p_equipe_joueur_id uuid, p_joueur_id uuid,
  p_educateur_id uuid, p_categorie_cle text, p_droit text)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select auth.uid() is not null
    and p_droit in ('saisie', 'gestion', 'lecture')
    and (
      (p_club_id is null and p_educateur_id is not null and p_educateur_id = auth.uid())
      or (p_club_id is not null and (
        public.secu_club_ou_president(p_club_id)
        or public.secu_educateur_a_le_joueur(p_club_id, p_equipe_joueur_id, p_joueur_id)
        or (p_droit in ('gestion', 'lecture') and exists (
          select 1 from public.staff_club sc
          where sc.club_id = p_club_id
            and sc.user_id = auth.uid()
            and sc.role is not null
            and sc.role <> 'president'
            and public.secu_staff_couvre_categorie(p_club_id, sc.role, p_categorie_cle)
        ))
        or (p_droit = 'lecture' and exists (
          select 1 from public.staff_club sc
          where sc.club_id = p_club_id
            and sc.user_id = auth.uid()
            and sc.role in ('secretaire', 'tresorier')
        ))
      ))
    )
$$;

-- ----------------------------------------------------------------------------
-- 1. Sanctions officielles
-- ----------------------------------------------------------------------------
create table public.sanctions_discipline (
  id                 uuid primary key default gen_random_uuid(),
  equipe_joueur_id   uuid references public.equipe_joueurs(id) on delete set null,
  joueur_id          uuid references public.profiles(id) on delete set null,
  joueur_nom         text not null default '' check (length(joueur_nom) <= 120),
  club_id            uuid references public.profiles(id) on delete cascade,
  club_categorie_id  uuid references public.club_categories(id) on delete set null,
  categorie_id       uuid references public.categories(id) on delete set null,
  categorie_cle      text,
  educateur_id       uuid references public.profiles(id) on delete set null,
  saison             text not null,
  motif              text not null check (motif in (
                       'cumul_avertissements', 'exclusion_deux_avertissements',
                       'exclusion_faute_grossiere', 'exclusion_occasion_but',
                       'exclusion_propos', 'comportement_officiel',
                       'comportement_adversaire', 'autre')),
  date_decision      date not null check (date_decision >= date '2020-01-01'),
  date_effet         date not null,
  nb_matchs_fermes   integer check (nb_matchs_fermes between 1 and 99),
  nb_matchs_sursis   integer not null default 0 check (nb_matchs_sursis between 0 and 99),
  date_fin           date,
  correction_matchs  integer not null default 0 check (correction_matchs between -50 and 50),
  correction_motif   text not null default '' check (length(correction_motif) <= 300),
  correction_par     uuid references public.profiles(id) on delete set null,
  correction_le      timestamptz,
  amende_centimes    integer check (amende_centimes between 0 and 10000000),
  statut             text not null default 'active' check (statut in ('active', 'annulee')),
  annulation_motif   text not null default '' check (length(annulation_motif) <= 300),
  annulee_par        uuid references public.profiles(id) on delete set null,
  annulee_le         timestamptz,
  origine_nature     text check (origine_nature in ('rouge', 'cumul')),
  origine_match_id   uuid references public.matchs_equipe(id) on delete set null,
  cree_par           uuid references public.profiles(id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  modifie_par        uuid references public.profiles(id) on delete set null,
  constraint sanctions_discipline_duree_check check (num_nonnulls(nb_matchs_fermes, date_fin) >= 1),
  constraint sanctions_discipline_fin_check check (date_fin is null or date_fin >= date_effet),
  constraint sanctions_discipline_annulation_check check (statut <> 'annulee' or length(btrim(annulation_motif)) >= 1),
  constraint sanctions_discipline_origine_check check (origine_match_id is null or origine_nature is not null)
);

create index sanctions_discipline_club_idx on public.sanctions_discipline (club_id, statut);
create index sanctions_discipline_effectif_idx on public.sanctions_discipline (equipe_joueur_id);
create index sanctions_discipline_joueur_idx on public.sanctions_discipline (joueur_id);
create index sanctions_discipline_educateur_idx on public.sanctions_discipline (educateur_id, statut);
create index sanctions_discipline_origine_idx on public.sanctions_discipline (origine_match_id);

comment on table public.sanctions_discipline is
  'Sanctions officielles (décision de la commission). Rattachées à la ligne d''effectif. Jamais supprimées : annulées avec un motif. « Purgée » se calcule, ne se stocke pas.';

-- Avant ajout : la base remplit elle-même le contexte (club, catégorie,
-- éducateur, compte, nom, saison, auteur) à partir de la ligne d'effectif.
create or replace function public.sanctions_discipline_avant_ajout()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_uid uuid := auth.uid();
  ctx record;
begin
  if v_uid is null then
    raise exception 'connexion requise';
  end if;
  if new.equipe_joueur_id is null then
    raise exception 'joueur à préciser';
  end if;
  select * into ctx from public.evaluation_contexte_joueur(new.equipe_joueur_id);
  if ctx.joueur_nom is null then
    raise exception 'joueur introuvable';
  end if;

  new.club_id           := ctx.club_id;
  new.joueur_id         := coalesce(ctx.joueur_id,
                             (select ej.joueur_id from public.equipe_joueurs ej where ej.id = new.equipe_joueur_id));
  new.joueur_nom        := ctx.joueur_nom;
  new.club_categorie_id := ctx.club_categorie_id;
  new.categorie_id      := ctx.categorie_id;
  new.categorie_cle     := ctx.categorie_cle;
  new.educateur_id      := coalesce(ctx.educateur_equipe, ctx.educateur_effectif);

  if not public.secu_discipline_droit(new.club_id, new.equipe_joueur_id, new.joueur_id,
                                      new.educateur_id, new.categorie_cle, 'saisie') then
    raise exception 'droit insuffisant pour saisir une sanction sur ce joueur';
  end if;

  new.date_effet       := coalesce(new.date_effet, new.date_decision);
  new.saison           := public.discipline_saison(new.date_decision);
  new.correction_motif := btrim(coalesce(new.correction_motif, ''));
  if coalesce(new.correction_matchs, 0) <> 0 then
    if new.correction_motif = '' then
      raise exception 'motif de la correction du compteur requis';
    end if;
    new.correction_par := v_uid;
    new.correction_le  := now();
  else
    new.correction_matchs := 0;
    new.correction_par    := null;
    new.correction_le     := null;
  end if;
  if new.origine_match_id is null then
    new.origine_nature := null;
  end if;

  new.statut           := 'active';
  new.annulation_motif := '';
  new.annulee_par      := null;
  new.annulee_le       := null;
  new.cree_par         := v_uid;
  new.created_at       := now();
  new.updated_at       := now();
  new.modifie_par      := v_uid;
  return new;
end;
$$;

create trigger sanctions_discipline_avant_ajout
  before insert on public.sanctions_discipline
  for each row execute function public.sanctions_discipline_avant_ajout();

-- Avant modification : une sanction annulée est figée ; l'annulation exige un
-- motif ; la correction du compteur et l'annulation sont signées.
-- Les mises à jour faites par la base elle-même (lien vidé quand un joueur,
-- un match ou un compte est supprimé) passent sans contrôle.
create or replace function public.sanctions_discipline_avant_modif()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if (new.motif, new.date_decision, new.date_effet, new.nb_matchs_fermes, new.nb_matchs_sursis,
      new.date_fin, new.correction_matchs, new.correction_motif, new.amende_centimes,
      new.statut, new.annulation_motif)
     is not distinct from
     (old.motif, old.date_decision, old.date_effet, old.nb_matchs_fermes, old.nb_matchs_sursis,
      old.date_fin, old.correction_matchs, old.correction_motif, old.amende_centimes,
      old.statut, old.annulation_motif) then
    return new;
  end if;

  if v_uid is null then
    raise exception 'connexion requise';
  end if;
  if old.statut = 'annulee' then
    raise exception 'sanction annulée : elle ne peut plus être modifiée';
  end if;
  if not public.secu_discipline_droit(old.club_id, old.equipe_joueur_id, old.joueur_id,
                                      old.educateur_id, old.categorie_cle, 'saisie') then
    raise exception 'droit insuffisant pour modifier cette sanction';
  end if;

  new.saison           := public.discipline_saison(new.date_decision);
  new.correction_motif := btrim(coalesce(new.correction_motif, ''));
  if (new.correction_matchs, new.correction_motif) is distinct from (old.correction_matchs, old.correction_motif) then
    if new.correction_matchs <> 0 and new.correction_motif = '' then
      raise exception 'motif de la correction du compteur requis';
    end if;
    new.correction_par := v_uid;
    new.correction_le  := now();
  end if;

  if new.statut = 'annulee' then
    new.annulation_motif := btrim(coalesce(new.annulation_motif, ''));
    if new.annulation_motif = '' then
      raise exception 'motif d''annulation requis';
    end if;
    new.annulee_par := v_uid;
    new.annulee_le  := now();
  else
    new.annulation_motif := '';
  end if;

  new.updated_at  := now();
  new.modifie_par := v_uid;
  return new;
end;
$$;

create trigger sanctions_discipline_avant_modif
  before update on public.sanctions_discipline
  for each row execute function public.sanctions_discipline_avant_modif();

-- ----------------------------------------------------------------------------
-- 2. Précision interne (staff seulement, jamais la famille ni le secrétariat)
-- ----------------------------------------------------------------------------
create table public.sanctions_discipline_interne (
  sanction_id        uuid primary key references public.sanctions_discipline(id) on delete cascade,
  precision_interne  text not null default '' check (length(precision_interne) <= 500),
  updated_at         timestamptz not null default now(),
  modifie_par        uuid references public.profiles(id) on delete set null
);

comment on table public.sanctions_discipline_interne is
  'Précision interne d''une sanction : lue par l''éducateur, le club et le staff couvrant ; jamais par la famille, la secrétaire ou le trésorier.';

create or replace function public.sanctions_discipline_interne_signe()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if auth.uid() is null then
    raise exception 'connexion requise';
  end if;
  new.precision_interne := btrim(coalesce(new.precision_interne, ''));
  new.updated_at  := now();
  new.modifie_par := auth.uid();
  return new;
end;
$$;

create trigger sanctions_discipline_interne_signe
  before insert or update on public.sanctions_discipline_interne
  for each row execute function public.sanctions_discipline_interne_signe();

-- ----------------------------------------------------------------------------
-- 3. Forçages de convocation (« le convoquer quand même »)
-- ----------------------------------------------------------------------------
create table public.forcages_convocation (
  id                 uuid primary key default gen_random_uuid(),
  convocation_id     uuid references public.convocations(id) on delete set null,
  sanction_id        uuid not null references public.sanctions_discipline(id),
  equipe_joueur_id   uuid references public.equipe_joueurs(id) on delete set null,
  club_id            uuid references public.profiles(id) on delete cascade,
  raison             text not null check (raison in ('deja_purgee_ailleurs', 'erreur_saisie', 'autre')),
  precision_raison   text not null default '' check (length(precision_raison) <= 300),
  force_par          uuid references public.profiles(id) on delete set null,
  force_le           timestamptz not null default now(),
  constraint forcages_convocation_unique unique (convocation_id, sanction_id)
);

create index forcages_convocation_sanction_idx on public.forcages_convocation (sanction_id);
create index forcages_convocation_club_idx on public.forcages_convocation (club_id);

comment on table public.forcages_convocation is
  'Joueur suspendu convoqué quand même : qui, quand, pourquoi. Ni modifiable ni effaçable.';

create or replace function public.forcages_convocation_avant_ajout()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_uid uuid := auth.uid();
  s public.sanctions_discipline;
  v_conv_educateur uuid;
  v_conv_existe boolean;
begin
  if v_uid is null then
    raise exception 'connexion requise';
  end if;
  select * into s from public.sanctions_discipline where id = new.sanction_id;
  if s.id is null or s.statut <> 'active' then
    raise exception 'sanction introuvable ou annulée';
  end if;
  select true, cv.educateur_id into v_conv_existe, v_conv_educateur
    from public.convocations cv where cv.id = new.convocation_id;
  if v_conv_existe is null then
    raise exception 'convocation introuvable';
  end if;
  -- La convocation est celle d'une équipe concernée : même club (D3 : toutes
  -- les équipes du club), ou l'équipe de l'éducateur indépendant.
  if v_conv_educateur is null or not (
       (s.club_id is null and s.educateur_id = v_conv_educateur)
       or (s.club_id is not null and exists (
         select 1 from public.club_educateurs ce
         where ce.club_id = s.club_id and ce.educateur_id = v_conv_educateur and ce.statut = 'accepte'))
     ) then
    raise exception 'cette convocation n''est pas dans le club de la sanction';
  end if;
  -- Qui force : l'éducateur de la convocation, son dirigeant délégué en
  -- édition, ou le club et le président.
  if not (
       v_conv_educateur = v_uid
       or exists (
         select 1 from public.dirigeant_acces da
         where da.dirigeant_id = v_uid and da.educateur_id = v_conv_educateur
           and da.statut = 'accepte' and (da.permissions ->> 'competition') = 'edition')
       or (s.club_id is not null and public.secu_club_ou_president(s.club_id))
     ) then
    raise exception 'droit insuffisant pour forcer cette convocation';
  end if;

  new.precision_raison := btrim(coalesce(new.precision_raison, ''));
  if new.raison = 'autre' and new.precision_raison = '' then
    raise exception 'précise la raison du forçage';
  end if;
  new.equipe_joueur_id := s.equipe_joueur_id;
  new.club_id          := s.club_id;
  new.force_par        := v_uid;
  new.force_le         := now();
  return new;
end;
$$;

create trigger forcages_convocation_avant_ajout
  before insert on public.forcages_convocation
  for each row execute function public.forcages_convocation_avant_ajout();

-- ----------------------------------------------------------------------------
-- 4. Alertes traitées sans sanction
-- ----------------------------------------------------------------------------
create table public.alertes_discipline_traitees (
  id                 uuid primary key default gen_random_uuid(),
  equipe_joueur_id   uuid references public.equipe_joueurs(id) on delete set null,
  joueur_id          uuid references public.profiles(id) on delete set null,
  club_id            uuid references public.profiles(id) on delete cascade,
  educateur_id       uuid references public.profiles(id) on delete set null,
  categorie_cle      text,
  nature             text not null check (nature in ('rouge', 'cumul')),
  match_id           uuid references public.matchs_equipe(id) on delete set null,
  decision           text not null default 'pas_de_sanction' check (decision in ('pas_de_sanction')),
  traite_par         uuid references public.profiles(id) on delete set null,
  traite_le          timestamptz not null default now(),
  constraint alertes_discipline_traitees_unique unique (equipe_joueur_id, nature, match_id)
);

create index alertes_discipline_traitees_club_idx on public.alertes_discipline_traitees (club_id);

comment on table public.alertes_discipline_traitees is
  'Alerte « décision à saisir » close par « Pas de sanction ». Une sanction saisie depuis l''alerte porte origine_match_id à la place.';

create or replace function public.alertes_discipline_avant_ajout()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  ctx record;
begin
  if auth.uid() is null then
    raise exception 'connexion requise';
  end if;
  if new.equipe_joueur_id is null or new.match_id is null then
    raise exception 'joueur et match à préciser';
  end if;
  select * into ctx from public.evaluation_contexte_joueur(new.equipe_joueur_id);
  if ctx.joueur_nom is null then
    raise exception 'joueur introuvable';
  end if;
  new.club_id       := ctx.club_id;
  new.joueur_id     := ctx.joueur_id;
  new.educateur_id  := coalesce(ctx.educateur_equipe, ctx.educateur_effectif);
  new.categorie_cle := ctx.categorie_cle;
  if not public.secu_discipline_droit(new.club_id, new.equipe_joueur_id, new.joueur_id,
                                      new.educateur_id, new.categorie_cle, 'saisie') then
    raise exception 'droit insuffisant pour traiter cette alerte';
  end if;
  new.decision  := 'pas_de_sanction';
  new.traite_par := auth.uid();
  new.traite_le  := now();
  return new;
end;
$$;

create trigger alertes_discipline_avant_ajout
  before insert on public.alertes_discipline_traitees
  for each row execute function public.alertes_discipline_avant_ajout();

-- ----------------------------------------------------------------------------
-- 5. Calcul de l'état d'une sanction (règle de purge du cadrage, section 3)
--   Un match purge quand : championnat ou coupe, de l'équipe de la sanction,
--   daté entre la date d'effet et aujourd'hui, score saisi, feuille de match
--   saisie (au moins un joueur) et joueur absent de cette feuille.
--   Le doute ne purge jamais : type flou → « à préciser », match officiel sans
--   aucune feuille → « sans feuille » (l'éducateur confirme à l'écran).
-- ----------------------------------------------------------------------------
create or replace function public.discipline_etat_ligne(
  s public.sanctions_discipline, p_date date,
  out matchs_purges integer, out matchs_restants integer,
  out matchs_a_preciser integer, out matchs_sans_feuille integer,
  out suspendu boolean, out terminee boolean)
language plpgsql
stable
security definer
set search_path to ''
as $$
begin
  select count(*) filter (where x.officiel and x.feuille and not x.present),
         count(*) filter (where not x.officiel and x.comp <> 'amical' and not x.present),
         count(*) filter (where x.officiel and not x.feuille)
    into matchs_purges, matchs_a_preciser, matchs_sans_feuille
    from (
      select lower(btrim(coalesce(m.competition, ''))) as comp,
             lower(btrim(coalesce(m.competition, ''))) in ('championnat', 'coupe') as officiel,
             exists (select 1 from public.stats_match_joueur st where st.match_id = m.id) as feuille,
             exists (select 1 from public.stats_match_joueur st
                      where st.match_id = m.id
                        and (st.joueur_id = s.equipe_joueur_id or st.joueur_id = s.joueur_id)) as present
        from public.matchs_equipe m
       where ((s.club_categorie_id is not null and m.club_categorie_id = s.club_categorie_id)
              or (s.club_categorie_id is null and s.educateur_id is not null
                  and m.educateur_id = s.educateur_id and m.club_categorie_id is null))
         and m.date >= s.date_effet
         and m.date <= current_date
         and m.score_nous is not null
         and m.score_eux is not null
    ) x;

  -- Joueur plus relié à rien : impossible de savoir s'il était sur la feuille.
  if s.equipe_joueur_id is null and s.joueur_id is null then
    matchs_purges := 0;
  end if;

  matchs_restants := case when s.nb_matchs_fermes is null then null
                          else greatest(s.nb_matchs_fermes - matchs_purges - s.correction_matchs, 0) end;
  suspendu := s.statut = 'active'
              and coalesce(p_date, current_date) >= s.date_effet
              and ((matchs_restants is not null and matchs_restants > 0)
                   or (s.date_fin is not null and coalesce(p_date, current_date) <= s.date_fin));
  terminee := s.statut = 'active'
              and coalesce(matchs_restants, 0) = 0
              and (s.date_fin is null or coalesce(p_date, current_date) > s.date_fin);
end;
$$;

-- 5a. Éducateur, club, staff, secrétariat : l'état des sanctions qu'ils lisent.
create or replace function public.discipline_etat_sanctions(p_date date default current_date)
returns table (sanction_id uuid, matchs_purges integer, matchs_restants integer,
               matchs_a_preciser integer, matchs_sans_feuille integer,
               suspendu boolean, terminee boolean)
language sql
stable
security definer
set search_path to ''
as $$
  with v as materialized (
    select s.* from public.sanctions_discipline s
     where public.secu_discipline_droit(s.club_id, s.equipe_joueur_id, s.joueur_id,
                                        s.educateur_id, s.categorie_cle, 'lecture')
  )
  select v.id, e.matchs_purges, e.matchs_restants, e.matchs_a_preciser, e.matchs_sans_feuille,
         e.suspendu, e.terminee
    from v
    cross join lateral public.discipline_etat_ligne(v::public.sanctions_discipline, p_date) e
$$;

-- 5b. Joueur et parent : leurs sanctions, sans précision interne, sans
-- correction de compteur, sans forçage (cadrage, section 5).
create or replace function public.discipline_mes_sanctions(p_date date default current_date)
returns table (sanction_id uuid, equipe_joueur_id uuid, joueur_nom text, motif text,
               date_decision date, date_effet date, date_fin date, amende_centimes integer,
               matchs_restants integer, suspendu boolean, terminee boolean)
language sql
stable
security definer
set search_path to ''
as $$
  with v as materialized (
    select s.* from public.sanctions_discipline s
     where s.statut = 'active'
       and (public.secu_est_le_joueur(s.equipe_joueur_id, s.joueur_id)
            or public.secu_est_parent_du_joueur(s.equipe_joueur_id, s.joueur_id))
  )
  select v.id, v.equipe_joueur_id, v.joueur_nom, v.motif, v.date_decision, v.date_effet,
         v.date_fin, v.amende_centimes, e.matchs_restants, e.suspendu, e.terminee
    from v
    cross join lateral public.discipline_etat_ligne(v::public.sanctions_discipline, p_date) e
$$;

-- 5c. Grilles de convocation (D3 : toutes les équipes du club) : qui est
-- suspendu à cette date. Le motif n'est donné qu'à ceux qui gèrent la sanction.
create or replace function public.discipline_suspensions(p_date date default current_date)
returns table (sanction_id uuid, equipe_joueur_id uuid, joueur_id uuid,
               matchs_restants integer, date_fin date, motif text)
language sql
stable
security definer
set search_path to ''
as $$
  with v as materialized (
    select s.* from public.sanctions_discipline s
     where s.statut = 'active'
       and auth.uid() is not null
       and (
         (s.club_id is null and s.educateur_id = auth.uid())
         or (s.club_id is not null and (public.secu_educateur_accepte_club(s.club_id)
                                        or public.secu_club_ou_staff(s.club_id)))
         or exists (
           select 1 from public.dirigeant_acces da
           where da.dirigeant_id = auth.uid()
             and da.statut = 'accepte'
             and (da.permissions ->> 'competition') in ('lecture', 'edition')
             and (da.educateur_id = s.educateur_id
                  or (s.club_id is not null and exists (
                    select 1 from public.club_educateurs ce
                    where ce.club_id = s.club_id and ce.educateur_id = da.educateur_id
                      and ce.statut = 'accepte'))))
       )
  )
  select v.id, v.equipe_joueur_id, v.joueur_id, e.matchs_restants, v.date_fin,
         case when public.secu_discipline_droit(v.club_id, v.equipe_joueur_id, v.joueur_id,
                                                v.educateur_id, v.categorie_cle, 'gestion')
              then v.motif end
    from v
    cross join lateral public.discipline_etat_ligne(v::public.sanctions_discipline, p_date) e
   where e.suspendu
$$;

-- ----------------------------------------------------------------------------
-- Droits d'exécution des fonctions
-- ----------------------------------------------------------------------------
revoke all on function public.discipline_saison(date) from public, anon;
revoke all on function public.secu_discipline_droit(uuid, uuid, uuid, uuid, text, text) from public, anon;
revoke all on function public.sanctions_discipline_avant_ajout() from public, anon, authenticated;
revoke all on function public.sanctions_discipline_avant_modif() from public, anon, authenticated;
revoke all on function public.sanctions_discipline_interne_signe() from public, anon, authenticated;
revoke all on function public.forcages_convocation_avant_ajout() from public, anon, authenticated;
revoke all on function public.alertes_discipline_avant_ajout() from public, anon, authenticated;
revoke all on function public.discipline_etat_ligne(public.sanctions_discipline, date) from public, anon, authenticated;
revoke all on function public.discipline_etat_sanctions(date) from public, anon;
revoke all on function public.discipline_mes_sanctions(date) from public, anon;
revoke all on function public.discipline_suspensions(date) from public, anon;

grant execute on function public.discipline_saison(date) to authenticated;
grant execute on function public.secu_discipline_droit(uuid, uuid, uuid, uuid, text, text) to authenticated;
grant execute on function public.discipline_etat_sanctions(date) to authenticated;
grant execute on function public.discipline_mes_sanctions(date) to authenticated;
grant execute on function public.discipline_suspensions(date) to authenticated;

-- ----------------------------------------------------------------------------
-- Règles (RLS) et droits de table. Aucune suppression pour personne.
-- ----------------------------------------------------------------------------
alter table public.sanctions_discipline enable row level security;
alter table public.sanctions_discipline_interne enable row level security;
alter table public.forcages_convocation enable row level security;
alter table public.alertes_discipline_traitees enable row level security;

create policy sd_lecture on public.sanctions_discipline
  for select to authenticated
  using (public.secu_discipline_droit(club_id, equipe_joueur_id, joueur_id, educateur_id, categorie_cle, 'lecture'));

create policy sd_ajout on public.sanctions_discipline
  for insert to authenticated
  with check (public.secu_discipline_droit(club_id, equipe_joueur_id, joueur_id, educateur_id, categorie_cle, 'saisie'));

create policy sd_modif on public.sanctions_discipline
  for update to authenticated
  using (public.secu_discipline_droit(club_id, equipe_joueur_id, joueur_id, educateur_id, categorie_cle, 'saisie'))
  with check (public.secu_discipline_droit(club_id, equipe_joueur_id, joueur_id, educateur_id, categorie_cle, 'saisie'));

create policy sdi_lecture on public.sanctions_discipline_interne
  for select to authenticated
  using (exists (select 1 from public.sanctions_discipline s
                 where s.id = sanction_id
                   and public.secu_discipline_droit(s.club_id, s.equipe_joueur_id, s.joueur_id,
                                                    s.educateur_id, s.categorie_cle, 'gestion')));

create policy sdi_ajout on public.sanctions_discipline_interne
  for insert to authenticated
  with check (exists (select 1 from public.sanctions_discipline s
                      where s.id = sanction_id and s.statut = 'active'
                        and public.secu_discipline_droit(s.club_id, s.equipe_joueur_id, s.joueur_id,
                                                         s.educateur_id, s.categorie_cle, 'saisie')));

create policy sdi_modif on public.sanctions_discipline_interne
  for update to authenticated
  using (exists (select 1 from public.sanctions_discipline s
                 where s.id = sanction_id and s.statut = 'active'
                   and public.secu_discipline_droit(s.club_id, s.equipe_joueur_id, s.joueur_id,
                                                    s.educateur_id, s.categorie_cle, 'saisie')))
  with check (exists (select 1 from public.sanctions_discipline s
                      where s.id = sanction_id and s.statut = 'active'
                        and public.secu_discipline_droit(s.club_id, s.equipe_joueur_id, s.joueur_id,
                                                         s.educateur_id, s.categorie_cle, 'saisie')));

create policy fc_lecture on public.forcages_convocation
  for select to authenticated
  using (force_par = auth.uid()
         or exists (select 1 from public.sanctions_discipline s
                    where s.id = sanction_id
                      and public.secu_discipline_droit(s.club_id, s.equipe_joueur_id, s.joueur_id,
                                                       s.educateur_id, s.categorie_cle, 'gestion')));

create policy fc_ajout on public.forcages_convocation
  for insert to authenticated
  with check (force_par = auth.uid());

create policy adt_lecture on public.alertes_discipline_traitees
  for select to authenticated
  using (public.secu_discipline_droit(club_id, equipe_joueur_id, joueur_id, educateur_id, categorie_cle, 'gestion'));

create policy adt_ajout on public.alertes_discipline_traitees
  for insert to authenticated
  with check (public.secu_discipline_droit(club_id, equipe_joueur_id, joueur_id, educateur_id, categorie_cle, 'saisie'));

revoke all on table public.sanctions_discipline from public, anon, authenticated;
revoke all on table public.sanctions_discipline_interne from public, anon, authenticated;
revoke all on table public.forcages_convocation from public, anon, authenticated;
revoke all on table public.alertes_discipline_traitees from public, anon, authenticated;

grant select on table public.sanctions_discipline to authenticated;
grant insert (equipe_joueur_id, motif, date_decision, date_effet, nb_matchs_fermes, nb_matchs_sursis,
              date_fin, correction_matchs, correction_motif, amende_centimes,
              origine_nature, origine_match_id)
  on table public.sanctions_discipline to authenticated;
grant update (motif, date_decision, date_effet, nb_matchs_fermes, nb_matchs_sursis, date_fin,
              correction_matchs, correction_motif, amende_centimes, statut, annulation_motif)
  on table public.sanctions_discipline to authenticated;

grant select on table public.sanctions_discipline_interne to authenticated;
grant insert (sanction_id, precision_interne) on table public.sanctions_discipline_interne to authenticated;
grant update (precision_interne) on table public.sanctions_discipline_interne to authenticated;

grant select on table public.forcages_convocation to authenticated;
grant insert (convocation_id, sanction_id, raison, precision_raison) on table public.forcages_convocation to authenticated;

grant select on table public.alertes_discipline_traitees to authenticated;
grant insert (equipe_joueur_id, nature, match_id) on table public.alertes_discipline_traitees to authenticated;

grant all on table public.sanctions_discipline to service_role;
grant all on table public.sanctions_discipline_interne to service_role;
grant all on table public.forcages_convocation to service_role;
grant all on table public.alertes_discipline_traitees to service_role;

commit;
