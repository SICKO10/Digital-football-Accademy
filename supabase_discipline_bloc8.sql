-- ============================================================================
-- Discipline, bloc 8 (PLAN-discipline.md) : 2026-11-30
-- ----------------------------------------------------------------------------
-- Charte du club, validations par la famille, écarts internes. Totalement
-- séparés des sanctions officielles (aucun lien avec sanctions_discipline,
-- discipline_suspensions ou la grille). Cadrage : docs/discipline/bloc0-cadrage.md
-- (sections 4 à 7, matrice de droits, D7, D9, D11).
-- Aucune table, règle ou fonction existante n'est modifiée.
--
-- Contenu :
--   1. chartes_discipline : la charte d'un club (ou d'un éducateur sans club),
--      une version par publication. Publiée = figée. Publier une nouvelle
--      version remplace l'ancienne automatiquement.
--   2. validations_charte : « j'ai lu » ou « je valide », par le joueur, le
--      parent, ou l'éducateur (« charte signée sur papier »). Jamais modifiée.
--      Mineur : seul le parent (ou le papier) vaut validation (D9).
--   3. ecarts_internes : type et conséquence en listes fermées, aucun texte
--      libre visible par la famille. Jamais supprimé : on l'annule.
--   4. ecarts_internes_commentaire : le commentaire du staff, à part, lu par
--      l'éducateur et le club seulement (ni la famille ni le staff couvrant).
--   5. Deux fonctions de lecture pour la famille : discipline_mes_chartes,
--      discipline_mes_ecarts.
--
-- Avant d'exécuter : sauvegarde ~/Sauvegardes-DigitalFootball/sauvegarder.sh.
-- Tout est dans une seule transaction : en cas d'erreur, rien n'est appliqué.
-- ============================================================================

begin;

-- Garde-fou : le bloc 1 et les fonctions de droits doivent exister.
do $$
begin
  if to_regprocedure('public.secu_discipline_droit(uuid, uuid, uuid, uuid, text, text)') is null
     or to_regprocedure('public.discipline_saison(date)') is null
     or to_regprocedure('public.evaluation_contexte_joueur(uuid)') is null
     or to_regprocedure('public.secu_membre_club(uuid)') is null
     or to_regprocedure('public.secu_est_le_joueur(uuid, uuid)') is null
     or to_regprocedure('public.secu_est_parent_du_joueur(uuid, uuid)') is null
     or to_regprocedure('public.est_parent_accepte_de(uuid)') is null then
    raise exception 'Bloc 1 de la discipline ou fonctions de droits absents : rien n''a été changé. Envoie ce message à Claude.';
  end if;
  if to_regclass('public.chartes_discipline') is not null
     or to_regclass('public.ecarts_internes') is not null then
    raise exception 'Les tables du bloc 8 existent déjà : rien n''a été changé. Envoie ce message à Claude.';
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- Fonctions de droits
-- ----------------------------------------------------------------------------

-- Qui écrit une charte : le compte club et le président pour le club ;
-- l'éducateur lui-même pour la charte de son équipe sans club.
create or replace function public.secu_charte_redaction(p_club_id uuid, p_educateur_id uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select auth.uid() is not null
    and ((p_club_id is not null and public.secu_club_ou_president(p_club_id))
         or (p_club_id is null and p_educateur_id is not null and p_educateur_id = auth.uid()))
$$;

-- Qui lit une charte publiée : ceux qui l'écrivent, tout le club (compte,
-- staff, éducateurs acceptés), et les joueurs actuels de l'effectif et leurs
-- parents. Pour une charte d'éducateur sans club : ses joueurs et leurs parents.
create or replace function public.secu_charte_lecture(p_club_id uuid, p_educateur_id uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select auth.uid() is not null and (
    public.secu_charte_redaction(p_club_id, p_educateur_id)
    or (p_club_id is not null and public.secu_membre_club(p_club_id))
    or exists (
      with moi as (
        select auth.uid() as compte
        union
        select pa.joueur_id from public.parents_acces pa
         where pa.parent_id = auth.uid() and pa.statut = 'accepte' and pa.joueur_id is not null
      ),
      lignes as (
        select ej.id from public.equipe_joueurs ej join moi on moi.compte = ej.joueur_id
        union
        select a.equipe_joueur_id from public.affiliations a join moi on moi.compte = a.joueur_id
         where a.statut = 'accepte' and a.equipe_joueur_id is not null
      )
      select 1
        from lignes l
        join public.equipe_joueurs ej on ej.id = l.id
        left join public.categories c on c.id = ej.categorie_id
        left join public.club_categories cc on cc.id = ej.club_categorie_id
       where case when p_club_id is not null then coalesce(c.club_id, cc.club_id) = p_club_id
                  else coalesce(c.club_id, cc.club_id) is null and ej.educateur_id = p_educateur_id end
    )
  )
$$;

-- Lien de la personne connectée avec une ligne d'effectif (affiliation
-- acceptée seulement : joueurs actuels). Usage interne.
create or replace function public.discipline_famille_de(p_equipe_joueur_id uuid, p_qui text)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select auth.uid() is not null and p_equipe_joueur_id is not null and case p_qui
    when 'joueur' then
      exists (select 1 from public.equipe_joueurs ej where ej.id = p_equipe_joueur_id and ej.joueur_id = auth.uid())
      or exists (select 1 from public.affiliations a
                  where a.equipe_joueur_id = p_equipe_joueur_id and a.joueur_id = auth.uid() and a.statut = 'accepte')
    when 'parent' then
      exists (select 1 from public.equipe_joueurs ej
               where ej.id = p_equipe_joueur_id and ej.joueur_id is not null
                 and public.est_parent_accepte_de(ej.joueur_id))
      or exists (select 1 from public.affiliations a
                  where a.equipe_joueur_id = p_equipe_joueur_id and a.statut = 'accepte'
                    and a.joueur_id is not null and public.est_parent_accepte_de(a.joueur_id))
    else false
  end
