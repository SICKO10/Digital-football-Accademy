# PLAN : nouvelle note de la carte joueur (ratios par match)

Statut : étape C faite et en production le 2026-12-27 (commit f478a77). Build OK, 15 tests de la note sur 15. Les 10 échecs de `npm test` (outils, Stripe) existaient déjà avant. Poste de l'éducateur appliqué à l'onglet Mes statistiques (point 6). Reste : contrôle écran par Kevin, et basculer les autres écrans qui lisent encore le poste du profil (liste au point 6) si Kevin le veut.

## 6. À décider après l'étape C : quel poste compte

Le poste du profil joueur n'est rempli que pour 4 joueurs affiliés sur 44 ; l'éducateur l'a rempli pour les 44 (`equipe_joueurs.poste`). Sans poste, la carte compte le joueur comme milieu. **Décidé par Kevin le 2026-12-27 : toujours priorité au poste de l'éducateur**, sinon celui du profil. Fait pour tout l'onglet Mes statistiques : note et étiquette de la carte, case clean sheets du gardien, titre de la feuille de match, formulaire de saisie par poste. Lu dans la requête `equipe_joueurs` déjà existante de `chargerAffiliations` (champ `poste_equipe` de l'affiliation), droit de lecture vérifié.

Bloc suivant fait le 2026-12-27 (non commité) : la fiche « Mes caractéristiques » (style de jeu, points forts) et la préparation tactique de l'écran principal lisent aussi le poste de l'éducateur d'abord (`posteJoueur` dans `DashboardJoueur.jsx`). Build OK. Non touchés : l'ancienne branche « joueur affilié » (écran abandonné, voir mémoire) et le formulaire où le joueur modifie son propre poste.

## 7. Joueurs de test (base de production, 2026-12-27)

| Joueur | Matchs | Ancienne | Nouvelle | Avec poste éducateur |
|---|---|---|---|---|
| Joueur 1 (profil Milieu, éducateur Défenseur central) | 19 sur 20, 1535 min sur 1800, 13 V, 1 passe, 95 % | 75 | 71 | 73 |
| Joueur 2 (Attaquant) | 13 sur 20, 718 min sur 1800, 10 V, 6 buts, 3 passes, 2 jaunes, 83 % | 85 | 72 | 72 |
| Joueur 3 (Gardien) | 11 sur 20, 765 min sur 1800, 9 V, 1 clean sheet, 91 % | 64 | 69 | 69 |
Contraintes : aucun commit, push, déploiement, migration ni nouvelle colonne. Visuel de la carte inchangé.

## 1. La formule (version 2)

Note = 40 + points gagnés − malus cartons, arrondie, bornée entre 40 et 99. Tous les poids en constantes en haut de `src/lib/noteCarteJoueur.js`.

