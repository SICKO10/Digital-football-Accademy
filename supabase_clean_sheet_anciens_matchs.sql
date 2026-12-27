-- Clean sheets des matchs déjà saisis, d'après le score enregistré.
-- Règle (la même que l'espace éducateur depuis le 27/12/2026) :
-- clean sheet = l'équipe n'a encaissé aucun but (victoire ou 0-0)
-- ET le joueur a participé (case cochée ou minutes > 0).
-- Les matchs sans score enregistré ne sont pas touchés.
-- Contrôle fait avant (lecture seule) : 104 lignes à corriger, toutes des
-- clean sheets ajoutés, aucun retiré.
-- À lancer après la sauvegarde (~/Sauvegardes-DigitalFootball/sauvegarder.sh).

update stats_match s
set clean_sheet = ((coalesce(s.a_participe, false) or coalesce(s.minutes, 0) > 0) and m.score_eux = 0)
from matchs_equipe m
where m.id = s.match_id
  and m.score_eux is not null
  and s.clean_sheet is distinct from ((coalesce(s.a_participe, false) or coalesce(s.minutes, 0) > 0) and m.score_eux = 0);

-- Vérification : doit afficher 0.
select count(*) as reste_a_corriger
from stats_match s
join matchs_equipe m on m.id = s.match_id
where m.score_eux is not null
  and s.clean_sheet is distinct from ((coalesce(s.a_participe, false) or coalesce(s.minutes, 0) > 0) and m.score_eux = 0);