$$;

-- Mineur à une date (D9). Date de naissance connue : moins de 18 ans.
-- Inconnue : mineur, sauf catégorie Seniors ou Vétérans. Le doute exige le
-- parent (côté sûr). Usage interne.
create or replace function public.discipline_est_mineur(p_equipe_joueur_id uuid, p_date date)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select coalesce((
    select case
             when ej.date_naissance is not null
               then ej.date_naissance > (coalesce(p_date, current_date) - interval '18 years')::date
             else coalesce(c.nom_cle, public.evaluation_cle_categorie(ej.categorie), '') !~ '^(SENIOR|VETERAN)'
           end
      from public.equipe_joueurs ej
      left join public.categories c on c.id = ej.categorie_id
     where ej.id = p_equipe_joueur_id), true)
$$;

-- Écarts internes (matrice du cadrage, D7) :
--   saisie      : éducateur de la catégorie (encore au club), éducateur sans
--                 club sur ses joueurs. Le club ne saisit pas.
--   commentaire : saisie + compte club et président (lecture du commentaire).
--   lecture     : commentaire + staff dont le rôle couvre la catégorie
--                 (l'écart, jamais le commentaire). Ni secrétaire ni trésorier.
create or replace function public.secu_ecart_droit(
  p_club_id uuid, p_equipe_joueur_id uuid, p_joueur_id uuid,
  p_educateur_id uuid, p_categorie_cle text, p_droit text)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select auth.uid() is not null
    and p_droit in ('saisie', 'commentaire', 'lecture')
    and (
      (p_club_id is null and p_educateur_id is not null and p_educateur_id = auth.uid())
      or (p_club_id is not null and (
        public.secu_educateur_a_le_joueur(p_club_id, p_equipe_joueur_id, p_joueur_id)
        or (p_droit in ('commentaire', 'lecture') and public.secu_club_ou_president(p_club_id))
        or (p_droit = 'lecture' and exists (
          select 1 from public.staff_club sc
          where sc.club_id = p_club_id
            and sc.user_id = auth.uid()
            and sc.role is not null
            and sc.role <> 'president'
            and public.secu_staff_couvre_categorie(p_club_id, sc.role, p_categorie_cle)
        ))
      ))
    )
$$;

-- ----------------------------------------------------------------------------
-- 1. Chartes
-- ----------------------------------------------------------------------------
create table public.chartes_discipline (
  id             uuid primary key default gen_random_uuid(),
  club_id        uuid references public.profiles(id) on delete cascade,
  educateur_id   uuid references public.profiles(id) on delete cascade,
  saison         text not null check (saison ~ '^[0-9]{4}-[0-9]{4}$'
                                      and right(saison, 4)::int = left(saison, 4)::int + 1),
  version        integer not null check (version between 1 and 999),
  titre          text not null default '' check (length(titre) <= 150),
  texte          text not null default '' check (length(texte) <= 20000),
  statut         text not null default 'brouillon'
                   check (statut in ('brouillon', 'publiee', 'remplacee', 'retiree')),
  publiee_le     timestamptz,
  publiee_par    uuid references public.profiles(id) on delete set null,
  retiree_le     timestamptz,
  retiree_par    uuid references public.profiles(id) on delete set null,
  cree_par       uuid references public.profiles(id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  modifie_par    uuid references public.profiles(id) on delete set null,
  constraint chartes_discipline_proprietaire_check check (num_nonnulls(club_id, educateur_id) = 1),
  constraint chartes_discipline_publiee_check check (
    statut = 'brouillon' or (publiee_le is not null and length(btrim(texte)) >= 1))
);

create unique index chartes_discipline_version_uidx
  on public.chartes_discipline (coalesce(club_id, educateur_id), saison, version);
create unique index chartes_discipline_en_vigueur_uidx
  on public.chartes_discipline (coalesce(club_id, educateur_id), saison) where statut = 'publiee';
create index chartes_discipline_educateur_idx on public.chartes_discipline (educateur_id);

comment on table public.chartes_discipline is
  'Charte du club (ou d''un éducateur sans club), une ligne par version. Publiée = figée ; une nouvelle publication remplace l''ancienne. Seuls les brouillons peuvent être supprimés.';

create or replace function public.chartes_discipline_avant_ajout()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_uid uuid := auth.uid();
  v_saison text := public.discipline_saison(current_date);
  v_suivante text := public.discipline_saison((current_date + interval '1 year')::date);
begin
  if v_uid is null then
    raise exception 'connexion requise';
  end if;
  -- Un compte club qui oublie club_id écrit la charte de son club.
  if new.club_id is null and public.secu_club_ou_president(v_uid) then
    new.club_id := v_uid;
  end if;
  if new.club_id is not null then
    if not public.secu_club_ou_president(new.club_id) then
      raise exception 'droit insuffisant pour écrire la charte de ce club';
    end if;
    new.educateur_id := null;
  else
    new.educateur_id := v_uid;
  end if;

  new.saison := coalesce(nullif(btrim(coalesce(new.saison, '')), ''), v_saison);
  if new.saison not in (v_saison, v_suivante) then
    raise exception 'saison possible : % ou %', v_saison, v_suivante;
  end if;
  new.statut := coalesce(new.statut, 'brouillon');
  if new.statut not in ('brouillon', 'publiee') then
    raise exception 'une charte se crée en brouillon ou publiée';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('charte:' || coalesce(new.club_id, new.educateur_id)::text || ':' || new.saison, 0));
  new.version := coalesce((select max(ch.version) from public.chartes_discipline ch
                            where coalesce(ch.club_id, ch.educateur_id) = coalesce(new.club_id, new.educateur_id)
                              and ch.saison = new.saison), 0) + 1;

  new.titre := btrim(coalesce(new.titre, ''));
  new.texte := coalesce(new.texte, '');
  if new.statut = 'publiee' then
    if btrim(new.texte) = '' then
      raise exception 'la charte est vide : rien à publier';
    end if;
    update public.chartes_discipline ch
       set statut = 'remplacee'
     where coalesce(ch.club_id, ch.educateur_id) = coalesce(new.club_id, new.educateur_id)
       and ch.saison = new.saison and ch.statut = 'publiee';
    new.publiee_le  := now();
    new.publiee_par := v_uid;
  else
    new.publiee_le  := null;
    new.publiee_par := null;
  end if;
  new.retiree_le  := null;
  new.retiree_par := null;
  new.cree_par    := v_uid;
  new.created_at  := now();
  new.updated_at  := now();
  new.modifie_par := v_uid;
  return new;
end;
$$;

create trigger chartes_discipline_avant_ajout
  before insert on public.chartes_discipline
  for each row execute function public.chartes_discipline_avant_ajout();

-- Brouillon : texte modifiable, puis publication. Publiée : figée, peut
-- seulement être retirée. Remplacée ou retirée : figée pour de bon.
create or replace function public.chartes_discipline_avant_modif()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  -- Mises à jour faites par la base elle-même (compte supprimé : signature vidée).
  if (new.club_id, new.educateur_id, new.saison, new.version, new.titre, new.texte, new.statut)
     is not distinct from
     (old.club_id, old.educateur_id, old.saison, old.version, old.titre, old.texte, old.statut) then
    return new;
  end if;
  -- Remplacement automatique lors de la publication d'une nouvelle version.
  if pg_trigger_depth() > 1 and old.statut = 'publiee' and new.statut = 'remplacee'
     and (new.club_id, new.educateur_id, new.saison, new.version, new.titre, new.texte)
         is not distinct from (old.club_id, old.educateur_id, old.saison, old.version, old.titre, old.texte) then
    new.updated_at := now();
    return new;
  end if;

  if v_uid is null then
    raise exception 'connexion requise';
  end if;
  if not public.secu_charte_redaction(old.club_id, old.educateur_id) then
    raise exception 'droit insuffisant pour modifier cette charte';
  end if;
  if (new.club_id, new.educateur_id, new.saison, new.version)
     is distinct from (old.club_id, old.educateur_id, old.saison, old.version) then
    raise exception 'le club, la saison et la version d''une charte ne changent pas';
  end if;

  if old.statut = 'brouillon' then
    if new.statut not in ('brouillon', 'publiee') then
      raise exception 'un brouillon se publie ou se supprime';
    end if;
    new.titre := btrim(coalesce(new.titre, ''));
    new.texte := coalesce(new.texte, '');
    if new.statut = 'publiee' then
      if btrim(new.texte) = '' then
        raise exception 'la charte est vide : rien à publier';
      end if;
      update public.chartes_discipline ch
         set statut = 'remplacee'
       where coalesce(ch.club_id, ch.educateur_id) = coalesce(old.club_id, old.educateur_id)
         and ch.saison = old.saison and ch.statut = 'publiee' and ch.id <> old.id;
      new.publiee_le  := now();
      new.publiee_par := v_uid;
    end if;
  elsif old.statut = 'publiee' then
    if (new.titre, new.texte) is distinct from (old.titre, old.texte) then
      raise exception 'charte publiée : crée une nouvelle version pour la modifier';
    end if;
    if new.statut <> 'retiree' then
      raise exception 'une charte publiée peut seulement être retirée';
    end if;
    new.retiree_le  := now();
    new.retiree_par := v_uid;
  else
    raise exception 'charte remplacée ou retirée : elle ne peut plus être modifiée';
  end if;

  new.updated_at  := now();
  new.modifie_par := v_uid;
  return new;
end;
$$;

create trigger chartes_discipline_avant_modif
  before update on public.chartes_discipline
  for each row execute function public.chartes_discipline_avant_modif();

-- ----------------------------------------------------------------------------
-- 2. Validations de la charte
-- ----------------------------------------------------------------------------
create table public.validations_charte (
  id                 uuid primary key default gen_random_uuid(),
  charte_id          uuid not null references public.chartes_discipline(id) on delete cascade,
  equipe_joueur_id   uuid references public.equipe_joueurs(id) on delete set null,
  joueur_id          uuid references public.profiles(id) on delete set null,
  joueur_nom         text not null default '' check (length(joueur_nom) <= 120),
  club_id            uuid references public.profiles(id) on delete cascade,
  club_categorie_id  uuid references public.club_categories(id) on delete set null,
  categorie_cle      text,
  educateur_id       uuid references public.profiles(id) on delete set null,
  saison             text not null,
  version            integer not null,
  qui                text not null check (qui in ('joueur', 'parent', 'papier')),
  portee             text not null check (portee in ('validation', 'lu')),
  joueur_mineur      boolean not null,
  valide_par         uuid references public.profiles(id) on delete set null,
  valide_le          timestamptz not null default now(),
  constraint validations_charte_unique unique (charte_id, equipe_joueur_id, valide_par),
  constraint validations_charte_lu_check check (portee = 'validation' or qui = 'joueur')
);

create unique index validations_charte_papier_uidx
  on public.validations_charte (charte_id, equipe_joueur_id) where qui = 'papier';
create index validations_charte_effectif_idx on public.validations_charte (equipe_joueur_id);
create index validations_charte_club_idx on public.validations_charte (club_id);

comment on table public.validations_charte is
  'Validation d''une version de charte pour un joueur : par lui-même (« lu » s''il est mineur), par un parent, ou « signée sur papier » par l''éducateur. Jamais modifiée.';

create or replace function public.validations_charte_avant_ajout()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_uid uuid := auth.uid();
  ch public.chartes_discipline;
  ctx record;
  v_educ uuid;
  v_mineur boolean;
begin
  if v_uid is null then
    raise exception 'connexion requise';
  end if;
  if new.charte_id is null or new.equipe_joueur_id is null then
    raise exception 'charte et joueur à préciser';
  end if;
  select * into ch from public.chartes_discipline where id = new.charte_id;
  if ch.id is null or ch.statut <> 'publiee' then
    raise exception 'charte introuvable ou plus en vigueur';
  end if;
  select * into ctx from public.evaluation_contexte_joueur(new.equipe_joueur_id);
  if ctx.joueur_nom is null then
    raise exception 'joueur introuvable';
  end if;
  v_educ := coalesce(ctx.educateur_equipe, ctx.educateur_effectif);
  -- coalesce : une valeur vide (joueur sans club, éducateur inconnu) doit refuser.
  if not coalesce((ch.club_id is not null and ctx.club_id = ch.club_id)
                  or (ch.club_id is null and ctx.club_id is null and v_educ = ch.educateur_id), false) then
    raise exception 'cette charte n''est pas celle de l''équipe du joueur';
  end if;

  v_mineur := public.discipline_est_mineur(new.equipe_joueur_id, current_date);
  if new.qui = 'joueur' then
    if not public.discipline_famille_de(new.equipe_joueur_id, 'joueur') then
      raise exception 'seul le joueur peut valider pour lui-même';
    end if;
    new.portee := case when v_mineur then 'lu' else 'validation' end;
  elsif new.qui = 'parent' then
    if not public.discipline_famille_de(new.equipe_joueur_id, 'parent') then
      raise exception 'seul un parent relié au joueur peut valider pour lui';
    end if;
    new.portee := 'validation';
  elsif new.qui = 'papier' then
    if not public.secu_discipline_droit(ctx.club_id, new.equipe_joueur_id, ctx.joueur_id,
                                        v_educ, ctx.categorie_cle, 'saisie') then
      raise exception 'droit insuffisant pour noter une charte signée sur papier';
    end if;
    new.portee := 'validation';
  else
    raise exception 'qui valide : joueur, parent ou papier';
  end if;

  new.joueur_id         := coalesce(ctx.joueur_id,
                             (select ej.joueur_id from public.equipe_joueurs ej where ej.id = new.equipe_joueur_id));
  new.joueur_nom        := ctx.joueur_nom;
  new.club_id           := ctx.club_id;
  new.club_categorie_id := ctx.club_categorie_id;
  new.categorie_cle     := ctx.categorie_cle;
  new.educateur_id      := v_educ;
  new.saison            := ch.saison;
  new.version           := ch.version;
  new.joueur_mineur     := v_mineur;
  new.valide_par        := v_uid;
  new.valide_le         := now();
  return new;
end;
$$;

create trigger validations_charte_avant_ajout
  before insert on public.validations_charte
  for each row execute function public.validations_charte_avant_ajout();

-- ----------------------------------------------------------------------------
-- 3. Écarts internes (vie d'équipe, jamais une sanction officielle)
-- ----------------------------------------------------------------------------
create table public.ecarts_internes (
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
  date_ecart         date not null check (date_ecart >= date '2020-01-01'),
  type_ecart         text not null check (type_ecart in (
                       'retard', 'absence_non_prevenue', 'comportement_coequipier',
                       'comportement_educateur', 'comportement_arbitre_adversaire',
                       'materiel_oublie', 'regles_vie_groupe', 'autre')),
  consequence        text not null check (consequence in (
                       'rappel_oral', 'echange_famille', 'banc_prochain_match',
                       'non_convoque_prochain_match', 'rangement_materiel', 'aucune')),
  statut             text not null default 'actif' check (statut in ('actif', 'annule')),
  annulation_motif   text not null default '' check (length(annulation_motif) <= 300),
  annule_par         uuid references public.profiles(id) on delete set null,
  annule_le          timestamptz,
  cree_par           uuid references public.profiles(id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  modifie_par        uuid references public.profiles(id) on delete set null
);

create index ecarts_internes_effectif_idx on public.ecarts_internes (equipe_joueur_id);
create index ecarts_internes_joueur_idx on public.ecarts_internes (joueur_id);
create index ecarts_internes_club_idx on public.ecarts_internes (club_id, statut);
create index ecarts_internes_educateur_idx on public.ecarts_internes (educateur_id, statut);

comment on table public.ecarts_internes is
  'Écarts internes à la charte (vie d''équipe) : listes fermées, aucun texte libre visible par la famille. Sans lien avec les sanctions officielles. Jamais supprimés : annulés.';

create or replace function public.ecarts_internes_avant_ajout()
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

  if not public.secu_ecart_droit(new.club_id, new.equipe_joueur_id, new.joueur_id,
                                 new.educateur_id, new.categorie_cle, 'saisie') then
    raise exception 'droit insuffisant pour noter un écart sur ce joueur';
  end if;

  new.date_ecart := coalesce(new.date_ecart, current_date);
  if new.date_ecart > current_date then
    raise exception 'la date de l''écart ne peut pas être dans le futur';
  end if;
  new.saison           := public.discipline_saison(new.date_ecart);
  new.statut           := 'actif';
  new.annulation_motif := '';
  new.annule_par       := null;
  new.annule_le        := null;
  new.cree_par         := v_uid;
  new.created_at       := now();
  new.updated_at       := now();
  new.modifie_par      := v_uid;
  return new;
end;
$$;

create trigger ecarts_internes_avant_ajout
  before insert on public.ecarts_internes
  for each row execute function public.ecarts_internes_avant_ajout();

create or replace function public.ecarts_internes_avant_modif()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  -- Mises à jour faites par la base elle-même (lien vidé à une suppression).
  if (new.date_ecart, new.type_ecart, new.consequence, new.statut, new.annulation_motif)
     is not distinct from
     (old.date_ecart, old.type_ecart, old.consequence, old.statut, old.annulation_motif) then
    return new;
  end if;

  if v_uid is null then
    raise exception 'connexion requise';
  end if;
  if old.statut = 'annule' then
    raise exception 'écart annulé : il ne peut plus être modifié';
  end if;
  if not public.secu_ecart_droit(old.club_id, old.equipe_joueur_id, old.joueur_id,
                                 old.educateur_id, old.categorie_cle, 'saisie') then
    raise exception 'droit insuffisant pour modifier cet écart';
  end if;
  if new.date_ecart is distinct from old.date_ecart and new.date_ecart > current_date then
    raise exception 'la date de l''écart ne peut pas être dans le futur';
  end if;
  new.saison := public.discipline_saison(new.date_ecart);

  if new.statut = 'annule' then
    new.annulation_motif := btrim(coalesce(new.annulation_motif, ''));
    new.annule_par := v_uid;
    new.annule_le  := now();
  else
    new.annulation_motif := '';
  end if;
  new.updated_at  := now();
  new.modifie_par := v_uid;
  return new;
end;
$$;

create trigger ecarts_internes_avant_modif
  before update on public.ecarts_internes
  for each row execute function public.ecarts_internes_avant_modif();

-- ----------------------------------------------------------------------------
-- 4. Commentaire du staff (jamais la famille, jamais le staff couvrant)
-- ----------------------------------------------------------------------------
create table public.ecarts_internes_commentaire (
  ecart_id     uuid primary key references public.ecarts_internes(id) on delete cascade,
  commentaire  text not null default '' check (length(commentaire) <= 1000),
  updated_at   timestamptz not null default now(),
  modifie_par  uuid references public.profiles(id) on delete set null
);

comment on table public.ecarts_internes_commentaire is
  'Commentaire interne d''un écart : lu par l''éducateur de la catégorie, le club et le président. Jamais par la famille ni par le reste du staff.';

create or replace function public.ecarts_internes_commentaire_signe()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if auth.uid() is null then
    raise exception 'connexion requise';
  end if;
  new.commentaire := btrim(coalesce(new.commentaire, ''));
  new.updated_at  := now();
  new.modifie_par := auth.uid();
  return new;
end;
$$;

create trigger ecarts_internes_commentaire_signe
  before insert or update on public.ecarts_internes_commentaire
  for each row execute function public.ecarts_internes_commentaire_signe();

-- ----------------------------------------------------------------------------
-- 5. Lectures pour la famille
-- ----------------------------------------------------------------------------

-- 5a. Les chartes en vigueur (saison en cours ou suivante) de chaque joueur
-- dont je suis le joueur ou le parent, et où en est la validation.
--   valide : au moins une validation qui compte (parent, papier, ou joueur
--            majeur). lu_par_joueur : le joueur a cliqué.
create or replace function public.discipline_mes_chartes()
returns table (equipe_joueur_id uuid, joueur_nom text, lien text, joueur_mineur boolean,
               charte_id uuid, club_id uuid, titre text, saison text, version integer,
               publiee_le timestamptz, ma_portee text, valide boolean, lu_par_joueur boolean)
language sql
stable
security definer
set search_path to ''
as $$
  with moi as (
    select auth.uid() as compte where auth.uid() is not null
    union
    select pa.joueur_id from public.parents_acces pa
     where pa.parent_id = auth.uid() and pa.statut = 'accepte' and pa.joueur_id is not null
  ),
  lignes as (
    select ej.id from public.equipe_joueurs ej join moi on moi.compte = ej.joueur_id
    union
    select a.equipe_joueur_id from public.affiliations a join moi on moi.compte = a.joueur_id
     where a.statut = 'accepte' and a.equipe_joueur_id is not null
  ),
  ctx as (
    select l.id, x.club_id, x.joueur_nom,
           coalesce(x.educateur_equipe, x.educateur_effectif) as educ,
           case when public.discipline_famille_de(l.id, 'joueur') then 'joueur' else 'parent' end as lien,
           public.discipline_est_mineur(l.id, current_date) as mineur
      from lignes l
      cross join lateral public.evaluation_contexte_joueur(l.id) x
  )
  select ctx.id, ctx.joueur_nom, ctx.lien, ctx.mineur,
         ch.id, ch.club_id, ch.titre, ch.saison, ch.version, ch.publiee_le,
         (select v.portee from public.validations_charte v
           where v.charte_id = ch.id and v.equipe_joueur_id = ctx.id and v.valide_par = auth.uid()
           limit 1),
         exists (select 1 from public.validations_charte v
                  where v.charte_id = ch.id and v.equipe_joueur_id = ctx.id and v.portee = 'validation'),
         exists (select 1 from public.validations_charte v
                  where v.charte_id = ch.id and v.equipe_joueur_id = ctx.id and v.qui = 'joueur')
    from ctx
    join public.chartes_discipline ch
      on ch.statut = 'publiee'
     and ch.saison >= public.discipline_saison(current_date)
     and ((ch.club_id is not null and ch.club_id = ctx.club_id)
          or (ch.club_id is null and ctx.club_id is null and ch.educateur_id = ctx.educ))
   order by ctx.joueur_nom, ch.saison
$$;

-- 5b. Les écarts actifs de mes joueurs (moi ou mes enfants) : date, type,
-- conséquence. Ni commentaire, ni auteur, ni écart annulé.
create or replace function public.discipline_mes_ecarts()
returns table (ecart_id uuid, equipe_joueur_id uuid, joueur_nom text, date_ecart date,
               type_ecart text, consequence text, saison text)
language sql
stable
security definer
set search_path to ''
as $$
  with moi as (
    select auth.uid() as compte where auth.uid() is not null
    union
    select pa.joueur_id from public.parents_acces pa
     where pa.parent_id = auth.uid() and pa.statut = 'accepte' and pa.joueur_id is not null
  ),
  lignes as (
    select ej.id from public.equipe_joueurs ej join moi on moi.compte = ej.joueur_id
    union
    select a.equipe_joueur_id from public.affiliations a join moi on moi.compte = a.joueur_id
     where a.statut in ('accepte', 'archive') and a.equipe_joueur_id is not null
  )
  select e.id, e.equipe_joueur_id, e.joueur_nom, e.date_ecart, e.type_ecart, e.consequence, e.saison
    from public.ecarts_internes e
   where e.statut = 'actif'
     and (e.equipe_joueur_id in (select id from lignes)
          or e.joueur_id in (select compte from moi))
   order by e.date_ecart desc, e.created_at desc
$$;

-- ----------------------------------------------------------------------------
-- Droits d'exécution des fonctions
-- ----------------------------------------------------------------------------
revoke all on function public.secu_charte_redaction(uuid, uuid) from public, anon;
revoke all on function public.secu_charte_lecture(uuid, uuid) from public, anon;
revoke all on function public.discipline_famille_de(uuid, text) from public, anon, authenticated;
revoke all on function public.discipline_est_mineur(uuid, date) from public, anon, authenticated;
revoke all on function public.secu_ecart_droit(uuid, uuid, uuid, uuid, text, text) from public, anon;
revoke all on function public.chartes_discipline_avant_ajout() from public, anon, authenticated;
revoke all on function public.chartes_discipline_avant_modif() from public, anon, authenticated;
revoke all on function public.validations_charte_avant_ajout() from public, anon, authenticated;
revoke all on function public.ecarts_internes_avant_ajout() from public, anon, authenticated;
revoke all on function public.ecarts_internes_avant_modif() from public, anon, authenticated;
revoke all on function public.ecarts_internes_commentaire_signe() from public, anon, authenticated;
revoke all on function public.discipline_mes_chartes() from public, anon;
revoke all on function public.discipline_mes_ecarts() from public, anon;

grant execute on function public.secu_charte_redaction(uuid, uuid) to authenticated;
grant execute on function public.secu_charte_lecture(uuid, uuid) to authenticated;
grant execute on function public.secu_ecart_droit(uuid, uuid, uuid, uuid, text, text) to authenticated;
grant execute on function public.discipline_mes_chartes() to authenticated;
grant execute on function public.discipline_mes_ecarts() to authenticated;

-- ----------------------------------------------------------------------------
-- Règles (RLS) et droits de table
-- ----------------------------------------------------------------------------
alter table public.chartes_discipline enable row level security;
alter table public.validations_charte enable row level security;
alter table public.ecarts_internes enable row level security;
alter table public.ecarts_internes_commentaire enable row level security;

-- Chartes : brouillons pour ceux qui écrivent seulement.
create policy cd_lecture on public.chartes_discipline
  for select to authenticated
  using (public.secu_charte_redaction(club_id, educateur_id)
         or (statut <> 'brouillon' and public.secu_charte_lecture(club_id, educateur_id)));

create policy cd_ajout on public.chartes_discipline
  for insert to authenticated
  with check (public.secu_charte_redaction(club_id, educateur_id));

create policy cd_modif on public.chartes_discipline
  for update to authenticated
  using (public.secu_charte_redaction(club_id, educateur_id))
  with check (public.secu_charte_redaction(club_id, educateur_id));

create policy cd_suppression on public.chartes_discipline
  for delete to authenticated
  using (statut = 'brouillon' and public.secu_charte_redaction(club_id, educateur_id));

-- Validations : celui qui a validé, ceux qui gèrent le joueur (éducateur de la
-- catégorie, club et président, staff couvrant, éducateur sans club), le
-- joueur et ses parents. Jamais modifiées ni supprimées.
create policy vc_lecture on public.validations_charte
  for select to authenticated
  using (valide_par = auth.uid()
         or public.secu_discipline_droit(club_id, equipe_joueur_id, joueur_id, educateur_id, categorie_cle, 'gestion')
         or public.secu_est_le_joueur(equipe_joueur_id, joueur_id)
         or public.secu_est_parent_du_joueur(equipe_joueur_id, joueur_id));

create policy vc_ajout on public.validations_charte
  for insert to authenticated
  with check (valide_par = auth.uid());

-- Écarts : la famille ne lit pas la table (elle passe par discipline_mes_ecarts).
create policy ei_lecture on public.ecarts_internes
  for select to authenticated
  using (public.secu_ecart_droit(club_id, equipe_joueur_id, joueur_id, educateur_id, categorie_cle, 'lecture'));

create policy ei_ajout on public.ecarts_internes
  for insert to authenticated
  with check (public.secu_ecart_droit(club_id, equipe_joueur_id, joueur_id, educateur_id, categorie_cle, 'saisie'));

create policy ei_modif on public.ecarts_internes
  for update to authenticated
  using (public.secu_ecart_droit(club_id, equipe_joueur_id, joueur_id, educateur_id, categorie_cle, 'saisie'))
  with check (public.secu_ecart_droit(club_id, equipe_joueur_id, joueur_id, educateur_id, categorie_cle, 'saisie'));

create policy eic_lecture on public.ecarts_internes_commentaire
  for select to authenticated
  using (exists (select 1 from public.ecarts_internes e
                 where e.id = ecart_id
                   and public.secu_ecart_droit(e.club_id, e.equipe_joueur_id, e.joueur_id,
                                               e.educateur_id, e.categorie_cle, 'commentaire')));

create policy eic_ajout on public.ecarts_internes_commentaire
  for insert to authenticated
  with check (exists (select 1 from public.ecarts_internes e
                      where e.id = ecart_id and e.statut = 'actif'
                        and public.secu_ecart_droit(e.club_id, e.equipe_joueur_id, e.joueur_id,
                                                    e.educateur_id, e.categorie_cle, 'saisie')));

create policy eic_modif on public.ecarts_internes_commentaire
  for update to authenticated
  using (exists (select 1 from public.ecarts_internes e
                 where e.id = ecart_id and e.statut = 'actif'
                   and public.secu_ecart_droit(e.club_id, e.equipe_joueur_id, e.joueur_id,
                                               e.educateur_id, e.categorie_cle, 'saisie')))
  with check (exists (select 1 from public.ecarts_internes e
                      where e.id = ecart_id and e.statut = 'actif'
                        and public.secu_ecart_droit(e.club_id, e.equipe_joueur_id, e.joueur_id,
                                                    e.educateur_id, e.categorie_cle, 'saisie')));

revoke all on table public.chartes_discipline from public, anon, authenticated;
revoke all on table public.validations_charte from public, anon, authenticated;
revoke all on table public.ecarts_internes from public, anon, authenticated;
revoke all on table public.ecarts_internes_commentaire from public, anon, authenticated;

grant select, delete on table public.chartes_discipline to authenticated;
grant insert (club_id, saison, titre, texte, statut) on table public.chartes_discipline to authenticated;
grant update (titre, texte, statut) on table public.chartes_discipline to authenticated;

grant select on table public.validations_charte to authenticated;
grant insert (charte_id, equipe_joueur_id, qui) on table public.validations_charte to authenticated;

grant select on table public.ecarts_internes to authenticated;
grant insert (equipe_joueur_id, date_ecart, type_ecart, consequence) on table public.ecarts_internes to authenticated;
grant update (date_ecart, type_ecart, consequence, statut, annulation_motif) on table public.ecarts_internes to authenticated;

grant select on table public.ecarts_internes_commentaire to authenticated;
grant insert (ecart_id, commentaire) on table public.ecarts_internes_commentaire to authenticated;
grant update (commentaire) on table public.ecarts_internes_commentaire to authenticated;

grant all on table public.chartes_discipline to service_role;
grant all on table public.validations_charte to service_role;
grant all on table public.ecarts_internes to service_role;
grant all on table public.ecarts_internes_commentaire to service_role;

commit;