| Critère | Calcul | Points max | Fiabilité appliquée |
|---|---|---|---|
| Victoires | minutes jouées dans des matchs gagnés ÷ minutes jouées (matchs au résultat connu) | 18 | oui |
| Temps de jeu | minutes jouées ÷ minutes possibles (matchs de l'équipe déjà joués, saison en cours) | 10 | non |
| Présence entraînement | `presencePct` ÷ 100 | 8 | non |
| Apport au poste | tableau ci-dessous | 18 | oui |
| Joueur du mois | 3 points par élection sur la saison | 5 (plafond) | non |
| Tournois gagnés | 2 points par tournoi gagné sur la saison | 4 (plafond) | non |
| Malus cartons | 8 × (jaunes + 3 × rouges) ÷ matchs joués | −10 (plafond) | oui |

**Fiabilité** = min(1, minutes jouées ÷ (5 × durée moyenne d'un match)), soit « l'équivalent de 5 matchs complets ». Un remplaçant qui joue 10 minutes par match met plus de temps à avoir une note fiable qu'un titulaire.

**Durée d'un match** : aucune colonne ne la donne (vérifié en base). On prend le plus grand nombre de minutes saisi par un joueur de l'équipe sur ce match (34 matchs sur 42 à 90 minutes, 7 entre 61 et 89, 1 en dessous de 60). Si un match n'a aucune feuille de match, on prend la durée médiane des autres matchs de l'équipe.

**Clean sheet pondéré** : un match sans but encaissé compte pour minutes jouées ÷ durée du match. Un défenseur entré 10 minutes sur 90 compte 0,11 clean sheet, un titulaire en compte 1. Clean sheet = case cochée par l'éducateur OU équipe à 0 but encaissé (choix A validé).

### Apport au poste : objectifs recalés sur les vrais chiffres de la plateforme

Moyennes réelles en production (558 matchs joués, 64 joueurs) :

| Poste | Buts par match | Passes par match |
|---|---|---|
| Attaquant | 0,55 | 0,27 |
| Milieu | 0,12 | 0,13 |
| Défenseur | 0,04 | 0,09 |
| Gardien | 0 | 0 |

Avec le premier tableau, un attaquant moyen prenait 9,8 points sur 18 et un milieu moyen seulement 4,5 : le milieu était bien pénalisé. Règle de la version 2 : **objectif = environ 2 fois la moyenne réelle du poste**, et le milieu reçoit aussi une part de clean sheets (son travail défensif). Résultat : un joueur moyen prend environ 9 points sur 18 quel que soit son poste.

| Poste | Buts par match | Passes par match | Clean sheets | Joueur moyen |
|---|---|---|---|---|
| Attaquant | objectif 1 → 11 pts | objectif 0,5 → 7 pts | — | 9,8 |
| Milieu | objectif 0,25 → 6 pts | objectif 0,25 → 6 pts | objectif 0,5 → 6 pts | 9,4 |
| Défenseur | objectif 0,1 → 3 pts | objectif 0,2 → 3 pts | objectif 0,5 → 12 pts | 9,3 |
| Gardien | — | — | objectif 0,5 → 18 pts | 10,1 |
| Poste inconnu | comme Milieu | | | |

Taux moyen de clean sheet utilisé : 159 sur 558, soit 0,28. Les moyennes seront recalculées à l'étape C avec les clean sheets pondérés par les minutes, et je te dirai si un objectif doit bouger. Les données sont encore peu nombreuses : à recaler en fin de saison.

Buts et passes restent comptés « par match joué » (pas par minute), sinon un remplaçant qui marque en 5 minutes aurait un ratio énorme.

## 2. D'où vient chaque chiffre

Tout est déjà chargé par `chargerStatsJoueur` dans `src/pages/DashboardJoueur.jsx` (lignes 1366 à 1584) et par `CarteJoueur.jsx`. **Aucune requête en plus.**

| Donnée | Source |
|---|---|
| Matchs joués, minutes, buts, passes, cartons | Liste fusionnée `fusionnerMatchs` (`src/lib/statsFusion.js`) : `stats_match` (éducateur, `minutes > 0`) + `stats_match_joueur` (joueur, minutes remplies sur 419 lignes sur 419), saison en cours |
| Victoires | Score de `matchs_equipe` via `resultatMatch`, relié par `match_id` (415 saisies joueur sur 419 sont reliées). **Pas** `stats_match.victoire` : 558 lignes sur 558 à « faux », colonne jamais remplie |
| Durée des matchs | Plus grand nombre de minutes par `match_id` dans `tousMatchs` (déjà chargé) |
| Matchs de l'équipe | `matchsEquipe`, déjà filtré sur la catégorie du joueur, saison en cours, score saisi |
| Clean sheets | `stats_match.clean_sheet` OU `score_eux = 0` du match |
| Présence | `statsEquipe.tauxPresence` |
| Joueur du mois | `statsEquipe.elusMois` (saison en cours, `estElu`) |
| Tournois gagnés | `joueur_badges` de type `tournoi_victoire`, saison en cours (déjà lus par `CarteJoueur.jsx`) |

**Joueur contre éducateur** : l'éducateur fait foi si sa ligne existe pour ce match (même `match_id` ou même date), sinon la saisie du joueur. Règle déjà en place dans `fusionnerMatchs`, gardée telle quelle.

## 3. Points d'attention

- Joueur sans équipe affiliée : pas de matchs d'équipe, de présence ni de joueur du mois. Temps de jeu = 0 (signalé par la fonction), note basse.
- Le chiffre CLEAN affiché sur la carte du gardien ne change pas : seule la note utilise le clean sheet élargi.

## 4. Impact sur les autres écrans

- Un seul écran affiche cette note : la carte de Mes statistiques (`ProfilStatsJoueur.jsx` ligne 107, via `MesStats.jsx` et `DashboardJoueur.jsx` ligne 5071, aussi en lecture seule).
- L'image exportée et le partage (`ExportCarte`) reprennent la même note automatiquement.
- `src/apercu/PageApercu.jsx` (carte de démonstration à note fixe) : pas touché.
- Le chemin de secours de `CarteJoueur` (sans `stats`), utilisé par aucun écran aujourd'hui, passe aussi par la nouvelle fonction.

## 5. Étape C (après le « ok »)

1. Sauvegardes dans `backups/note-carte-20261227/` : `CarteJoueur.jsx`, `ProfilStatsJoueur.jsx`, `DashboardJoueur.jsx`.
2. `src/lib/noteCarteJoueur.js` : fonction pure, constantes en haut, renvoie la note, le détail par critère et les signaux (matchs de l'équipe inconnus, durée estimée).
3. `tests/noteCarteJoueur.test.js`, calculs faits à la main avec les objectifs version 2 (matchs joués en entier sauf mention) :
   - Milieu 19 sur 21, 12 victoires, 0 but, 1 passe, 2 jaunes, 95 %, 0 clean sheet : **68**. Avec 5 clean sheets : **72**.
   - Attaquant 15 sur 16, 11 victoires, 12 buts, 5 passes, 1 jaune, 90 %, 2 joueur du mois : **88**.
   - Gardien 10 sur 10, 50 % de clean sheets, 100 % de victoires, 80 % : **92**.
   - Attaquant 1 match sur 10, gagné, 1 but, 80 % : **environ 53** (fiabilité).
   - Remplaçant 10 matchs de 10 minutes contre titulaire 10 matchs complets, mêmes résultats : le remplaçant a nettement moins.
   - 2 tournois : +4, 3 tournois : toujours +4.
   - 0 match, 0 % : 40. Jamais au-dessus de 99 ni en dessous de 40.
4. `DashboardJoueur.jsx` : ajouter à `statsEquipe`, par calcul en mémoire, le résultat et la durée de chaque match, les minutes possibles de l'équipe et le score encaissé.
5. `ProfilStatsJoueur.jsx` : préparer les chiffres de la note et les passer à la carte.
6. `CarteJoueur.jsx` : la nouvelle fonction remplace `calculerOVR`.
7. `npm run build` et `npm test`, puis 3 joueurs de test avec ancienne et nouvelle note (calculées depuis la base en lecture).
