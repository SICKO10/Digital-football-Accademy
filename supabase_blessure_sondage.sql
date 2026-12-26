-- =====================================================================
-- Blessure déclarée dans le sondage, reliée à Santé (bloc 1)
-- PLAN-blessure-sondage.md · 2026-12-26
--
-- Ce que fait ce fichier :
--   1. Ajoute à `blessures` : declaration_id (relie les copies d'une même
--      blessure dans les équipes du joueur), origine, lien vers la réponse
--      au sondage, reprise_vue_le (bouton « Pas encore »).
--   2. Un garde-fou : ces colonnes ne peuvent être choisies que par les
--      fonctions ci-dessous (impossible de relier sa ligne à la blessure
--      d'un autre joueur).
--   3. Le sondage de catégorie accepte la réponse « blesse ».
--   4. Fonctions : declarer_blessure, modifier_blessure, supprimer_blessure,
--      cloturer_blessure (toutes les copies d'un coup), réservées aux
--      comptes connectés.
--   5. joueur_maj_date_retour s'applique à toutes les copies.
--   6. Les bilans médicaux (recrutement) comptent une blessure une seule
--      fois, même si elle existe dans deux équipes. Répare au passage le
--      détail du bilan, qui plantait toujours (nom de colonne ambigu).
--
-- Ne touche pas : parent_lit_blessures, joueur_lit_blessures,
-- educateur_gere_blessures, joueur_declare_blessure (encore utilisée par
-- l'écran Santé joueur actuel, à retirer quand l'écran passera par
-- declarer_blessure).
--
-- Tout le fichier s'exécute en une seule fois : en cas d'erreur, rien
-- n'est appliqué.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Nouvelles colonnes
-- ---------------------------------------------------------------------
alter table public.blessures
  add column if not exists declaration_id     uuid,
  add column if not exists origine            text,
  add column if not exists origine_reponse_id uuid,
  add column if not exists origine_table      text,
  add column if not exists reprise_vue_le     timestamptz;

-- Anciennes blessures : chacune est sa propre déclaration, créée par
-- l'éducateur (on ne peut pas savoir mieux ; le joueur ne pourra donc pas
-- les corriger, ce qui est le choix prudent).
update public.blessures set declaration_id = id where declaration_id is null;
update public.blessures set origine = 'educateur' where origine is null;

alter table public.blessures
  alter column declaration_id set not null,
  alter column origine set not null;

alter table public.blessures
  drop constraint if exists blessures_origine_check,
  add constraint blessures_origine_check
    check (origine in ('educateur', 'joueur', 'sondage')),
  drop constraint if exists blessures_origine_table_check,
  add constraint blessures_origine_table_check
    check (origine_table is null or origine_table in ('disponibilites', 'disponibilites_categorie')),
  drop constraint if exists blessures_origine_reponse_coherente,
  add constraint blessures_origine_reponse_coherente
    check ((origine_reponse_id is null) = (origine_table is null));

create index if not exists blessures_declaration_id_idx on public.blessures (declaration_id);

-- ---------------------------------------------------------------------
-- 2. Garde-fou sur les colonnes de liaison
--    Hors des fonctions ci-dessous (repère df.blessure_fonction), un
--    compte connecté ne choisit ni declaration_id, ni origine, ni le lien
--    vers le sondage. L'écran Santé éducateur actuel continue de marcher :
--    sa blessure devient sa propre déclaration, origine « educateur ».
-- ---------------------------------------------------------------------
create or replace function public.blessures_garde_liaison()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_via_fonction boolean := coalesce(current_setting('df.blessure_fonction', true), '') = 'on';
begin
  if tg_op = 'INSERT' then
    if not v_via_fonction and auth.uid() is not null then
      new.declaration_id     := new.id;
      new.origine            := case when auth.uid() = new.educateur_id then 'educateur' else 'joueur' end;
      new.origine_reponse_id := null;
      new.origine_table      := null;
    end if;
    new.declaration_id := coalesce(new.declaration_id, new.id);
    new.origine        := coalesce(new.origine, 'educateur');
    return new;
  end if;

  -- UPDATE
  if not v_via_fonction and auth.uid() is not null and (
       new.declaration_id     is distinct from old.declaration_id
    or new.origine            is distinct from old.origine
    or new.origine_reponse_id is distinct from old.origine_reponse_id
    or new.origine_table      is distinct from old.origine_table
  ) then
    raise exception 'Ces informations de la blessure ne se modifient pas directement.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke execute on function public.blessures_garde_liaison() from public, anon, authenticated;

drop trigger if exists blessures_garde_liaison on public.blessures;
create trigger blessures_garde_liaison
  before insert or update on public.blessures
  for each row execute function public.blessures_garde_liaison();

-- ---------------------------------------------------------------------
-- 3. Sondage de catégorie : la réponse « blesse » devient possible
-- ---------------------------------------------------------------------
alter table public.disponibilites_categorie
  drop constraint if exists disponibilites_categorie_statut_check,
  add constraint disponibilites_categorie_statut_check
    check (statut in ('present', 'absent', 'blesse'));

-- ---------------------------------------------------------------------
-- 4a. Contrôle d'accès commun (interne, non appelable depuis l'appli)
--     o_role = 'educateur' : l'appelant est l'éducateur d'une des copies
--     o_role = 'joueur'    : l'appelant est le joueur, et la blessure a
--                            été déclarée par lui (Santé ou sondage)
--     o_joueur             : le joueur concerné (sert à ne jamais agir
--                            sur les lignes d'un autre joueur)
-- ---------------------------------------------------------------------
create or replace function public._blessure_acces(p_declaration_id uuid, out o_role text, out o_joueur uuid)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or p_declaration_id is null then
    return;
  end if;

  select 'educateur', ej.joueur_id into o_role, o_joueur
  from blessures b
  join equipe_joueurs ej on ej.id = b.equipe_joueur_id
  where b.declaration_id = p_declaration_id
    and b.educateur_id = auth.uid()
  limit 1;
  if found then
    return;
  end if;

  select 'joueur', auth.uid() into o_role, o_joueur
  from blessures b
  join affiliations a
    on a.equipe_joueur_id = b.equipe_joueur_id
   and a.joueur_id = auth.uid()
   and a.statut = 'accepte'
  where b.declaration_id = p_declaration_id
    and b.origine in ('joueur', 'sondage')
  limit 1;
end;
$$;

revoke execute on function public._blessure_acces(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 4b. declarer_blessure : le joueur déclare, une copie par équipe
--     Renvoie : declaration_id (null si rien créé), copies_creees,
--     equipes_deja_signalees, equipes_total.
--     equipes_total = 0 : le joueur n'est dans aucune équipe.
--     copies_creees = 0 et equipes_deja_signalees > 0 : « déjà signalée ».
-- ---------------------------------------------------------------------
create or replace function public.declarer_blessure(
  p_zone         text,
  p_gravite      text default 'legere',
  p_origine      text default 'sondage',
  p_reponse_id   uuid default null,
  p_reponse_table text default null,
  p_type         text default null,
  p_date_debut   date default null,
  p_notes        text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid       uuid := auth.uid();
  v_aujourdhui date := (now() at time zone 'Europe/Paris')::date;
  v_zone      text := nullif(btrim(coalesce(p_zone, '')), '');
  v_type      text := coalesce(nullif(btrim(coalesce(p_type, '')), ''), 'À préciser');
  v_notes     text := nullif(btrim(coalesce(p_notes, '')), '');
  v_gravite   text := coalesce(nullif(p_gravite, ''), 'legere');
  v_debut     date := coalesce(p_date_debut, (now() at time zone 'Europe/Paris')::date);
  v_saison    text;
  v_decl      uuid := gen_random_uuid();
  v_total     int := 0;
  v_deja      int := 0;
  v_crees     int := 0;
  r           record;
begin
  if v_uid is null then
    raise exception 'Connexion requise.' using errcode = '42501';
  end if;

  -- Deux clics rapides ne créent pas deux blessures
  perform pg_advisory_xact_lock(hashtext('declarer_blessure:' || v_uid::text));

  if p_origine is null or p_origine not in ('joueur', 'sondage') then
    raise exception 'Origine invalide.' using errcode = '22023';
  end if;
  if v_gravite not in ('legere', 'moderee', 'grave') then
    raise exception 'Gravité invalide.' using errcode = '22023';
  end if;
  if p_origine = 'sondage' and v_zone is null then
    raise exception 'Choisis la zone de la blessure.' using errcode = '22023';
  end if;
  if length(coalesce(v_zone, '')) > 60 or length(v_type) > 120 or length(coalesce(v_notes, '')) > 2000 then
    raise exception 'Texte trop long.' using errcode = '22023';
  end if;
  if v_debut > v_aujourdhui or v_debut < v_aujourdhui - 365 then
    raise exception 'Date de début invalide.' using errcode = '22023';
  end if;

  -- Lien vers la réponse au sondage : elle doit être celle du joueur,
  -- et dire « blessé ».
  if (p_reponse_id is null) <> (p_reponse_table is null) then
    raise exception 'Réponse au sondage incomplète.' using errcode = '22023';
  end if;
  if p_reponse_id is not null then
    if p_origine <> 'sondage' then
      raise exception 'Origine invalide.' using errcode = '22023';
    end if;
    if p_reponse_table = 'disponibilites' then
      if not exists (select 1 from disponibilites d
                     where d.id = p_reponse_id and d.joueur_id = v_uid and d.statut = 'blesse') then
        raise exception 'Réponse au sondage introuvable.' using errcode = '42501';
      end if;
    elsif p_reponse_table = 'disponibilites_categorie' then
      if not exists (select 1 from disponibilites_categorie d
                     where d.id = p_reponse_id and d.joueur_id = v_uid and d.statut = 'blesse') then
        raise exception 'Réponse au sondage introuvable.' using errcode = '42501';
      end if;
    else
      raise exception 'Réponse au sondage invalide.' using errcode = '22023';
    end if;
  end if;

  -- Même règle que l'appli (saison.js) : à partir de juillet, nouvelle saison
  v_saison := case when extract(month from v_debut) >= 7
                   then extract(year from v_debut)::int || '-' || (extract(year from v_debut)::int + 1)
                   else (extract(year from v_debut)::int - 1) || '-' || extract(year from v_debut)::int end;

  perform set_config('df.blessure_fonction', 'on', true);

  for r in
    select distinct a.equipe_joueur_id, a.educateur_id
    from affiliations a
    join equipe_joueurs ej on ej.id = a.equipe_joueur_id
    where a.joueur_id = v_uid
      and a.statut = 'accepte'
      and a.educateur_id is not null
      and (a.date_fin is null or a.date_fin > now())
      and ej.educateur_id = a.educateur_id
  loop
    v_total := v_total + 1;
    if v_zone is not null and exists (
         select 1 from blessures b
         where b.equipe_joueur_id = r.equipe_joueur_id
           and b.zone_corps = v_zone
           and b.statut <> 'gueri') then
      v_deja := v_deja + 1;
      continue;
    end if;

    insert into blessures (
      equipe_joueur_id, educateur_id, saison, type_blessure, zone_corps, gravite,
      date_debut, statut, notes, declaration_id, origine, origine_reponse_id, origine_table
    ) values (
      r.equipe_joueur_id, r.educateur_id, v_saison, v_type, v_zone, v_gravite,
      v_debut, 'en_cours', v_notes, v_decl, p_origine, p_reponse_id, p_reponse_table
    );
    v_crees := v_crees + 1;
  end loop;

  perform set_config('df.blessure_fonction', 'off', true);

  return jsonb_build_object(
    'declaration_id',         case when v_crees > 0 then v_decl end,
    'copies_creees',          v_crees,
    'equipes_deja_signalees', v_deja,
    'equipes_total',          v_total
  );
end;
$$;

-- ---------------------------------------------------------------------
-- 4c. modifier_blessure : corrige toutes les copies
--     p_champs : objet JSON avec seulement les champs à changer.
--     Joueur    : zone_corps, gravite, type_blessure, date_debut,
--                 date_retour_estimee
--     Éducateur : les mêmes, plus statut, date_retour_effective, notes
--     Renvoie le nombre de copies modifiées.
-- ---------------------------------------------------------------------
create or replace function public.modifier_blessure(p_declaration_id uuid, p_champs jsonb)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role    text;
  v_joueur  uuid;
  v_permis  text[];
  v_cle     text;
  v_nb      int;
begin
  select o_role, o_joueur into v_role, v_joueur from _blessure_acces(p_declaration_id);
  if v_role is null then
    raise exception 'Blessure introuvable ou accès refusé.' using errcode = '42501';
  end if;
  if p_champs is null or jsonb_typeof(p_champs) <> 'object' or p_champs = '{}'::jsonb then
    raise exception 'Aucune modification.' using errcode = '22023';
  end if;

  v_permis := case when v_role = 'educateur'
    then array['zone_corps','gravite','type_blessure','date_debut','date_retour_estimee','statut','date_retour_effective','notes']
    else array['zone_corps','gravite','type_blessure','date_debut','date_retour_estimee'] end;

  for v_cle in select jsonb_object_keys(p_champs) loop
    if not (v_cle = any (v_permis)) then
      raise exception 'Champ non modifiable : %', v_cle using errcode = '42501';
    end if;
  end loop;

  if length(coalesce(p_champs->>'zone_corps', '')) > 60
     or length(coalesce(p_champs->>'type_blessure', '')) > 120
     or length(coalesce(p_champs->>'notes', '')) > 2000 then
    raise exception 'Texte trop long.' using errcode = '22023';
  end if;
  if p_champs ? 'type_blessure' and nullif(btrim(coalesce(p_champs->>'type_blessure', '')), '') is null then
    raise exception 'Le type de blessure ne peut pas être vide.' using errcode = '22023';
  end if;

  update blessures b set
    zone_corps            = case when p_champs ? 'zone_corps'            then nullif(btrim(coalesce(p_champs->>'zone_corps', '')), '') else b.zone_corps end,
    gravite               = case when p_champs ? 'gravite'               then p_champs->>'gravite' else b.gravite end,
    type_blessure         = case when p_champs ? 'type_blessure'         then btrim(p_champs->>'type_blessure') else b.type_blessure end,
    date_debut            = case when p_champs ? 'date_debut'            then (p_champs->>'date_debut')::date else b.date_debut end,
    date_retour_estimee   = case when p_champs ? 'date_retour_estimee'   then nullif(p_champs->>'date_retour_estimee', '')::date else b.date_retour_estimee end,
    statut                = case when p_champs ? 'statut'                then p_champs->>'statut' else b.statut end,
    date_retour_effective = case when p_champs ? 'date_retour_effective' then nullif(p_champs->>'date_retour_effective', '')::date else b.date_retour_effective end,
    notes                 = case when p_champs ? 'notes'                 then nullif(btrim(coalesce(p_champs->>'notes', '')), '') else b.notes end,
    updated_at            = now()
  where b.declaration_id = p_declaration_id
    and exists (select 1 from equipe_joueurs ej
                where ej.id = b.equipe_joueur_id and ej.joueur_id is not distinct from v_joueur);
  get diagnostics v_nb = row_count;
  return v_nb;
end;
$$;

-- ---------------------------------------------------------------------
-- 4d. supprimer_blessure : supprime toutes les copies
--     Le joueur ne peut pas supprimer si un éducateur a déjà ajouté un
--     suivi médical ou des étapes de rééducation (il lui demande).
--     Renvoie le nombre de copies supprimées.
-- ---------------------------------------------------------------------
create or replace function public.supprimer_blessure(p_declaration_id uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role   text;
  v_joueur uuid;
  v_nb     int;
begin
  select o_role, o_joueur into v_role, v_joueur from _blessure_acces(p_declaration_id);
  if v_role is null then
    raise exception 'Blessure introuvable ou accès refusé.' using errcode = '42501';
  end if;

  if v_role = 'joueur' and exists (
       select 1 from blessures b
       where b.declaration_id = p_declaration_id
         and (exists (select 1 from suivi_medical s where s.blessure_id = b.id)
              or exists (select 1 from reeducation_etapes e where e.blessure_id = b.id))) then
    raise exception 'Ton éducateur a déjà commencé un suivi sur cette blessure : demande-lui de la supprimer.'
      using errcode = '42501';
  end if;

  delete from blessures b
  where b.declaration_id = p_declaration_id
    and exists (select 1 from equipe_joueurs ej
                where ej.id = b.equipe_joueur_id and ej.joueur_id is not distinct from v_joueur);
  get diagnostics v_nb = row_count;
  return v_nb;
end;
$$;

-- ---------------------------------------------------------------------
-- 4e. cloturer_blessure : passe toutes les copies en « guéri »
--     Date de retour : celle donnée, sinon aujourd'hui.
--     Renvoie le nombre de copies clôturées.
-- ---------------------------------------------------------------------
create or replace function public.cloturer_blessure(p_declaration_id uuid, p_date_retour date default null)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role   text;
  v_joueur uuid;
  v_date   date := coalesce(p_date_retour, (now() at time zone 'Europe/Paris')::date);
  v_nb     int;
begin
  select o_role, o_joueur into v_role, v_joueur from _blessure_acces(p_declaration_id);
  if v_role is null then
    raise exception 'Blessure introuvable ou accès refusé.' using errcode = '42501';
  end if;
  if v_date > (now() at time zone 'Europe/Paris')::date + 1 then
    raise exception 'La date de retour ne peut pas être dans le futur.' using errcode = '22023';
  end if;

  update blessures b set
    statut                = 'gueri',
    date_retour_effective = v_date,
    updated_at            = now()
  where b.declaration_id = p_declaration_id
    and b.statut <> 'gueri'
    and exists (select 1 from equipe_joueurs ej
                where ej.id = b.equipe_joueur_id and ej.joueur_id is not distinct from v_joueur);
  get diagnostics v_nb = row_count;
  return v_nb;
end;
$$;

-- ---------------------------------------------------------------------
-- 5. joueur_maj_date_retour : même règle qu'avant (le joueur indique sa
--    date de retour estimée), mais sur toutes les copies.
-- ---------------------------------------------------------------------
create or replace function public.joueur_maj_date_retour(p_blessure_id uuid, p_date date)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update blessures b set date_retour_estimee = p_date, updated_at = now()
  where b.declaration_id = (select x.declaration_id from blessures x where x.id = p_blessure_id)
    and exists (
      select 1 from affiliations a
      where a.equipe_joueur_id = b.equipe_joueur_id and a.joueur_id = auth.uid() and a.statut = 'accepte'
    );
end;
$$;

-- ---------------------------------------------------------------------
-- 6. Bilans médicaux (recrutement) : une blessure compte une seule fois
--    Vérifications d'accès inchangées.
-- ---------------------------------------------------------------------
create or replace function public.bilan_medical_resume(p_joueur_id uuid, p_saison text)
returns table(nb_blessures integer, jours_indisponibilite integer, nb_graves integer)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and plan in ('educateur', 'club')) then
    return;
  end if;
  if not exists (select 1 from profil_recrutement where joueur_id = p_joueur_id and partage_bilan_medical = true) then
    return;
  end if;

  return query
  select
    count(*)::int,
    coalesce(sum(greatest(coalesce(u.date_retour_effective, current_date) - u.date_debut, 0)), 0)::int,
    count(*) filter (where u.gravite = 'grave')::int
  from (
    select distinct on (b.declaration_id) b.date_debut, b.date_retour_effective, b.gravite
    from blessures b
    join equipe_joueurs ej on ej.id = b.equipe_joueur_id
    where ej.joueur_id = p_joueur_id and b.saison = p_saison
    order by b.declaration_id, b.updated_at desc
  ) u;
end;
$$;

create or replace function public.bilan_medical_detail(p_joueur_id uuid)
returns table(type_blessure text, zone_corps text, gravite text, date_debut date, date_retour_effective date, statut text)
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Colonnes préfixées par « d. » : sans préfixe, « statut » se confond
  -- avec la colonne de sortie du même nom et la fonction plantait toujours
  -- (erreur 42702 constatée en production le 2026-12-26).
  if not exists (
    select 1 from demandes_bilan_medical d
    where d.recruteur_id = auth.uid() and d.joueur_id = p_joueur_id and d.statut = 'acceptee'
  ) then
    return;
  end if;
  if not exists (select 1 from profil_recrutement where joueur_id = p_joueur_id and partage_bilan_medical = true) then
    return;
  end if;

  return query
  select u.type_blessure, u.zone_corps, u.gravite, u.date_debut, u.date_retour_effective, u.statut
  from (
    select distinct on (b.declaration_id)
      b.type_blessure, b.zone_corps, b.gravite, b.date_debut, b.date_retour_effective, b.statut
    from blessures b
    join equipe_joueurs ej on ej.id = b.equipe_joueur_id
    where ej.joueur_id = p_joueur_id
    order by b.declaration_id, b.updated_at desc
  ) u
  order by u.date_debut desc;
end;
$$;

-- ---------------------------------------------------------------------
-- 7. Droits : comptes connectés seulement
-- ---------------------------------------------------------------------
revoke execute on function public.declarer_blessure(text, text, text, uuid, text, text, date, text) from public, anon;
revoke execute on function public.modifier_blessure(uuid, jsonb)                                 from public, anon;
revoke execute on function public.supprimer_blessure(uuid)                                       from public, anon;
revoke execute on function public.cloturer_blessure(uuid, date)                                  from public, anon;
revoke execute on function public.joueur_maj_date_retour(uuid, date)                             from public, anon;

grant execute on function public.declarer_blessure(text, text, text, uuid, text, text, date, text) to authenticated;
grant execute on function public.modifier_blessure(uuid, jsonb)                                 to authenticated;
grant execute on function public.supprimer_blessure(uuid)                                       to authenticated;
grant execute on function public.cloturer_blessure(uuid, date)                                  to authenticated;
grant execute on function public.joueur_maj_date_retour(uuid, date)                             to authenticated;

commit;
