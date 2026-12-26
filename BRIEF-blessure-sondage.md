# BRIEF : Blessure déclarée dans le sondage, reliée à la rubrique Santé

Date : 2026-12-26. Décisions de Kevin du jour + valeurs par défaut marquées (défaut).

## But
Quand un joueur répond « Blessé » à un sondage, il situe sa blessure (zone du corps). Une blessure apparaît alors dans Santé de l'éducateur, sans ressaisie. La reprise est suivie.

## Décisions de Kevin
- Un joueur blessé l'est pour toutes ses équipes : la blessure est créée pour chacune de ses équipes (une ligne `blessures` par `equipe_joueur_id`, car la table est rattachée à une équipe).
- Données de santé réservées à l'éducateur.
- Pas de statut « à confirmer » : la blessure arrive directement « en cours ». Le fait de devoir situer la zone aide le joueur à voir son erreur. Joueur ou éducateur peuvent corriger ou supprimer.

## Défauts proposés (à confirmer ou corriger)
- Champ zone du corps affiché au clic sur « Blessé » : mêmes zones que Santé, plus ischio-jambiers, fessier, abdos, épaule, etc. Liste commune sondage + Santé (une seule source). Gravité facultative (défaut : légère).
- Pas de doublon : si une blessure non guérie existe déjà pour cette zone, le sondage ne crée rien.
- Reprise : réponse « Présent » après une blessure en cours = alerte à l'éducateur « Reprise possible ? », clôture en un clic par lui (statut et date de retour effective). Pas de clôture automatique.
- Périmètre : sondage de la semaine (`SondageSemaine`) et sondage de catégorie (`SondageCategorie`).
- Étiquette « Déclarée via sondage » sur la carte dans Santé.

## Points relevés dans le code (2026-12-26)
- Aujourd'hui le joueur peut LIRE et DÉCLARER (INSERT) ses blessures, mais pas les MODIFIER ni les SUPPRIMER : seul l'éducateur le peut (`educateur_gere_blessures`). Il faut ajouter UPDATE et DELETE pour le joueur sur ses propres blessures, avec GRANT par colonne (règle feedback_colonnes_grants).
- Les parents ont aujourd'hui un droit de lecture sur `blessures` (`parent_lit_blessures`) : à réexaminer face à « réservé à l'éducateur » (décision de Kevin à prendre).
- Le joueur lit ses propres blessures (`joueur_lit_blessures`) : à garder ? (défaut : oui, c'est la sienne).
- Le sondage écrit dans `disponibilites` (statut `blesse`). Il faut un lien blessure ↔ réponse (colonne d'origine ou identifiant de la réponse).
- Plusieurs équipes : le joueur répond à un sondage par équipe ; la blessure doit être créée pour toutes ses équipes, pas seulement celle du sondage.

## Risques
- Base de données : SQL relu et exécuté par Kevin, sauvegarde avant (`~/Sauvegardes-DigitalFootball/sauvegarder.sh`).
- Aucun emoji décoratif dans les nouveaux écrans.

## Découpage pressenti
Bloc SQL (Opus) puis écrans joueur (zone dans le sondage) puis écrans éducateur (étiquette, alerte de reprise). À préciser par `/plan`.
