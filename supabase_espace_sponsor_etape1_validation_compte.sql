-- Espace sponsor, étape 1 — VALIDATION MANUELLE d'un compte sponsor en attente (D9).
--
-- À quoi ça sert : un compte du secteur alcool ou jeux d'argent est créé
-- « en attente de validation ». Tant qu'il l'est, le sponsor ne voit aucun
-- club et ne peut accepter aucune invitation. Ce fichier change son statut.
--
-- Mode d'emploi :
--   1. Lancer le fichier tel quel : il ne modifie RIEN et affiche dans
--      l'erreur la liste des comptes en attente (identifiant, raison
--      sociale, secteur, SIRET, date).
--   2. Copier l'identifiant du compte choisi entre les guillemets de
--      v_compte_id ci-dessous, choisir la décision ('actif' pour valider,
--      'refuse' pour refuser), puis relancer.
--   3. Le message « Compte … : statut actif » confirme le changement.
--
-- Ne touche qu'un seul compte, et seulement s'il est en attente.

do $$
declare
  v_compte_id text := '';        -- coller ici l'identifiant du compte
  v_decision  text := 'actif';   -- 'actif' (valider) ou 'refuse'
  v_liste     text;
  v_nom       text;
begin
  if v_decision not in ('actif', 'refuse') then
    raise exception 'ARRÊT : décision « % » inconnue (actif ou refuse). Rien n''a été modifié.', v_decision;
  end if;

  if btrim(v_compte_id) = '' then
    select string_agg(format('%s | %s | %s | SIRET %s | créé le %s',
                             c.id, c.raison_sociale, c.secteur, c.siret,
                             to_char(c.created_at at time zone 'Europe/Paris', 'DD/MM/YYYY HH24:MI')),
                      E'\n' order by c.created_at)
      into v_liste
    from public.comptes_sponsors c
    where c.statut = 'en_attente_validation';
    raise exception E'Rien n''a été modifié. Comptes en attente :\n%',
      coalesce(v_liste, '(aucun compte en attente)');
  end if;

  update public.comptes_sponsors c
     set statut = v_decision,
         statut_modifie_le = now()
   where c.id = btrim(v_compte_id)::uuid
     and c.statut = 'en_attente_validation'
  returning c.raison_sociale into v_nom;

  if v_nom is null then
    raise exception 'ARRÊT : aucun compte en attente avec l''identifiant %. Rien n''a été modifié.', v_compte_id;
  end if;

  raise notice 'Compte % (%) : statut %.', v_compte_id, v_nom, v_decision;
end $$;
