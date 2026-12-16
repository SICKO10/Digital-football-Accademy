-- Espace sponsor, étape 1 — BLOC 2 : comptes sponsors et invitations (9 fonctions).
--
-- PRÉREQUIS : bloc 1 appliqué (supabase_espace_sponsor_etape1_bloc1_schema.sql).
-- Source : PLAN-espace-sponsor-etape1.md, sections 4 et 5.
--
-- Effets : uniquement des CRÉATIONS de fonctions. Aucune table, aucune
-- colonne, aucune donnée, aucune policy n'est modifiée.
--
--   Côté sponsor (compte entreprise)
--     sponsor_secteur_regle(secteur)          ok / validation / refuse / inconnu
--     sponsor_compte_actif_id()               compte « actif » de l'appelant, sinon null
--     creer_compte_sponsor(...)               crée l'entreprise + l'appelant comme gérant
--     mon_compte_sponsor()                    lit son propre compte (même en attente)
--     apercu_invitation_sponsor(jeton)        voir une invitation sans la consommer
--     accepter_invitation_sponsor(jeton)      rattacher la fiche du club à son compte
--
--   Côté club (mêmes droits que l'écran Sponsors : sponsors_peut_acceder)
--     creer_invitation_sponsor(fiche, email)  nouveau lien 14 jours (l'ancien est annulé)
--     etats_acces_sponsors(club)              un état par fiche : aucun / invite / invitation_expiree / rattache
--     retirer_acces_sponsor(fiche)            détache le compte et annule les liens
--
-- Erreurs : le message est un CODE stable (ex. SECTEUR_REFUSE), lu par l'écran ;
-- l'explication en français est dans « detail ».
--
-- Toutes les fonctions : search_path vide, marqueur
-- « digital-football:espace-sponsor-etape1 », exécution retirée à public et
-- anon (les droits par défaut du schéma public la donnent à anon), accordée à
-- authenticated. Toutes sauf sponsor_secteur_regle sont SECURITY DEFINER
-- (sponsor_secteur_regle ne lit aucune table : elle n'en a pas besoin).
--
-- Garde-fous : une seule transaction. Contrôles d'entrée (bloc 1 en place,
-- aucune fonction du même nom) et de sortie (droits, champs renvoyés). Si un
-- contrôle échoue, rien n'est créé (message « ARRÊT : … »).
--
-- NE PAS EXÉCUTER SANS VALIDATION EXPLICITE.

begin;

set local check_function_bodies = on;

-- ─────────────────────────────────────────────────────────────────────────
-- 0. Contrôles d'entrée.
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_f text;
begin
  -- Bloc 1 appliqué.
  if to_regclass('public.comptes_sponsors') is null
     or to_regclass('public.sponsor_membres_compte') is null
     or to_regclass('public.sponsor_invitations') is null
     or coalesce(obj_description('public.comptes_sponsors'::regclass, 'pg_class'), '')
          not like 'digital-football:espace-sponsor-etape1%' then
    raise exception 'ARRÊT : les tables du bloc 1 sont absentes. Lancer d''abord le bloc 1. Rien n''a été modifié.';
  end if;
  if (select count(*) from information_schema.columns
      where table_schema = 'public' and table_name = 'sponsors'
        and column_name in ('compte_sponsor_id','contrat_confirme_le','contrat_version')) <> 3 then
    raise exception 'ARRÊT : les colonnes du bloc 1 sont absentes de sponsors. Rien n''a été modifié.';
  end if;
  if not exists (select 1 from pg_trigger where tgrelid = 'public.sponsors'::regclass
                 and tgname = 'sponsors_contrat_version' and tgenabled = 'O') then
    raise exception 'ARRÊT : le déclencheur de version du bloc 1 est absent. Rien n''a été modifié.';
  end if;

  -- Fonctions réutilisées.
  if to_regprocedure('public.sponsors_peut_acceder(uuid, boolean)') is null then
    raise exception 'ARRÊT : sponsors_peut_acceder absente. Rien n''a été modifié.';
  end if;
  if to_regprocedure('public.outil_ferme(text[], text[])') is null then
    raise exception 'ARRÊT : outil_ferme absente. Rien n''a été modifié.';
  end if;
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'profiles' and column_name = 'club')
     or not exists (select 1 from information_schema.columns
                    where table_schema = 'public' and table_name = 'profiles' and column_name = 'avatar_url') then
    raise exception 'ARRÊT : colonnes profiles.club ou profiles.avatar_url absentes. Rien n''a été modifié.';
  end if;

  -- Aucune fonction du même nom (quelle que soit sa signature).
  for v_f in
    select p.oid::regprocedure::text
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('sponsor_secteur_regle','sponsor_compte_actif_id','creer_compte_sponsor',
                        'mon_compte_sponsor','creer_invitation_sponsor','etats_acces_sponsors',
                        'retirer_acces_sponsor','apercu_invitation_sponsor','accepter_invitation_sponsor')
  loop
    raise exception 'ARRÊT : la fonction % existe déjà (script déjà lancé ?). Rien n''a été modifié.', v_f;
  end loop;
end $$;

-- ─────────────────────────────────────────────────────────────────────────
-- 1. Règle des secteurs (D10). La base fait foi ; l'écran en a une copie.
--    ok         : compte ouvert tout de suite
--    validation : compte ouvert « en attente de validation » (alcool, jeux d'argent)
--    refuse     : aucun compte (tabac, cigarette électronique)
--    inconnu    : valeur hors liste
-- ─────────────────────────────────────────────────────────────────────────
create function public.sponsor_secteur_regle(p_secteur text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_secteur in ('restauration','commerce_detail','equipement_sportif','sante_bien_etre',
                       'automobile','immobilier_btp','banque_assurance','numerique_telecoms',
                       'services_entreprises','energie','agriculture_alimentation','autre') then 'ok'
    when p_secteur in ('alcool','jeux_argent') then 'validation'
    when p_secteur = 'tabac' then 'refuse'
    else 'inconnu'
  end
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- 2. Compte actif de l'appelant (null si aucun, en attente ou refusé).
-- ─────────────────────────────────────────────────────────────────────────
create function public.sponsor_compte_actif_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.compte_id
  from public.sponsor_membres_compte m
  join public.comptes_sponsors c on c.id = m.compte_id
  where auth.uid() is not null
    and m.user_id = auth.uid()
    and c.statut = 'actif'
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- 3. Création du compte entreprise.
--    Appelée par l'écran juste après l'inscription, ou à la première
--    connexion si l'e-mail devait d'abord être confirmé. Si l'appelant a déjà
--    un compte, elle le renvoie tel quel sans rien modifier (deja_existant =
--    true) : un double appel ne crée jamais deux comptes.
-- ─────────────────────────────────────────────────────────────────────────
create function public.creer_compte_sponsor(
  p_raison_sociale    text,
  p_siret             text,
  p_secteur           text,
  p_adresse           text,
  p_contact_nom       text,
  p_contact_email     text,
  p_contact_telephone text
)
returns table (compte_id uuid, statut text, deja_existant boolean)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := auth.uid();
  v_raison    text := nullif(btrim(p_raison_sociale), '');
  v_siret     text := regexp_replace(coalesce(p_siret, ''), '[[:space:]]', '', 'g');
  v_secteur   text := lower(btrim(coalesce(p_secteur, '')));
  v_adresse   text := nullif(btrim(p_adresse), '');
  v_nom       text := nullif(btrim(p_contact_nom), '');
  v_email     text := lower(nullif(btrim(p_contact_email), ''));
  v_tel       text := nullif(btrim(p_contact_telephone), '');
  v_regle     text;
  v_statut    text;
  v_compte    uuid;
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;

  -- Un seul appel à la fois par utilisateur (double clic, deux onglets).
  perform pg_advisory_xact_lock(hashtextextended('creer_compte_sponsor:' || v_uid::text, 0));

  select c.id, c.statut into v_compte, v_statut
  from public.sponsor_membres_compte m
  join public.comptes_sponsors c on c.id = m.compte_id
  where m.user_id = v_uid;
  if found then
    return query select v_compte, v_statut, true;
    return;
  end if;

  if not exists (select 1 from public.profiles pr where pr.id = v_uid and pr.plan = 'sponsor') then
    raise exception using message = 'PAS_UN_COMPTE_SPONSOR',
      detail = 'Ce compte n''a pas été créé comme compte sponsor.';
  end if;

  v_regle := public.sponsor_secteur_regle(v_secteur);
  if v_regle = 'refuse' then
    raise exception using message = 'SECTEUR_REFUSE',
      detail = 'Le parrainage et la publicité pour le tabac et la cigarette électronique sont interdits : nous ne pouvons pas ouvrir de compte pour ce secteur.';
  elsif v_regle = 'inconnu' then
    raise exception using message = 'SECTEUR_INCONNU', detail = 'Secteur d''activité non reconnu.';
  end if;

  if v_raison is null or char_length(v_raison) not between 2 and 120 then
    raise exception using message = 'RAISON_SOCIALE_INVALIDE',
      detail = 'La raison sociale doit contenir entre 2 et 120 caractères.';
  end if;
  if v_siret !~ '^[0-9]{14}$' then
    raise exception using message = 'SIRET_INVALIDE', detail = 'Le SIRET doit contenir 14 chiffres.';
  end if;
  if v_email is not null
     and (char_length(v_email) > 254 or v_email !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$') then
    raise exception using message = 'EMAIL_INVALIDE', detail = 'L''adresse e-mail de contact n''est pas valide.';
  end if;
  if char_length(coalesce(v_adresse, '')) > 300
     or char_length(coalesce(v_nom, '')) > 120
     or char_length(coalesce(v_tel, '')) > 40 then
    raise exception using message = 'CHAMP_TROP_LONG',
      detail = 'Adresse (300 caractères), nom du contact (120) ou téléphone (40) trop long.';
  end if;

  v_statut := case when v_regle = 'validation' then 'en_attente_validation' else 'actif' end;

  insert into public.comptes_sponsors
    (raison_sociale, siret, secteur, adresse, contact_nom, contact_email, contact_telephone, statut, cree_par)
  values
    (v_raison, v_siret, v_secteur, v_adresse, v_nom, v_email, v_tel, v_statut, v_uid)
  returning id into v_compte;

  insert into public.sponsor_membres_compte (compte_id, user_id, role)
  values (v_compte, v_uid, 'gerant');

  return query select v_compte, v_statut, false;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- 4. Lecture de son propre compte (y compris en attente ou refusé, pour que
--    l'écran affiche « Compte en cours de validation »). Aucune ligne si
--    l'appelant n'a pas de compte.
-- ─────────────────────────────────────────────────────────────────────────
create function public.mon_compte_sponsor()
returns table (
  compte_id         uuid,
  raison_sociale    text,
  siret             text,
  secteur           text,
  adresse           text,
  contact_nom       text,
  contact_email     text,
  contact_telephone text,
  statut            text,
  role              text
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.raison_sociale, c.siret, c.secteur, c.adresse,
         c.contact_nom, c.contact_email, c.contact_telephone, c.statut, m.role
  from public.sponsor_membres_compte m
  join public.comptes_sponsors c on c.id = m.compte_id
  where auth.uid() is not null
    and m.user_id = auth.uid()
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- 5. Club : créer un lien d'accès pour une fiche sponsor.
--    Droit d'édition sur les sponsors du club ; outil « finances » ouvert
--    (même verrou que l'écran Sponsors). L'invitation en attente précédente
--    de la fiche est annulée (son lien ne marche plus). Refus si la fiche
--    est déjà rattachée à un compte (retirer l'accès d'abord).
--    Fiche inconnue et fiche d'un autre club : même réponse ACCES_REFUSE.
-- ─────────────────────────────────────────────────────────────────────────
create function public.creer_invitation_sponsor(p_sponsor_id uuid, p_email text)
returns table (jeton uuid, expire_le timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_email  text := lower(nullif(btrim(p_email), ''));
  v_club   uuid;
  v_compte uuid;
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;

  select s.club_id, s.compte_sponsor_id into v_club, v_compte
  from public.sponsors s
  where s.id = p_sponsor_id
  for update;
  if not found or not public.sponsors_peut_acceder(v_club, true) then
    raise exception using message = 'ACCES_REFUSE', detail = 'Vous ne pouvez pas gérer l''accès de ce sponsor.';
  end if;
  if public.outil_ferme('{}'::text[], '{finances}'::text[]) then
    raise exception using message = 'OUTIL_FERME', detail = 'L''outil Finances n''est pas inclus dans votre formule.';
  end if;
  if v_compte is not null then
    raise exception using message = 'DEJA_RATTACHEE',
      detail = 'Ce sponsor a déjà accès à son espace. Retirez d''abord l''accès pour envoyer un nouveau lien.';
  end if;
  if v_email is null or char_length(v_email) > 254
     or v_email !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception using message = 'EMAIL_INVALIDE', detail = 'L''adresse e-mail n''est pas valide.';
  end if;

  update public.sponsor_invitations i
     set statut = 'annulee'
   where i.sponsor_id = p_sponsor_id
     and i.statut = 'en_attente';

  return query
  insert into public.sponsor_invitations as i (sponsor_id, email, cree_par)
  values (p_sponsor_id, v_email, v_uid)
  returning i.jeton, i.expire_le;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- 6. Club : état d'accès de chacune de ses fiches (un seul appel par écran).
--    Droit de lecture sur les sponsors du club. Le jeton n'est renvoyé
--    qu'aux personnes qui ont le droit d'édition (celles qui voient le
--    bouton « Donner accès ») et seulement pour une invitation en cours.
--    termes_confirmes : fiche rattachée et confirmation à la version
--    actuelle (le déclencheur du bloc 1 efface la confirmation à chaque
--    changement des termes).
-- ─────────────────────────────────────────────────────────────────────────
create function public.etats_acces_sponsors(p_club_id uuid)
returns table (
  sponsor_id            uuid,
  etat                  text,
  email_invite          text,
  expire_le             timestamptz,
  jeton                 uuid,
  compte_raison_sociale text,
  contrat_version       integer,
  contrat_confirme_le   timestamptz,
  termes_confirmes      boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_edition boolean;
begin
  if auth.uid() is null or not public.sponsors_peut_acceder(p_club_id, false) then
    raise exception using message = 'ACCES_REFUSE', detail = 'Vous ne pouvez pas consulter les sponsors de ce club.';
  end if;
  v_edition := public.sponsors_peut_acceder(p_club_id, true);

  return query
  select
    s.id,
    case
      when s.compte_sponsor_id is not null then 'rattache'
      when i.id is null then 'aucun'
      when i.expire_le < now() then 'invitation_expiree'
      else 'invite'
    end,
    case when s.compte_sponsor_id is null then i.email end,
    case when s.compte_sponsor_id is null then i.expire_le end,
    case when s.compte_sponsor_id is null and v_edition and i.expire_le >= now() then i.jeton end,
    c.raison_sociale,
    s.contrat_version,
    s.contrat_confirme_le,
    (s.compte_sponsor_id is not null and s.contrat_confirme_le is not null)
  from public.sponsors s
  left join public.sponsor_invitations i
         on i.sponsor_id = s.id and i.statut = 'en_attente'
  left join public.comptes_sponsors c on c.id = s.compte_sponsor_id
  where s.club_id = p_club_id;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- 7. Club : retirer l'accès d'une fiche. Détache le compte, efface la
--    confirmation, annule le lien en attente. Sans effet (et sans erreur)
--    si rien n'était rattaché ni envoyé. Pas de verrou « finances » : couper
--    un accès doit toujours rester possible.
-- ─────────────────────────────────────────────────────────────────────────
create function public.retirer_acces_sponsor(p_sponsor_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_club uuid;
begin
  if auth.uid() is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;

  select s.club_id into v_club
  from public.sponsors s
  where s.id = p_sponsor_id
  for update;
  if not found or not public.sponsors_peut_acceder(v_club, true) then
    raise exception using message = 'ACCES_REFUSE', detail = 'Vous ne pouvez pas gérer l''accès de ce sponsor.';
  end if;

  update public.sponsors s
     set compte_sponsor_id = null,
         contrat_confirme_le = null
   where s.id = p_sponsor_id
     and (s.compte_sponsor_id is not null or s.contrat_confirme_le is not null);

  update public.sponsor_invitations i
     set statut = 'annulee'
   where i.sponsor_id = p_sponsor_id
     and i.statut = 'en_attente';
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- 8. Aperçu d'une invitation (personne connectée, ne consomme rien).
--    Jeton inconnu : aucune ligne. Ne renvoie ni l'e-mail invité, ni le
--    jeton, ni aucune donnée du contrat.
-- ─────────────────────────────────────────────────────────────────────────
create function public.apercu_invitation_sponsor(p_jeton uuid)
returns table (
  entreprise      text,
  club_nom        text,
  club_avatar_url text,
  etat            text,
  expire_le       timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    s.entreprise::text,
    p.club::text,
    p.avatar_url::text,
    case
      when i.statut = 'acceptee' then 'utilisee'
      when i.statut = 'annulee'  then 'annulee'
      when i.expire_le < now()   then 'expiree'
      else 'valide'
    end,
    i.expire_le
  from public.sponsor_invitations i
  join public.sponsors s on s.id = i.sponsor_id
  left join public.profiles p on p.id = s.club_id
  where auth.uid() is not null
    and p_jeton is not null
    and i.jeton = p_jeton
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- 9. Accepter une invitation : rattache la fiche du club au compte actif de
--    l'appelant. Usage unique. Ordre des verrous : la fiche d'abord, puis
--    l'invitation (même ordre que les fonctions du club : pas d'interblocage).
-- ─────────────────────────────────────────────────────────────────────────
create function public.accepter_invitation_sponsor(p_jeton uuid)
returns table (sponsor_id uuid)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_compte  uuid;
  v_cstatut text;
  v_fiche   uuid;
  v_inv     public.sponsor_invitations%rowtype;
  v_deja    uuid;
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;

  select c.id, c.statut into v_compte, v_cstatut
  from public.sponsor_membres_compte m
  join public.comptes_sponsors c on c.id = m.compte_id
  where m.user_id = v_uid;
  if not found then
    raise exception using message = 'PAS_DE_COMPTE_SPONSOR',
      detail = 'Créez d''abord votre compte sponsor pour accepter cette invitation.';
  end if;
  if v_cstatut = 'en_attente_validation' then
    raise exception using message = 'COMPTE_EN_ATTENTE',
      detail = 'Votre compte est en cours de validation. Vous pourrez accepter l''invitation une fois le compte validé.';
  elsif v_cstatut <> 'actif' then
    raise exception using message = 'COMPTE_REFUSE', detail = 'Votre compte sponsor n''a pas été validé.';
  end if;

  select i.sponsor_id into v_fiche
  from public.sponsor_invitations i
  where p_jeton is not null and i.jeton = p_jeton;
  if not found then
    raise exception using message = 'INVITATION_INCONNUE', detail = 'Ce lien d''invitation n''existe pas.';
  end if;

  select s.compte_sponsor_id into v_deja
  from public.sponsors s
  where s.id = v_fiche
  for update;

  select * into v_inv
  from public.sponsor_invitations i
  where i.jeton = p_jeton
  for update;

  if v_inv.statut = 'acceptee' then
    raise exception using message = 'INVITATION_UTILISEE', detail = 'Ce lien a déjà été utilisé.';
  elsif v_inv.statut = 'annulee' then
    raise exception using message = 'INVITATION_ANNULEE',
      detail = 'Ce lien a été annulé par le club. Demandez-lui un nouveau lien.';
  elsif v_inv.expire_le < now() then
    raise exception using message = 'INVITATION_EXPIREE',
      detail = 'Ce lien a expiré. Demandez au club un nouveau lien.';
  end if;
  if v_deja is not null then
    raise exception using message = 'DEJA_RATTACHEE', detail = 'Ce contrat est déjà rattaché à un compte sponsor.';
  end if;

  update public.sponsors s
     set compte_sponsor_id = v_compte,
         contrat_confirme_le = null
   where s.id = v_fiche;

  update public.sponsor_invitations i
     set statut = 'acceptee',
         acceptee_le = now(),
         compte_sponsor_id = v_compte
   where i.id = v_inv.id;

  return query select v_fiche;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- 10. Droits et marqueurs.
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_f text;
begin
  foreach v_f in array array[
    'public.sponsor_secteur_regle(text)',
    'public.sponsor_compte_actif_id()',
    'public.creer_compte_sponsor(text, text, text, text, text, text, text)',
    'public.mon_compte_sponsor()',
    'public.creer_invitation_sponsor(uuid, text)',
    'public.etats_acces_sponsors(uuid)',
    'public.retirer_acces_sponsor(uuid)',
    'public.apercu_invitation_sponsor(uuid)',
    'public.accepter_invitation_sponsor(uuid)'
  ] loop
    execute format('revoke all on function %s from public, anon', v_f);
    execute format('grant execute on function %s to authenticated', v_f);
  end loop;
end $$;

comment on function public.sponsor_secteur_regle(text) is
  'digital-football:espace-sponsor-etape1 — règle des secteurs : ok / validation (alcool, jeux) / refuse (tabac) / inconnu';
comment on function public.sponsor_compte_actif_id() is
  'digital-football:espace-sponsor-etape1 — compte sponsor actif de l''appelant, sinon null';
comment on function public.creer_compte_sponsor(text, text, text, text, text, text, text) is
  'digital-football:espace-sponsor-etape1 — crée le compte entreprise de l''appelant (plan sponsor), idempotent';
comment on function public.mon_compte_sponsor() is
  'digital-football:espace-sponsor-etape1 — compte sponsor de l''appelant, quel que soit son statut';
comment on function public.creer_invitation_sponsor(uuid, text) is
  'digital-football:espace-sponsor-etape1 — club : lien d''accès 14 jours pour une fiche sponsor';
comment on function public.etats_acces_sponsors(uuid) is
  'digital-football:espace-sponsor-etape1 — club : état d''accès de chaque fiche sponsor';
comment on function public.retirer_acces_sponsor(uuid) is
  'digital-football:espace-sponsor-etape1 — club : détache le compte sponsor et annule les liens';
comment on function public.apercu_invitation_sponsor(uuid) is
  'digital-football:espace-sponsor-etape1 — aperçu d''une invitation sans la consommer';
comment on function public.accepter_invitation_sponsor(uuid) is
  'digital-football:espace-sponsor-etape1 — rattache la fiche au compte sponsor actif de l''appelant';

-- ─────────────────────────────────────────────────────────────────────────
-- 11. Contrôles finaux (tout est annulé si l'un échoue).
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_f      text;
  v_proc   regprocedure;
  v_res    text;
  v_mot    text;
  v_sponsor_side text[] := array[
    'public.creer_compte_sponsor(text, text, text, text, text, text, text)',
    'public.mon_compte_sponsor()',
    'public.apercu_invitation_sponsor(uuid)',
    'public.accepter_invitation_sponsor(uuid)'];
begin
  foreach v_f in array array[
    'public.sponsor_secteur_regle(text)',
    'public.sponsor_compte_actif_id()',
    'public.creer_compte_sponsor(text, text, text, text, text, text, text)',
    'public.mon_compte_sponsor()',
    'public.creer_invitation_sponsor(uuid, text)',
    'public.etats_acces_sponsors(uuid)',
    'public.retirer_acces_sponsor(uuid)',
    'public.apercu_invitation_sponsor(uuid)',
    'public.accepter_invitation_sponsor(uuid)'
  ] loop
    v_proc := to_regprocedure(v_f);
    if v_proc is null then
      raise exception 'ARRÊT : fonction % absente.', v_f;
    end if;
    -- Droits d'exécution.
    if has_function_privilege('anon', v_proc, 'EXECUTE') then
      raise exception 'ARRÊT : anon peut exécuter %.', v_f;
    end if;
    if exists (select 1 from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
               where p.oid = v_proc and a.grantee = 0 and a.privilege_type = 'EXECUTE') then
      raise exception 'ARRÊT : public peut exécuter %.', v_f;
    end if;
    if not has_function_privilege('authenticated', v_proc, 'EXECUTE') then
      raise exception 'ARRÊT : authenticated ne peut pas exécuter %.', v_f;
    end if;
    -- search_path vide, marqueur, SECURITY DEFINER (sauf la règle des secteurs).
    if not exists (select 1 from pg_proc p where p.oid = v_proc
                   and p.proconfig @> array['search_path=""']) then
      raise exception 'ARRÊT : search_path non vide pour %.', v_f;
    end if;
    if coalesce(obj_description(v_proc, 'pg_proc'), '') not like 'digital-football:espace-sponsor-etape1%' then
      raise exception 'ARRÊT : marqueur absent sur %.', v_f;
    end if;
    if (select prosecdef from pg_proc where oid = v_proc) <> (v_f <> 'public.sponsor_secteur_regle(text)') then
      raise exception 'ARRÊT : SECURITY DEFINER inattendu sur %.', v_f;
    end if;

    -- Champs renvoyés : jamais les données privées de la fiche du club.
    v_res := lower(pg_get_function_result(v_proc));
    foreach v_mot in array array['notes','acces_token','club_id','afficher_bandeau','lien_url','siret_club'] loop
      if v_res ~ ('\m' || v_mot || '\M') then
        raise exception 'ARRÊT : % renverrait le champ interdit « % ».', v_f, v_mot;
      end if;
    end loop;
    -- contact_* et role : seulement mon_compte_sponsor (ses propres données).
    if v_f <> 'public.mon_compte_sponsor()' and v_res ~ '\m(contact_[a-z_]+|role)\M' then
      raise exception 'ARRÊT : % renverrait un contact ou un rôle.', v_f;
    end if;
    -- Le jeton et l'e-mail invité ne vont jamais vers le sponsor.
    if v_f = any (v_sponsor_side) and v_res ~ '\m(jeton|email_invite)\M' then
      raise exception 'ARRÊT : % renverrait le jeton ou l''e-mail invité au sponsor.', v_f;
    end if;
  end loop;

  -- Règle des secteurs.
  if public.sponsor_secteur_regle('restauration') <> 'ok'
     or public.sponsor_secteur_regle('autre') <> 'ok'
     or public.sponsor_secteur_regle('alcool') <> 'validation'
     or public.sponsor_secteur_regle('jeux_argent') <> 'validation'
     or public.sponsor_secteur_regle('tabac') <> 'refuse'
     or public.sponsor_secteur_regle('cigarette') <> 'inconnu'
     or public.sponsor_secteur_regle(null) <> 'inconnu' then
    raise exception 'ARRÊT : règle des secteurs incorrecte.';
  end if;
  -- Les secteurs acceptés par la règle sont exactement ceux de la table.
  if exists (
    select 1 from unnest(array['restauration','commerce_detail','equipement_sportif','sante_bien_etre',
                               'automobile','immobilier_btp','banque_assurance','numerique_telecoms',
                               'services_entreprises','energie','agriculture_alimentation',
                               'alcool','jeux_argent','autre']) s
    where public.sponsor_secteur_regle(s) not in ('ok','validation'))
  or (select pg_get_constraintdef(oid) from pg_constraint
      where conrelid = 'public.comptes_sponsors'::regclass and contype = 'c'
        and pg_get_constraintdef(oid) like '%secteur%') like '%tabac%' then
    raise exception 'ARRÊT : la règle des secteurs ne correspond pas à la table comptes_sponsors.';
  end if;

  -- Sans session, les fonctions de lecture ne renvoient rien.
  if public.sponsor_compte_actif_id() is not null
     or exists (select 1 from public.mon_compte_sponsor())
     or exists (select 1 from public.apercu_invitation_sponsor(gen_random_uuid())) then
    raise exception 'ARRÊT : une fonction renvoie des données sans utilisateur connecté.';
  end if;

  -- Tables toujours fermées (bloc 1 inchangé).
  if has_table_privilege('authenticated', 'public.comptes_sponsors', 'SELECT')
     or has_table_privilege('authenticated', 'public.sponsor_invitations', 'SELECT')
     or has_table_privilege('authenticated', 'public.sponsor_membres_compte', 'SELECT')
     or exists (select 1 from pg_policies where schemaname = 'public'
                and tablename in ('comptes_sponsors','sponsor_membres_compte','sponsor_invitations')) then
    raise exception 'ARRÊT : une table de l''espace sponsor n''est plus fermée.';
  end if;

  raise notice 'Bloc 2 espace sponsor : tous les contrôles sont OK (9 fonctions).';
end $$;

commit;
