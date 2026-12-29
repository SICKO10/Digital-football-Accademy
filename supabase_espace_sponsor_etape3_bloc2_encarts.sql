-- Espace sponsor, étape 3 — BLOC 2 : encarts, bandeau, affichages, audience.
--
-- PRÉREQUIS : bloc 1 en production (vérification partie 1 à 14 sur 14) et
-- sauvegarde Supabase faite juste avant (sauvegarder.sh).
-- Source : PLAN-espace-sponsor-etape3.md, R1 à R15 (validées le 2026-12-29).
--
-- Ce que le script ajoute (rien n'est visible dans l'appli tant que les écrans
-- des blocs 6 à 9 ne sont pas faits) :
--   Club     regler_encarts_sponsor : interrupteur « Le sponsor gère ses
--            encarts », offert ou payant, montant (R6, R7)
--            encarts_a_valider, valider_encart, refuser_encart (R2, R15)
--   Sponsor  mon_encart_sponsor, soumettre_encart : gérant seul (R1 à R5)
--   Bandeau  sponsors_bandeau réécrite : encart validé s'il existe, sinon les
--            visuels de la fiche comme aujourd'hui ; + accroche ; fiches
--            clôturées exclues ; compter_affichages (R8)
--   Chiffres stats_audience_partenariat : affichages, clics, taux de clic,
--            mêmes périodes et mêmes droits que stats_partenariat (R9)
--
-- Ce que le script modifie dans l'existant :
--   sponsors_bandeau      même résultat qu'avant pour toutes les fiches sans
--                         encart validé (toutes aujourd'hui) ; une colonne
--                         « accroche » ajoutée à la fin (vide) ; à rang égal,
--                         ordre fixé (plus ancienne fiche d'abord).
--   fiche_club_sponsor    reste dû = contrat + encarts payants - versé ;
--                         5 colonnes ajoutées à la fin (encarts, total dû,
--                         clôture). Montant du contrat inchangé.
--   stats_partenariat     « montant_contrat » = contrat + encarts payants
--                         (retour sur investissement sur le total dû).
--   sponsors_contrat_version_maj : changer le mode ou le montant des encarts
--                         fait passer la version +1 et les termes « à
--                         confirmer » (R7), comme le montant du contrat.
--   Aujourd'hui toutes les fiches ont des encarts offerts à 0 € : les
--   montants, restes dus et versions affichés ne bougent pas.
--
-- Garde-fous : une seule transaction. Si un contrôle d'entrée ou de sortie
-- échoue, rien n'est modifié (message « ARRÊT : … »).
--
-- NE PAS EXÉCUTER SANS VALIDATION EXPLICITE.

begin;

-- ─────────────────────────────────────────────────────────────────────────
-- 0. Contrôles d'entrée.
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_f text;
  v_h text;
begin
  -- Bloc 1 en place.
  if to_regclass('public.sponsor_encarts') is null
     or to_regclass('public.sponsor_affichages_jour') is null
     or to_regclass('public.sponsor_contrat_versions') is null
     or (select count(*) from information_schema.columns
         where table_schema = 'public' and table_name = 'sponsors'
           and column_name in ('encarts_autorises','encarts_mode','encarts_montant',
                               'cloture_le','cloture_par','reconduit_depuis')) <> 6 then
    raise exception 'ARRÊT : le bloc 1 n''est pas appliqué. Rien n''a été modifié.';
  end if;
  if exists (select 1 from public.sponsor_encarts)
     or exists (select 1 from public.sponsor_affichages_jour) then
    raise exception 'ARRÊT : les tables du bloc 1 ne sont plus vides. Rien n''a été modifié.';
  end if;

  -- Rien du bloc 2.
  if exists (select 1 from pg_proc where obj_description(oid, 'pg_proc') like 'digital-football:espace-sponsor-etape3%') then
    raise exception 'ARRÊT : une fonction de l''étape 3 existe déjà (script déjà lancé ?). Rien n''a été modifié.';
  end if;

  -- Fonctions reprises ou remplacées : exactement celles lues le 2026-12-29.
  for v_f, v_h in
    select * from (values
      ('public.sponsors_bandeau(uuid,text)',              '954498d35912473dc101febc87885e90'),
      ('public.fiche_club_sponsor(uuid)',                  '38f56787fee75c7b2a1438a357cf0d70'),
      ('public.stats_partenariat(uuid,text,date,date)',    '2cf3457ee333bcfa6e35dda66ca2bb4c'),
      ('public.sponsors_contrat_version_maj()',            '0e9b15ec8a95d60c6ab7edf3ebfe8189'),
      ('public.stats_fiche_acces(uuid)',                   '40f01624efa2f2b7497b877e215c76a2'),
      ('public.stats_bornes(text,date,date,date,date)',    '92fc666d8a1d33aafe7250fbb769964e'),
      ('public.sponsors_est_membre_club(uuid)',            '4de7c39600c6d19f59ea6e0ce1f9009c'),
      ('public.sponsors_peut_acceder(uuid,boolean)',       '80b91f7549f99f6b895c3947b61534a4'),
      ('public.outil_ferme(text[],text[])',                'ea116772d2b679e6ebf479c1c4d3c545'),
      ('public.sponsor_compte_gerant_id()',                'db0c66e67a4865ba6c97125bad2c1a4a'),
      ('public.sponsor_compte_actif_id()',                 '0767f21ee972031b93dd43db6e034969'),
      ('public.avantages_aujourdhui()',                    'a3d572b228ec1468279b5bc01103c3ee')
    ) t(f, h)
  loop
    if to_regprocedure(v_f) is null then
      raise exception 'ARRÊT : la fonction % est absente. Rien n''a été modifié.', v_f;
    end if;
    if md5(pg_get_functiondef(to_regprocedure(v_f))) is distinct from v_h then
      raise exception 'ARRÊT : la fonction % a changé depuis le 2026-12-29. Rien n''a été modifié.', v_f;
    end if;
  end loop;

  -- Tables lues par les nouvelles fonctions.
  foreach v_f in array array['public.staff_club','public.club_educateurs','public.dirigeant_acces',
                             'public.affiliations','public.parents_acces','public.comptes_sponsors',
                             'public.sponsor_clics_log','storage.objects'] loop
    if to_regclass(v_f) is null then
      raise exception 'ARRÊT : la table % est absente. Rien n''a été modifié.', v_f;
    end if;
  end loop;

  -- Aucune fiche n'a encore d'encart payant (le changement des totaux est
  -- donc sans effet sur les montants affichés aujourd'hui).
  if exists (select 1 from public.sponsors where encarts_montant <> 0 or encarts_mode <> 'offert'
                                               or encarts_autorises or cloture_le is not null) then
    raise exception 'ARRÊT : une fiche a déjà des réglages d''encarts ou une clôture. Rien n''a été modifié.';
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────────────────
-- A. Fonctions internes (aucun droit d'exécution pour les utilisateurs).
-- ─────────────────────────────────────────────────────────────────────────

-- Encart validé réellement affichable : fiche non clôturée, compte sponsor
-- rattaché et actif, secteur autorisé, déclaration faite pour l'alcool (R5).
create function public.sponsor_encart_visible(p_sponsor_id uuid)
returns setof public.sponsor_encarts
language sql
stable
security definer
set search_path = ''
as $$
  select e.*
  from public.sponsor_encarts e
  join public.sponsors s on s.id = e.sponsor_id
  join public.comptes_sponsors c on c.id = s.compte_sponsor_id
  where e.sponsor_id = p_sponsor_id
    and e.statut = 'en_ligne'
    and s.cloture_le is null
    and c.statut = 'actif'
    and c.secteur <> 'jeux_argent'
    and (c.secteur <> 'alcool' or e.declaration_non_alcool)
$$;

-- Un encart en JSON, sans aucune identité (ni auteur ni valideur).
create function public.sponsor_encart_json(e public.sponsor_encarts)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case when e.id is null then null else jsonb_build_object(
    'id', e.id, 'statut', e.statut,
    'logo_url', e.logo_url, 'banniere_url', e.banniere_url,
    'accroche', e.accroche, 'lien_url', e.lien_url,
    'declaration_non_alcool', e.declaration_non_alcool,
    'motif_refus', e.motif_refus,
    'soumis_le', e.soumis_le, 'traite_le', e.traite_le) end
$$;

-- Visuel d'encart accepté : fichier de CE projet, dans le dossier
-- <compte>/encarts/ (ajout seul, bloc 1), nom simple, fichier déjà envoyé.
-- Sans le dernier contrôle, on pourrait soumettre l'adresse d'un fichier pas
-- encore envoyé et le déposer après la validation du club.
create function public.sponsor_visuel_encart_ok(p_url text, p_compte uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select char_length(p_url) <= 1000
       and left(p_url, char_length(b.base)) = b.base
       and substr(p_url, char_length(b.base) + 1) ~ '^[A-Za-z0-9][A-Za-z0-9_-]*(\.[A-Za-z0-9_-]+)*$'
       and char_length(substr(p_url, char_length(b.base) + 1)) <= 150
       and exists (select 1 from storage.objects o
                   where o.bucket_id = 'logos-sponsors'
                     and o.name = p_compte::text || '/encarts/' || substr(p_url, char_length(b.base) + 1))
    from (select 'https://ogxladkyvcnhwctyiknu.supabase.co/storage/v1/object/public/logos-sponsors/'
                 || p_compte::text || '/encarts/' as base) b
    where p_url is not null and p_compte is not null
  ), false)
$$;

-- Nombre de personnes qui voient le bandeau du club (mêmes règles que
-- sponsors_est_membre_club). Sert seulement de plafond aux affichages (R8).
create function public.sponsors_nb_membres_club(p_club_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int from (
    select p_club_id as u
    union
    select sc.user_id from public.staff_club sc where sc.club_id = p_club_id
    union
    select ce.educateur_id from public.club_educateurs ce
     where ce.club_id = p_club_id and ce.statut = 'accepte'
    union
    select da.dirigeant_id
      from public.dirigeant_acces da
      join public.club_educateurs ce on ce.educateur_id = da.educateur_id
     where ce.club_id = p_club_id and da.statut = 'accepte' and ce.statut = 'accepte'
    union
    select a.joueur_id
      from public.affiliations a
      join public.club_educateurs ce on ce.educateur_id = a.educateur_id
     where ce.club_id = p_club_id and a.statut = 'accepte' and ce.statut = 'accepte'
    union
    select pa.parent_id
      from public.parents_acces pa
      join public.affiliations a on a.joueur_id = pa.joueur_id
      join public.club_educateurs ce on ce.educateur_id = a.educateur_id
     where ce.club_id = p_club_id and pa.statut = 'accepte' and a.statut = 'accepte' and ce.statut = 'accepte'
  ) m
  where m.u is not null
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- B. Club : réglages des encarts d'une fiche (R6, R7).
--    Un paramètre laissé vide garde la valeur actuelle.
-- ─────────────────────────────────────────────────────────────────────────
create function public.regler_encarts_sponsor(p_sponsor_id uuid, p_autorises boolean,
                                              p_mode text, p_montant numeric)
returns table(encarts_autorises boolean, encarts_mode text, encarts_montant numeric,
              contrat_version integer, termes_a_confirmer boolean)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_s       public.sponsors%rowtype;
  v_aut     boolean;
  v_mode    text;
  v_montant numeric(10,2);
begin
  if auth.uid() is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;
  select * into v_s from public.sponsors s where p_sponsor_id is not null and s.id = p_sponsor_id for update;
  if not found or not public.sponsors_peut_acceder(v_s.club_id, true) then
    raise exception using message = 'ACCES_REFUSE', detail = 'Vous ne pouvez pas modifier ce partenariat.';
  end if;
  if public.outil_ferme('{}'::text[], '{finances}'::text[]) then
    raise exception using message = 'OUTIL_FERME', detail = 'L''outil Finances n''est pas inclus dans votre formule.';
  end if;
  if v_s.cloture_le is not null then
    raise exception using message = 'PARTENARIAT_CLOTURE', detail = 'Ce partenariat est clôturé : il ne peut plus être modifié.';
  end if;

  v_aut  := coalesce(p_autorises, v_s.encarts_autorises);
  v_mode := coalesce(lower(nullif(btrim(p_mode), '')), v_s.encarts_mode);
  if v_mode not in ('offert','payant') then
    raise exception using message = 'MODE_INVALIDE', detail = 'Choisissez : encarts offerts ou payants.';
  end if;
  if v_mode = 'offert' then
    v_montant := 0;
  else
    v_montant := round(coalesce(p_montant, nullif(v_s.encarts_montant, 0)), 2);
    if v_montant is null or v_montant <= 0 or v_montant > 1000000 then
      raise exception using message = 'MONTANT_INVALIDE',
        detail = 'Indiquez un montant pour les encarts payants (plus de 0 €, au plus 1 000 000 €).';
    end if;
  end if;

  -- Le déclencheur des versions fait passer les termes « à confirmer » si le
  -- mode ou le montant change (section F).
  update public.sponsors s
     set encarts_autorises = v_aut, encarts_mode = v_mode, encarts_montant = v_montant
   where s.id = v_s.id
     and (s.encarts_autorises, s.encarts_mode, s.encarts_montant)
         is distinct from (v_aut, v_mode, v_montant);

  return query
  select s.encarts_autorises, s.encarts_mode, s.encarts_montant::numeric, s.contrat_version,
         (s.compte_sponsor_id is not null and s.contrat_confirme_le is null)
  from public.sponsors s where s.id = v_s.id;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- C. Sponsor (gérant seul) : son encart et sa soumission (R1 à R5).
-- ─────────────────────────────────────────────────────────────────────────
create function public.mon_encart_sponsor(p_sponsor_id uuid)
returns table(sponsor_id uuid, encarts_autorises boolean, encarts_mode text, encarts_montant numeric,
              cloture boolean, secteur_exclu boolean, declaration_requise boolean,
              peut_soumettre boolean, afficher_bandeau boolean, dossier_visuels text,
              soumissions_restantes integer,
              actuel jsonb, en_ligne jsonb, soumis jsonb, dernier_refus jsonb)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_compte  uuid;
  v_s       public.sponsors%rowtype;
  v_secteur text;
  v_vis     public.sponsor_encarts%rowtype;
  v_reste   int;
begin
  if auth.uid() is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;
  v_compte := public.sponsor_compte_gerant_id();
  if v_compte is null and public.sponsor_compte_actif_id() is not null then
    raise exception using message = 'RESERVE_GERANT', detail = 'Seul le gérant du compte peut gérer les encarts.';
  end if;
  select * into v_s from public.sponsors s
   where v_compte is not null and p_sponsor_id is not null
     and s.id = p_sponsor_id and s.compte_sponsor_id = v_compte;
  if not found then
    raise exception using message = 'ACCES_REFUSE', detail = 'Ce contrat n''est pas rattaché à votre compte sponsor.';
  end if;
  select c.secteur into v_secteur from public.comptes_sponsors c where c.id = v_compte;
  select * into v_vis from public.sponsor_encart_visible(v_s.id) limit 1;
  select greatest(0, 10 - count(*))::int into v_reste
    from public.sponsor_encarts e
   where e.sponsor_id = v_s.id and e.soumis_le > now() - interval '24 hours';

  return query
  select
    v_s.id,
    v_s.encarts_autorises,
    v_s.encarts_mode,
    v_s.encarts_montant::numeric,
    v_s.cloture_le is not null,
    v_secteur = 'jeux_argent',
    v_secteur = 'alcool',
    v_s.encarts_autorises and v_s.cloture_le is null and v_secteur <> 'jeux_argent',
    v_s.afficher_bandeau and v_s.cloture_le is null,
    v_compte::text || '/encarts/',
    v_reste,
    -- Ce que le bandeau montre aujourd'hui.
    jsonb_build_object(
      'source',       case when v_vis.id is null then 'club' else 'encart' end,
      'logo_url',     coalesce(v_vis.logo_url, v_s.logo_url),
      'banniere_url', coalesce(v_vis.banniere_url, v_s.banniere_url),
      'lien_url',     coalesce(v_vis.lien_url, v_s.lien_url),
      'accroche',     v_vis.accroche),
    (select public.sponsor_encart_json(e) from public.sponsor_encarts e
      where e.sponsor_id = v_s.id and e.statut = 'en_ligne'),
    (select public.sponsor_encart_json(e) from public.sponsor_encarts e
      where e.sponsor_id = v_s.id and e.statut = 'soumis'),
    -- Dernier refus, tant qu'aucune soumission plus récente ne l'a remplacé.
    (select public.sponsor_encart_json(r) from public.sponsor_encarts r
      where r.sponsor_id = v_s.id and r.statut = 'refuse'
        and not exists (select 1 from public.sponsor_encarts x
                        where x.sponsor_id = r.sponsor_id and x.statut in ('soumis','en_ligne')
                          and x.soumis_le > r.soumis_le)
      order by r.soumis_le desc limit 1);
end;
$$;

create function public.soumettre_encart(p_sponsor_id uuid, p_logo_url text, p_banniere_url text,
                                        p_accroche text, p_lien_url text, p_declaration_non_alcool boolean)
returns table(encart_id uuid, statut text)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid     uuid := auth.uid();
  v_compte  uuid;
  v_s       public.sponsors%rowtype;
  v_secteur text;
  v_logo    text := nullif(btrim(coalesce(p_logo_url, '')), '');
  v_ban     text := nullif(btrim(coalesce(p_banniere_url, '')), '');
  v_acc     text := nullif(btrim(coalesce(p_accroche, '')), '');
  v_lien    text := nullif(btrim(coalesce(p_lien_url, '')), '');
  v_decl    boolean;
  v_id      uuid;
begin
  if v_uid is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;
  v_compte := public.sponsor_compte_gerant_id();
  if v_compte is null and public.sponsor_compte_actif_id() is not null then
    raise exception using message = 'RESERVE_GERANT', detail = 'Seul le gérant du compte peut gérer les encarts.';
  end if;
  select * into v_s from public.sponsors s
   where v_compte is not null and p_sponsor_id is not null
     and s.id = p_sponsor_id and s.compte_sponsor_id = v_compte
   for update;
  if not found then
    raise exception using message = 'ACCES_REFUSE', detail = 'Ce contrat n''est pas rattaché à votre compte sponsor.';
  end if;
  if v_s.cloture_le is not null then
    raise exception using message = 'PARTENARIAT_CLOTURE', detail = 'Ce partenariat est clôturé.';
  end if;
  if not v_s.encarts_autorises then
    raise exception using message = 'ENCARTS_NON_AUTORISES', detail = 'Le club ne vous a pas ouvert la gestion de vos encarts.';
  end if;
  select c.secteur into v_secteur from public.comptes_sponsors c where c.id = v_compte;
  if v_secteur = 'jeux_argent' then
    raise exception using message = 'SECTEUR_EXCLU', detail = 'Les encarts ne sont pas proposés pour les jeux d''argent.';
  end if;
  v_decl := (v_secteur = 'alcool') and coalesce(p_declaration_non_alcool, false);
  if v_secteur = 'alcool' and not v_decl then
    raise exception using message = 'DECLARATION_REQUISE',
      detail = 'Cochez : cet encart ne fait pas de publicité pour une boisson alcoolique.';
  end if;

  -- Saisie.
  if num_nonnulls(v_logo, v_ban, v_acc, v_lien) = 0 then
    raise exception using message = 'ENCART_VIDE', detail = 'Ajoutez au moins un logo, une bannière, une accroche ou un lien.';
  end if;
  if v_logo is not null and not public.sponsor_visuel_encart_ok(v_logo, v_compte) then
    raise exception using message = 'VISUEL_INVALIDE', detail = 'Le logo doit être une image envoyée depuis votre espace.';
  end if;
  if v_ban is not null and not public.sponsor_visuel_encart_ok(v_ban, v_compte) then
    raise exception using message = 'VISUEL_INVALIDE', detail = 'La bannière doit être une image envoyée depuis votre espace.';
  end if;
  if v_acc is not null and (char_length(v_acc) > 80 or v_acc ~ '[[:cntrl:]]') then
    raise exception using message = 'ACCROCHE_INVALIDE', detail = 'L''accroche tient sur une ligne de 80 caractères au plus.';
  end if;
  if v_lien is not null
     and (char_length(v_lien) > 500
          or v_lien !~ '^https://[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}(:[0-9]{1,5})?([/?#][^[:space:]]*)?$') then
    raise exception using message = 'LIEN_INVALIDE', detail = 'Le lien doit commencer par https:// et viser un site (500 caractères au plus).';
  end if;
  if (select count(*) from public.sponsor_encarts e
       where e.sponsor_id = v_s.id and e.soumis_le > now() - interval '24 hours') >= 10 then
    raise exception using message = 'TROP_DE_SOUMISSIONS', detail = 'Vous avez soumis 10 encarts en 24 heures. Réessayez demain.';
  end if;

  -- R2 : la nouvelle soumission remplace celle qui attendait encore.
  update public.sponsor_encarts e
     set statut = 'archive', archive_le = now()
   where e.sponsor_id = v_s.id and e.statut = 'soumis';

  insert into public.sponsor_encarts
    (sponsor_id, logo_url, banniere_url, accroche, lien_url, declaration_non_alcool, statut, soumis_par)
  values
    (v_s.id, v_logo, v_ban, v_acc, v_lien, v_decl, 'soumis', v_uid)
  returning id into v_id;

  return query select v_id, 'soumis'::text;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- D. Club : file des encarts à valider, validation, refus (R2, R15).
-- ─────────────────────────────────────────────────────────────────────────
create function public.encarts_a_valider(p_club_id uuid)
returns table(encart_id uuid, sponsor_id uuid, entreprise text, saison text, soumis_le timestamptz,
              secteur_alcool boolean, declaration_non_alcool boolean,
              encarts_mode text, encarts_montant numeric, avant jsonb, apres jsonb)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if auth.uid() is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;
  if p_club_id is null or not public.sponsors_peut_acceder(p_club_id, false) then
    raise exception using message = 'ACCES_REFUSE', detail = 'Vous ne pouvez pas consulter les sponsors de ce club.';
  end if;

  return query
  select
    e.id,
    s.id,
    s.entreprise::text,
    s.saison::text,
    e.soumis_le,
    c.secteur = 'alcool',
    e.declaration_non_alcool,
    s.encarts_mode,
    s.encarts_montant::numeric,
    -- Ce que le bandeau montre aujourd'hui.
    jsonb_build_object(
      'source',       case when v.id is null then 'club' else 'encart' end,
      'logo_url',     coalesce(v.logo_url, s.logo_url),
      'banniere_url', coalesce(v.banniere_url, s.banniere_url),
      'lien_url',     coalesce(v.lien_url, s.lien_url),
      'accroche',     v.accroche),
    -- Ce qu'il montrera après validation (un champ vide garde celui de la fiche).
    jsonb_build_object(
      'source',       'encart',
      'logo_url',     coalesce(e.logo_url, s.logo_url),
      'banniere_url', coalesce(e.banniere_url, s.banniere_url),
      'lien_url',     coalesce(e.lien_url, s.lien_url),
      'accroche',     e.accroche)
  from public.sponsor_encarts e
  join public.sponsors s on s.id = e.sponsor_id
  join public.comptes_sponsors c on c.id = s.compte_sponsor_id
  left join lateral public.sponsor_encart_visible(s.id) v on true
  where s.club_id = p_club_id
    and e.statut = 'soumis'
    and s.cloture_le is null
    and c.secteur <> 'jeux_argent'
  order by e.soumis_le asc;
end;
$$;

create function public.valider_encart(p_encart_id uuid)
returns table(encart_id uuid, statut text)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_fiche   uuid;
  v_s       public.sponsors%rowtype;
  v_e       public.sponsor_encarts%rowtype;
  v_secteur text;
begin
  if auth.uid() is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;
  select e.sponsor_id into v_fiche from public.sponsor_encarts e where p_encart_id is not null and e.id = p_encart_id;
  select * into v_s from public.sponsors s where v_fiche is not null and s.id = v_fiche for update;
  if not found or not public.sponsors_peut_acceder(v_s.club_id, true) then
    raise exception using message = 'ACCES_REFUSE', detail = 'Vous ne pouvez pas valider cet encart.';
  end if;
  if public.outil_ferme('{}'::text[], '{finances}'::text[]) then
    raise exception using message = 'OUTIL_FERME', detail = 'L''outil Finances n''est pas inclus dans votre formule.';
  end if;
  select * into v_e from public.sponsor_encarts e where e.id = p_encart_id for update;
  if v_e.statut <> 'soumis' then
    raise exception using message = 'ENCART_DEJA_TRAITE', detail = 'Cet encart a déjà été traité ou remplacé.';
  end if;
  if v_s.cloture_le is not null then
    raise exception using message = 'PARTENARIAT_CLOTURE', detail = 'Ce partenariat est clôturé.';
  end if;
  select c.secteur into v_secteur from public.comptes_sponsors c
   where c.id = v_s.compte_sponsor_id and c.statut = 'actif';
  if v_secteur is null then
    raise exception using message = 'SPONSOR_DETACHE', detail = 'Ce sponsor n''a plus de compte actif rattaché à la fiche.';
  end if;
  if v_secteur = 'jeux_argent' then
    raise exception using message = 'SECTEUR_EXCLU', detail = 'Les encarts ne sont pas proposés pour les jeux d''argent.';
  end if;
  if v_secteur = 'alcool' and not v_e.declaration_non_alcool then
    raise exception using message = 'DECLARATION_REQUISE', detail = 'Le sponsor n''a pas fait la déclaration demandée pour l''alcool.';
  end if;

  -- L'ancien encart en ligne est archivé, le nouveau le remplace (R2).
  update public.sponsor_encarts e
     set statut = 'archive', archive_le = now()
   where e.sponsor_id = v_s.id and e.statut = 'en_ligne';
  update public.sponsor_encarts e
     set statut = 'en_ligne', traite_par = auth.uid(), traite_le = greatest(now(), e.soumis_le), motif_refus = null
   where e.id = v_e.id;

  return query select v_e.id, 'en_ligne'::text;
end;
$$;

create function public.refuser_encart(p_encart_id uuid, p_motif text)
returns table(encart_id uuid, statut text)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_fiche uuid;
  v_s     public.sponsors%rowtype;
  v_e     public.sponsor_encarts%rowtype;
  v_motif text := nullif(btrim(coalesce(p_motif, '')), '');
begin
  if auth.uid() is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;
  select e.sponsor_id into v_fiche from public.sponsor_encarts e where p_encart_id is not null and e.id = p_encart_id;
  select * into v_s from public.sponsors s where v_fiche is not null and s.id = v_fiche for update;
  if not found or not public.sponsors_peut_acceder(v_s.club_id, true) then
    raise exception using message = 'ACCES_REFUSE', detail = 'Vous ne pouvez pas refuser cet encart.';
  end if;
  if public.outil_ferme('{}'::text[], '{finances}'::text[]) then
    raise exception using message = 'OUTIL_FERME', detail = 'L''outil Finances n''est pas inclus dans votre formule.';
  end if;
  if v_motif is null then
    raise exception using message = 'MOTIF_REQUIS', detail = 'Indiquez au sponsor pourquoi l''encart est refusé.';
  end if;
  if char_length(v_motif) > 500 then
    raise exception using message = 'MOTIF_TROP_LONG', detail = 'Le motif fait au plus 500 caractères.';
  end if;
  select * into v_e from public.sponsor_encarts e where e.id = p_encart_id for update;
  if v_e.statut <> 'soumis' then
    raise exception using message = 'ENCART_DEJA_TRAITE', detail = 'Cet encart a déjà été traité ou remplacé.';
  end if;
  if v_s.cloture_le is not null then
    raise exception using message = 'PARTENARIAT_CLOTURE', detail = 'Ce partenariat est clôturé.';
  end if;

  update public.sponsor_encarts e
     set statut = 'refuse', motif_refus = v_motif, traite_par = auth.uid(), traite_le = greatest(now(), e.soumis_le)
   where e.id = v_e.id;

  return query select v_e.id, 'refuse'::text;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- E. Bandeau (réécrit) et affichages (R8).
-- ─────────────────────────────────────────────────────────────────────────
-- Même filtre qu'avant (membre du club, saison, « afficher au bandeau ») plus
-- les fiches clôturées exclues. Pour une fiche sans encart validé, les mêmes
-- valeurs qu'avant. Un champ vide de l'encart garde celui de la fiche.
drop function public.sponsors_bandeau(uuid, text);
create function public.sponsors_bandeau(p_club_id uuid, p_saison text)
returns table(id uuid, entreprise text, logo_url text, banniere_url text, lien_url text,
              ordre_bandeau integer, accroche text)
language sql
stable
security definer
set search_path = ''
as $$
  select
    s.id,
    s.entreprise::text,
    coalesce(e.logo_url, s.logo_url)::text,
    coalesce(e.banniere_url, s.banniere_url)::text,
    coalesce(e.lien_url, s.lien_url)::text,
    s.ordre_bandeau::integer,
    e.accroche::text
  from public.sponsors s
  left join lateral public.sponsor_encart_visible(s.id) e on true
  where public.sponsors_est_membre_club(p_club_id)
    and s.club_id = p_club_id
    and s.saison = p_saison
    and s.afficher_bandeau = true
    and s.cloture_le is null
  order by s.ordre_bandeau asc, s.created_at asc nulls last, s.id asc
$$;
comment on function public.sponsors_bandeau(uuid, text) is
  'digital-football:sponsors-phase1 — bandeau partenaires : 7 champs publics, membres du club uniquement ; étape 3 bloc 2 : encart validé, accroche, fiches clôturées exclues';

-- Un affichage par fiche et par jour pour chaque navigateur (le navigateur ne
-- rappelle pas la fonction le même jour, bloc 8). Côté base : membres du club
-- seulement, fiches réellement au bandeau (même club, même saison, même
-- filtre que sponsors_bandeau), 30 fiches au plus par appel, et
-- plafond par jour de 3 affichages par personne du club (téléphone,
-- ordinateur, tablette) pour qu'on ne puisse pas gonfler les chiffres.
create function public.compter_affichages(p_club_id uuid, p_saison text, p_sponsor_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_jour    date := public.avantages_aujourdhui();
  v_plafond int;
  v_n       int;
begin
  if auth.uid() is null then
    raise exception using message = 'NON_CONNECTE', detail = 'Vous devez être connecté.';
  end if;
  if p_club_id is null or not public.sponsors_est_membre_club(p_club_id) then
    raise exception using message = 'ACCES_REFUSE', detail = 'Vous ne faites pas partie de ce club.';
  end if;
  if p_sponsor_ids is null or cardinality(p_sponsor_ids) = 0 then
    return 0;
  end if;
  if cardinality(p_sponsor_ids) > 30 then
    raise exception using message = 'TROP_DE_SPONSORS', detail = '30 sponsors au plus par appel.';
  end if;
  v_plafond := greatest(3, 3 * public.sponsors_nb_membres_club(p_club_id));

  with cibles as (
    select distinct s.id
    from public.sponsors s
    where s.id = any (p_sponsor_ids)
      and s.club_id = p_club_id
      and s.saison = p_saison
      and s.afficher_bandeau = true
      and s.cloture_le is null
  ),
  ecrit as (
    insert into public.sponsor_affichages_jour as a (sponsor_id, jour, nombre)
    select c.id, v_jour, 1 from cibles c
    on conflict (sponsor_id, jour) do update
      set nombre = a.nombre + 1
      where a.nombre < v_plafond
    returning 1
  )
  select count(*)::int into v_n from ecrit;
  return v_n;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- F. Total dû et versions (R7).
-- ─────────────────────────────────────────────────────────────────────────

-- Déclencheur des versions : le mode et le montant des encarts comptent
-- comme le montant du contrat. Le reste est identique à l'étape 1.
create or replace function public.sponsors_contrat_version_maj()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_old jsonb;
  v_new jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object('id', e->'id', 'label', e->'label', 'echeance', e->'echeance')
                            order by coalesce(e->>'id', ''), coalesce(e->>'label', ''), coalesce(e->>'echeance', '')),
                  '[]'::jsonb)
    into v_old
  from jsonb_array_elements(case when jsonb_typeof(old.contreparties_suivi) = 'array'
                                 then old.contreparties_suivi else '[]'::jsonb end) e;
  select coalesce(jsonb_agg(jsonb_build_object('id', e->'id', 'label', e->'label', 'echeance', e->'echeance')
                            order by coalesce(e->>'id', ''), coalesce(e->>'label', ''), coalesce(e->>'echeance', '')),
                  '[]'::jsonb)
    into v_new
  from jsonb_array_elements(case when jsonb_typeof(new.contreparties_suivi) = 'array'
                                 then new.contreparties_suivi else '[]'::jsonb end) e;

  if new.montant_contrat is distinct from old.montant_contrat
     or new.date_signature  is distinct from old.date_signature
     or new.date_fin        is distinct from old.date_fin
     or new.niveau_id       is distinct from old.niveau_id
     or new.encarts_mode    is distinct from old.encarts_mode
     or new.encarts_montant is distinct from old.encarts_montant
     or v_new is distinct from v_old then
    new.contrat_version     := old.contrat_version + 1;
    new.contrat_confirme_le := null;
  end if;
  return new;
end;
$$;
comment on function public.sponsors_contrat_version_maj() is
  'digital-football:espace-sponsor-etape1 — version du contrat +1 et confirmation effacée si montant, dates, niveau ou contreparties (libellé, échéance) changent ; étape 3 bloc 2 : mode et montant des encarts aussi';

-- Chiffres partagés : « montant_contrat » devient le total dû (contrat +
-- encarts payants), base du retour sur investissement. Seule la ligne
-- x_montant change par rapport à l'étape 2.
create or replace function public.stats_partenariat(p_sponsor_id uuid, p_periode text, p_debut date DEFAULT NULL::date, p_fin date DEFAULT NULL::date)
 RETURNS TABLE(entreprise text, club_nom text, saison text, debut date, fin date, ca numeric, remises numeric, encaisse numeric, passages integer, passages_annules integer, panier_moyen numeric, adherents_moins_de_5 boolean, adherents_au_moins integer, adherents_partiel boolean, montant_contrat numeric, roi numeric, contreparties_faites integer, contreparties_prevues integer, par_mois jsonb)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_fiche   uuid;
  v_club    uuid;
  v_compte  uuid;
  v_sign    date;
  v_dfin    date;
  v_saison  text;
  v_cree    timestamptz;
  v_d       date;
  v_f       date;
  v_de      timestamptz;
  v_a       timestamptz;
begin
  select x.fiche, x.club, x.compte into v_fiche, v_club, v_compte
  from public.stats_fiche_acces(p_sponsor_id) x;

  select s.date_signature, s.date_fin, s.saison, s.created_at into v_sign, v_dfin, v_saison, v_cree
  from public.sponsors s where s.id = v_fiche;

  -- Début du contrat : signature, sinon 1er juillet de la saison de la fiche,
  -- sinon jour de création de la fiche.
  select b.debut, b.fin into v_d, v_f
  from public.stats_bornes(
         p_periode, p_debut, p_fin,
         coalesce(v_sign,
                  case when v_saison ~ '^[0-9]{4}-[0-9]{4}$' then make_date(left(v_saison, 4)::int, 7, 1) end,
                  (v_cree at time zone 'Europe/Paris')::date),
         v_dfin) b;
  v_de := v_d::timestamp at time zone 'Europe/Paris';
  v_a  := (v_f + 1)::timestamp at time zone 'Europe/Paris';

  return query
  with
  fiches_p as (
    select s.id
    from public.sponsors s
    where s.club_id = v_club
      and (s.id = v_fiche or (v_compte is not null and s.compte_sponsor_id = v_compte))
  ),
  achats as (
    select sp.montant, sp.remise_appliquee, sp.adherent_id, sp.annule_le,
           date_trunc('month', sp.cree_le at time zone 'Europe/Paris') as x_mois
    from public.sponsor_passages sp
    where sp.club_id = v_club
      and (sp.compte_sponsor_id = v_compte or sp.sponsor_id in (select fp.id from fiches_p fp))
      and sp.cree_le >= v_de
      and sp.cree_le <  v_a
  ),
  tot as (
    select coalesce(sum(a.montant) filter (where a.annule_le is null), 0)          as x_ca,
           coalesce(sum(a.remise_appliquee) filter (where a.annule_le is null), 0) as x_rem,
           (count(*) filter (where a.annule_le is null))::int                      as x_n,
           (count(*) filter (where a.annule_le is not null))::int                  as x_annules,
           (count(distinct a.adherent_id) filter (where a.annule_le is null))::int as x_adh,
           coalesce(bool_or(a.adherent_id is null) filter (where a.annule_le is null), false) as x_partiel
    from achats a
  ),
  mois as (
    select m.m as x_mois,
           coalesce(sum(a.montant), 0)          as x_ca,
           coalesce(sum(a.remise_appliquee), 0) as x_rem,
           count(a.montant)::int                as x_n
    from generate_series(date_trunc('month', v_d::timestamp), date_trunc('month', v_f::timestamp), interval '1 month') m(m)
    left join achats a on a.x_mois = m.m and a.annule_le is null
    group by m.m
  ),
  fiche as (
    select s.entreprise as x_ent, s.saison as x_saison,
           case when s.montant_contrat is null and s.encarts_montant = 0 then null
                else coalesce(s.montant_contrat, 0) + s.encarts_montant end as x_montant,
           s.club_id as x_club,
           case when jsonb_typeof(to_jsonb(s.contreparties_suivi)) = 'array'
                then to_jsonb(s.contreparties_suivi) else '[]'::jsonb end as x_cps
    from public.sponsors s
    where s.id = v_fiche
  )
  select
    f.x_ent::text,
    pr.club::text,
    f.x_saison::text,
    v_d,
    v_f,
    t.x_ca,
    t.x_rem,
    t.x_ca - t.x_rem,
    t.x_n,
    t.x_annules,
    case when t.x_n > 0 then round(t.x_ca / t.x_n, 2) end,
    t.x_adh < 5,
    case when t.x_adh >= 5 then (t.x_adh / 5) * 5 end,
    t.x_partiel,
    f.x_montant::numeric,
    case when coalesce(f.x_montant, 0) > 0 then round(t.x_ca / f.x_montant, 2) end,
    (select count(*)::int from jsonb_array_elements(f.x_cps) e(v)
      where jsonb_typeof(e.v) = 'object' and e.v ->> 'statut' = 'fait'),
    (select count(*)::int from jsonb_array_elements(f.x_cps) e(v)
      where jsonb_typeof(e.v) = 'object'),
    coalesce((select jsonb_agg(jsonb_build_object('mois', to_char(mo.x_mois, 'YYYY-MM'), 'ca', mo.x_ca,
                                                  'remises', mo.x_rem, 'passages', mo.x_n)
                               order by mo.x_mois)
              from mois mo), '[]'::jsonb)
  from fiche f
  cross join tot t
  left join public.profiles pr on pr.id = f.x_club;
end;
$function$;
comment on function public.stats_partenariat(uuid, text, date, date) is
  'digital-football:espace-sponsor-etape2 ; étape 3 bloc 2 : montant_contrat = contrat + encarts payants';

-- Fiche vue par le sponsor : reste dû sur le total ; 5 colonnes ajoutées à
-- la fin. Le reste est identique à l'étape 1.
drop function public.fiche_club_sponsor(uuid);
create function public.fiche_club_sponsor(p_sponsor_id uuid)
 RETURNS TABLE(sponsor_id uuid, entreprise text, saison text, club_nom text, club_avatar_url text, club_couleur text, date_signature date, date_fin date, montant_contrat numeric, paiements jsonb, total_verse numeric, reste_du numeric, documents jsonb, niveau_nom text, niveau_couleur text, niveau_contreparties jsonb, privileges jsonb, statut_contrat text, demande_renouvellement boolean, contrat_version integer, contrat_confirme_le timestamp with time zone,
               encarts_autorises boolean, encarts_mode text, encarts_montant numeric, total_du numeric, cloture_le timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with
  moi as (
    select public.sponsor_compte_gerant_id() as compte_id
  ),
  f as (
    select s.*,
           case when jsonb_typeof(to_jsonb(s.paiements)) = 'array'
                then to_jsonb(s.paiements) else '[]'::jsonb end as pay,
           case when jsonb_typeof(to_jsonb(s.contreparties_suivi)) = 'array'
                then to_jsonb(s.contreparties_suivi) else '[]'::jsonb end as cps,
           case when jsonb_typeof(to_jsonb(s.documents)) = 'array'
                then to_jsonb(s.documents) else '[]'::jsonb end as docs,
           coalesce(s.montant_contrat, 0) + s.encarts_montant as du
    from public.sponsors s
    cross join moi
    where p_sponsor_id is not null
      and moi.compte_id is not null
      and s.id = p_sponsor_id
      and s.compte_sponsor_id = moi.compte_id
  ),
  verse as (
    -- Même lecture que l'écran du club (Number(montant) || 0) : nombre, ou
    -- texte qui est un nombre écrit avec un point ; tout le reste compte 0.
    select coalesce(sum(
             case
               when jsonb_typeof(e.v -> 'montant') = 'number' then (e.v ->> 'montant')::numeric
               when jsonb_typeof(e.v -> 'montant') = 'string'
                    and btrim(e.v ->> 'montant') ~ '^-?[0-9]+(\.[0-9]+)?$' then btrim(e.v ->> 'montant')::numeric
               else 0
             end), 0) as total
    from f, jsonb_array_elements(f.pay) e(v)
    where jsonb_typeof(e.v) = 'object'
  )
  select
    f.id,
    f.entreprise::text,
    f.saison::text,
    p.club::text,
    p.avatar_url::text,
    p.couleur_principale::text,
    f.date_signature,
    f.date_fin,
    f.montant_contrat::numeric,
    coalesce((
      select jsonb_agg(jsonb_build_object('date', e.v -> 'date', 'mode', e.v -> 'mode', 'montant', e.v -> 'montant')
                       order by e.n)
      from jsonb_array_elements(f.pay) with ordinality e(v, n)
      where jsonb_typeof(e.v) = 'object'
    ), '[]'::jsonb),
    verse.total,
    greatest(0, f.du - verse.total),
    coalesce((
      select jsonb_agg(jsonb_build_object('label', e.v -> 'label', 'url', e.v -> 'url') order by e.n)
      from jsonb_array_elements(f.docs) with ordinality e(v, n)
      where jsonb_typeof(e.v) = 'object'
    ), '[]'::jsonb),
    n.nom::text,
    n.couleur::text,
    to_jsonb(coalesce(n.contreparties, '{}'::text[])),
    coalesce((
      select jsonb_agg(jsonb_build_object('id', e.v -> 'id', 'label', e.v -> 'label', 'echeance', e.v -> 'echeance',
                                          'statut', e.v -> 'statut', 'preuve_url', e.v -> 'preuve_url')
                       order by e.n)
      from jsonb_array_elements(f.cps) with ordinality e(v, n)
      where jsonb_typeof(e.v) = 'object'
    ), '[]'::jsonb),
    case
      when f.cloture_le is not null then 'cloture'
      when f.date_fin is not null and f.date_fin < current_date then 'termine'
      when coalesce(f.demande_renouvellement, false)
           or (f.date_fin is not null and f.date_fin <= current_date + 60) then 'a_renouveler'
      else 'actif'
    end,
    coalesce(f.demande_renouvellement, false),
    f.contrat_version,
    f.contrat_confirme_le,
    f.encarts_autorises,
    f.encarts_mode::text,
    f.encarts_montant::numeric,
    f.du::numeric,
    f.cloture_le
  from f
  cross join verse
  left join public.profiles p on p.id = f.club_id
  left join public.niveaux_partenariat n on n.id = f.niveau_id and n.club_id = f.club_id
$function$;
comment on function public.fiche_club_sponsor(uuid) is
  'digital-football:espace-sponsor-etape1 — sponsor : contrat, versements, documents et privilèges d''une fiche rattachée ; étape 3 bloc 2 : encarts, total dû, clôture';

-- ─────────────────────────────────────────────────────────────────────────
-- G. Audience partagée (R9) : mêmes droits, mêmes périodes et mêmes fiches
--    que stats_partenariat. Taux de clic calculé sur les jours où les
--    affichages étaient comptés.
-- ─────────────────────────────────────────────────────────────────────────
create function public.stats_audience_partenariat(p_sponsor_id uuid, p_periode text,
                                                  p_debut date default null, p_fin date default null)
returns table(debut date, fin date, affichages integer, clics_banniere integer, clics_bouton integer,
              clics integer, taux_clic numeric, affichages_depuis date, par_mois jsonb)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_fiche   uuid;
  v_club    uuid;
  v_compte  uuid;
  v_sign    date;
  v_dfin    date;
  v_saison  text;
  v_cree    timestamptz;
  v_d       date;
  v_f       date;
  v_de      timestamptz;
  v_a       timestamptz;
begin
  select x.fiche, x.club, x.compte into v_fiche, v_club, v_compte
  from public.stats_fiche_acces(p_sponsor_id) x;

  select s.date_signature, s.date_fin, s.saison, s.created_at into v_sign, v_dfin, v_saison, v_cree
  from public.sponsors s where s.id = v_fiche;

  -- Mêmes bornes que stats_partenariat.
  select b.debut, b.fin into v_d, v_f
  from public.stats_bornes(
         p_periode, p_debut, p_fin,
         coalesce(v_sign,
                  case when v_saison ~ '^[0-9]{4}-[0-9]{4}$' then make_date(left(v_saison, 4)::int, 7, 1) end,
                  (v_cree at time zone 'Europe/Paris')::date),
         v_dfin) b;
  v_de := v_d::timestamp at time zone 'Europe/Paris';
  v_a  := (v_f + 1)::timestamp at time zone 'Europe/Paris';

  return query
  with
  fiches_p as (
    select s.id
    from public.sponsors s
    where s.club_id = v_club
      and (s.id = v_fiche or (v_compte is not null and s.compte_sponsor_id = v_compte))
  ),
  depuis as (
    select min(a.jour) as x_j
    from public.sponsor_affichages_jour a
    where a.sponsor_id in (select fp.id from fiches_p fp)
  ),
  aff as (
    select a.jour as x_jour, a.nombre as x_n
    from public.sponsor_affichages_jour a
    where a.sponsor_id in (select fp.id from fiches_p fp)
      and a.jour between v_d and v_f
  ),
  clk as (
    select c.type as x_type, (c.created_at at time zone 'Europe/Paris')::date as x_jour
    from public.sponsor_clics_log c
    where c.club_id = v_club
      and c.sponsor_id in (select fp.id from fiches_p fp)
      and c.created_at >= v_de
      and c.created_at <  v_a
  ),
  tot as (
    select coalesce((select sum(a.x_n) from aff a), 0)::int                          as x_aff,
           (select count(*) from clk k where k.x_type = 'banniere')::int              as x_ban,
           (select count(*) from clk k where k.x_type = 'cta')::int                   as x_cta,
           (select count(*) from clk k)::int                                          as x_clk,
           (select count(*) from clk k, depuis d where d.x_j is not null and k.x_jour >= d.x_j)::int as x_clk_compte
  ),
  mois as (
    select m.m as x_mois,
           coalesce((select sum(a.x_n) from aff a where date_trunc('month', a.x_jour::timestamp) = m.m), 0)::int as x_aff,
           (select count(*) from clk k where date_trunc('month', k.x_jour::timestamp) = m.m)::int                as x_clk
    from generate_series(date_trunc('month', v_d::timestamp), date_trunc('month', v_f::timestamp), interval '1 month') m(m)
  )
  select
    v_d,
    v_f,
    t.x_aff,
    t.x_ban,
    t.x_cta,
    t.x_clk,
    case when t.x_aff > 0 then round(100.0 * t.x_clk_compte / t.x_aff, 1) end,
    d.x_j,
    coalesce((select jsonb_agg(jsonb_build_object('mois', to_char(mo.x_mois, 'YYYY-MM'),
                                                  'affichages', mo.x_aff, 'clics', mo.x_clk)
                               order by mo.x_mois)
              from mois mo), '[]'::jsonb)
  from tot t
  cross join depuis d;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- H. Droits et marqueurs.
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_f text;
begin
  -- Appelées par l'appli : utilisateurs connectés seulement.
  foreach v_f in array array[
    'public.regler_encarts_sponsor(uuid,boolean,text,numeric)',
    'public.mon_encart_sponsor(uuid)',
    'public.soumettre_encart(uuid,text,text,text,text,boolean)',
    'public.encarts_a_valider(uuid)',
    'public.valider_encart(uuid)',
    'public.refuser_encart(uuid,text)',
    'public.compter_affichages(uuid,text,uuid[])',
    'public.stats_audience_partenariat(uuid,text,date,date)',
    'public.sponsors_bandeau(uuid,text)',
    'public.fiche_club_sponsor(uuid)'] loop
    execute format('revoke all on function %s from public, anon', v_f);
    execute format('grant execute on function %s to authenticated', v_f);
  end loop;
  -- Internes : personne d'autre que les fonctions elles-mêmes.
  foreach v_f in array array[
    'public.sponsor_encart_visible(uuid)',
    'public.sponsor_encart_json(public.sponsor_encarts)',
    'public.sponsor_visuel_encart_ok(text,uuid)',
    'public.sponsors_nb_membres_club(uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated', v_f);
  end loop;
  -- Marqueur de l'étape 3 sur les nouvelles fonctions (pas sur les
  -- fonctions reprises, qui gardent le leur).
  foreach v_f in array array[
    'public.regler_encarts_sponsor(uuid,boolean,text,numeric)',
    'public.mon_encart_sponsor(uuid)',
    'public.soumettre_encart(uuid,text,text,text,text,boolean)',
    'public.encarts_a_valider(uuid)',
    'public.valider_encart(uuid)',
    'public.refuser_encart(uuid,text)',
    'public.compter_affichages(uuid,text,uuid[])',
    'public.stats_audience_partenariat(uuid,text,date,date)'] loop
    execute format('comment on function %s is %L', v_f, 'digital-football:espace-sponsor-etape3');
  end loop;
  foreach v_f in array array[
    'public.sponsor_encart_visible(uuid)',
    'public.sponsor_encart_json(public.sponsor_encarts)',
    'public.sponsor_visuel_encart_ok(text,uuid)',
    'public.sponsors_nb_membres_club(uuid)'] loop
    execute format('comment on function %s is %L', v_f, 'digital-football:espace-sponsor-etape3 (interne)');
  end loop;
end $$;

-- ─────────────────────────────────────────────────────────────────────────
-- I. Contrôles finaux (tout est annulé si l'un échoue).
-- ─────────────────────────────────────────────────────────────────────────
do $$
declare
  v_f   text;
  v_p   oid;
  v_r   text;
begin
  -- Toutes les fonctions du bloc : SECURITY DEFINER (sauf le JSON, qui ne lit
  -- rien), search_path vide, droits attendus.
  foreach v_f in array array[
    'public.regler_encarts_sponsor(uuid,boolean,text,numeric)',
    'public.mon_encart_sponsor(uuid)',
    'public.soumettre_encart(uuid,text,text,text,text,boolean)',
    'public.encarts_a_valider(uuid)',
    'public.valider_encart(uuid)',
    'public.refuser_encart(uuid,text)',
    'public.compter_affichages(uuid,text,uuid[])',
    'public.stats_audience_partenariat(uuid,text,date,date)',
    'public.sponsors_bandeau(uuid,text)',
    'public.fiche_club_sponsor(uuid)',
    'public.stats_partenariat(uuid,text,date,date)',
    'public.sponsor_encart_visible(uuid)',
    'public.sponsor_encart_json(public.sponsor_encarts)',
    'public.sponsor_visuel_encart_ok(text,uuid)',
    'public.sponsors_nb_membres_club(uuid)'] loop
    v_p := to_regprocedure(v_f);
    if v_p is null then
      raise exception 'ARRÊT : % absente.', v_f;
    end if;
    if not coalesce((select 'search_path=""' = any (proconfig) from pg_proc where oid = v_p), false) then
      raise exception 'ARRÊT : % sans search_path vide.', v_f;
    end if;
    if v_f <> 'public.sponsor_encart_json(public.sponsor_encarts)'
       and not (select prosecdef from pg_proc where oid = v_p) then
      raise exception 'ARRÊT : % n''est pas SECURITY DEFINER.', v_f;
    end if;
    if has_function_privilege('anon', v_p, 'EXECUTE') then
      raise exception 'ARRÊT : anon peut exécuter %.', v_f;
    end if;
    if exists (select 1 from pg_proc, aclexplode(coalesce(proacl, acldefault('f', proowner))) a
               where oid = v_p and a.grantee = 0 and a.privilege_type = 'EXECUTE') then
      raise exception 'ARRÊT : tout le monde (public) peut exécuter %.', v_f;
    end if;
    -- Aucune fonction ne renvoie de note, de jeton ni de contact du club.
    if pg_get_function_result(v_p) ~* '(notes|acces_token|contact_|email|telephone|soumis_par|traite_par)' then
      raise exception 'ARRÊT : % renvoie une donnée privée.', v_f;
    end if;
  end loop;
  foreach v_f in array array[
    'public.regler_encarts_sponsor(uuid,boolean,text,numeric)',
    'public.mon_encart_sponsor(uuid)',
    'public.soumettre_encart(uuid,text,text,text,text,boolean)',
    'public.encarts_a_valider(uuid)',
    'public.valider_encart(uuid)',
    'public.refuser_encart(uuid,text)',
    'public.compter_affichages(uuid,text,uuid[])',
    'public.stats_audience_partenariat(uuid,text,date,date)',
    'public.sponsors_bandeau(uuid,text)',
    'public.fiche_club_sponsor(uuid)',
    'public.stats_partenariat(uuid,text,date,date)'] loop
    if not has_function_privilege('authenticated', to_regprocedure(v_f), 'EXECUTE') then
      raise exception 'ARRÊT : les utilisateurs connectés ne peuvent pas exécuter %.', v_f;
    end if;
  end loop;
  foreach v_f in array array[
    'public.sponsor_encart_visible(uuid)',
    'public.sponsor_encart_json(public.sponsor_encarts)',
    'public.sponsor_visuel_encart_ok(text,uuid)',
    'public.sponsors_nb_membres_club(uuid)'] loop
    if has_function_privilege('authenticated', to_regprocedure(v_f), 'EXECUTE') then
      raise exception 'ARRÊT : la fonction interne % est ouverte aux utilisateurs.', v_f;
    end if;
  end loop;
  -- Le corps des nouvelles fonctions ne lit ni notes, ni jeton, ni contacts.
  if exists (select 1 from pg_proc
             where obj_description(oid, 'pg_proc') like 'digital-football:espace-sponsor-etape3%'
               and prosrc ~* '(\.notes|acces_token|contact_)') then
    raise exception 'ARRÊT : une fonction de l''étape 3 lit une donnée privée.';
  end if;
  if (select count(*) from pg_proc
      where obj_description(oid, 'pg_proc') like 'digital-football:espace-sponsor-etape3%') <> 12 then
    raise exception 'ARRÊT : 12 fonctions marquées étape 3 attendues.';
  end if;

  -- Bandeau : 7 colonnes, les 6 d'avant dans le même ordre, puis l'accroche.
  if pg_get_function_result('public.sponsors_bandeau(uuid,text)'::regprocedure)
     is distinct from 'TABLE(id uuid, entreprise text, logo_url text, banniere_url text, lien_url text, ordre_bandeau integer, accroche text)' then
    raise exception 'ARRÊT : colonnes du bandeau inattendues.';
  end if;
  -- Fiche sponsor : les 21 colonnes d'avant dans le même ordre, puis 5.
  if pg_get_function_result('public.fiche_club_sponsor(uuid)'::regprocedure) not like
     'TABLE(sponsor_id uuid, entreprise text, saison text, club_nom text, club_avatar_url text, club_couleur text, date_signature date, date_fin date, montant_contrat numeric, paiements jsonb, total_verse numeric, reste_du numeric, documents jsonb, niveau_nom text, niveau_couleur text, niveau_contreparties jsonb, privileges jsonb, statut_contrat text, demande_renouvellement boolean, contrat_version integer, contrat_confirme_le timestamp with time zone, encarts_autorises boolean, encarts_mode text, encarts_montant numeric, total_du numeric, cloture_le timestamp with time zone)' then
    raise exception 'ARRÊT : colonnes de fiche_club_sponsor inattendues.';
  end if;
  -- Chiffres : signature inchangée.
  if pg_get_function_result('public.stats_partenariat(uuid,text,date,date)'::regprocedure) not like
     'TABLE(entreprise text, club_nom text, saison text, debut date, fin date, ca numeric, remises numeric, encaisse numeric, passages integer, passages_annules integer, panier_moyen numeric, adherents_moins_de_5 boolean, adherents_au_moins integer, adherents_partiel boolean, montant_contrat numeric, roi numeric, contreparties_faites integer, contreparties_prevues integer, par_mois jsonb)' then
    raise exception 'ARRÊT : signature de stats_partenariat modifiée.';
  end if;

  -- Déclencheur des versions : en place et attentif aux encarts.
  if not exists (select 1 from pg_trigger where tgrelid = 'public.sponsors'::regclass
                   and tgname = 'sponsors_contrat_version' and not tgisinternal and tgenabled = 'O')
     or (select prosrc from pg_proc where oid = 'public.sponsors_contrat_version_maj()'::regprocedure)
        !~ 'encarts_mode.*encarts_montant' then
    raise exception 'ARRÊT : déclencheur des versions incomplet.';
  end if;

  -- Aujourd'hui : aucun encart, donc le bandeau montre exactement les mêmes
  -- visuels qu'avant pour toutes les fiches.
  if exists (select 1 from public.sponsors s, lateral public.sponsor_encart_visible(s.id) e) then
    raise exception 'ARRÊT : un encart serait affiché alors qu''aucun n''a été validé.';
  end if;

  -- Tables du bloc 1 toujours fermées.
  foreach v_f in array array['sponsor_encarts','sponsor_affichages_jour','sponsor_contrat_versions'] loop
    foreach v_r in array array['anon','authenticated','public'] loop
      if has_table_privilege(v_r, 'public.' || v_f, 'SELECT')
         or has_table_privilege(v_r, 'public.' || v_f, 'INSERT')
         or has_table_privilege(v_r, 'public.' || v_f, 'UPDATE')
         or has_table_privilege(v_r, 'public.' || v_f, 'DELETE') then
        raise exception 'ARRÊT : % a un droit direct sur %.', v_r, v_f;
      end if;
    end loop;
  end loop;
end $$;

commit;
