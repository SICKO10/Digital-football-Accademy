# PLAN : Mon profil > Mes stats « sublime » + menu de gauche
Date : 2026-12-29 · Statut : codé, build OK, 15 tests ajoutés (2026-12-29) ; reste tes tests à l'écran ; aucun commit. Décisions : carte au choix saison ou carrière (sélecteur), bouton unique « Partager ma carte », équipes sans donnée affichées, bannière aux couleurs du club, menu : un seul défilement

## Ce que j'ai lu
- `src/components/saisons/MesSaisonsCoach.jsx` (l'onglet) et `BilanTuiles.jsx` (les 7 tuiles actuelles).
- `src/lib/parcoursCoach.js` : charge tous les matchs, séances, blessures, sondages de l'éducateur, et construit une carte par saison avec une ligne par équipe. `src/lib/statsSaison.js` : `bilanSaisonEquipe`, `cumulerBilans`. `src/lib/resultatMatch.js` : V / N / D avec tirs au but.
- La carte joueur : `carte-premium/CarteJoueurPremium.jsx` (affichage), `carte-premium/ExportCarte.jsx` (boutons + image), `lib/exportCarte.js` (capture, téléchargement, partage).
- Le menu de gauche : `DashboardEducateur.jsx` lignes 7273 à 7352, styles dans `lib/menuLateral.js`.

## D'où viennent les chiffres (aucune requête nouvelle)
Tout part de `chargerDonneesParcours` : `matchs_equipe` (date, équipe, score_nous, score_eux, tirs au but, compétition), séances + présences + sondages, blessures. Les 4 chiffres de la carte, la barre V/N/D, les 3 cases de buts et les lignes d'équipe viennent des bilans déjà calculés (`bilanSaisonEquipe`, qui applique maintenant la règle de présence de Mon équipe). Seuls les **records** sont nouveaux, calculés dans `statsEducateur.js` à partir des matchs.

## Records : ce qui est calculable
Matchs triés par date puis id, matchs sans score ignorés (ils ne cassent pas une série).
| Record | Règle | Affiché si |
|---|---|---|
| Plus longue série de victoires | V consécutives (tirs au but gagnés = victoire, comme le bilan) ; un nul ou une défaite casse la série | au moins 1 victoire |
| Plus large victoire | plus grand écart de buts, victoires au temps réglementaire seulement ; à égalité, la plus récente | au moins 1 victoire par écart > 0 |
| Plus longue série sans encaisser | matchs consécutifs avec 0 but encaissé | au moins 1 match à 0 encaissé |
| Saisons | nombre de saisons archivées ; « Ta première saison archivée apparaîtra en juillet 2027. » tant qu'il n'y en a pas | toujours |
Un match sans date n'entre pas dans les séries (impossible à ordonner). Tests : série coupée par un nul, égalité de plus large victoire (la plus récente gagne), aucun match, matchs sans score au milieu d'une série.

## Partage de la carte (sans dupliquer)
`ExportCarte.jsx` redessine aujourd'hui toujours la carte joueur hors écran. Je lui ajoute **une option** : `rendreCarte` (la fonction qui dessine la carte à exporter) et un libellé de bouton unique. Par défaut rien ne change pour la carte joueur. Le téléchargement, la capture, le partage et le repli « télécharger si le partage n'est pas disponible » (ordinateur) sont ceux de `lib/exportCarte.js`, tels quels.

## Ce qui sera construit
1. **Carte éducateur** (`CarteEducateur.jsx`, en haut à gauche, 340 px ; au-dessus de tout sur téléphone) : sur-titre « Éducateur » + saison, photo ronde (initiales sans photo), nom, « club · équipes encadrées », 4 grands chiffres (matchs, % victoires, buts marqués par match, présence), aux couleurs du club (fond sombre dérivé de la couleur du club, accent éclairci), bouton « Partager ma carte ».
2. **Bilan** (à droite) : barre unique V / N / D (vert, gris, rouge, largeurs = nombre réel de matchs), les trois lignes « 14 victoires · 70 % » etc., puis 3 cases : buts marqués (total + par match), buts encaissés (total + par match), différence (sur N matchs).
3. **Records** : 4 cases (celles qui sont calculables).
4. **Équipes de la saison** : une ligne par équipe (pastille, nom, mini barre V/N/D, « N matchs · X V · Y N · Z D », flèche). La flèche ouvre le détail actuel (RPE, niveau de pratique, nature des buts, blessures, compétitions) : rien ne disparaît. Équipe sans match : « Aucun match saisi pour l'instant » + bouton « Saisir un match » (vers l'écran Compétition existant).
5. **Conservé tel quel** : la vue d'ensemble toutes saisons, les cartes de saisons passées (archivées dès juillet 2027) avec leurs équipes dépliables.
Textes en français en dur, comme le reste de cet onglet (pas de clés de traduction), au tutoiement.

## Défauts
- **Menu de gauche (chevauchement « Mon équipe » sous « Accueil »)** : cause probable, **à confirmer** : le menu est une colonne de la hauteur de l'écran qui défile déjà (`aside`, `overflowY: auto`), et l'intérieur de la liste (`nav`, `flex: 1`, `overflowY: auto`) défile aussi : deux zones de défilement imbriquées, avec « Accueil » en dehors de la liste. Quand la liste est plus haute que l'écran, les titres de section glissent sous le bouton « Accueil ». Correctif prévu : un seul défilement (Accueil, sections, tout dans la même zone), sans changer l'aspect. Je ne peux pas le voir d'ici : si tu as une capture du chevauchement ou la taille de fenêtre, ça m'aiderait à confirmer.
- **Bannière du profil verte** : non traitée par le chantier « profil-bannière » (il a gardé ta photo verte DF et réglé la hauteur et la largeur). Je propose : pour un éducateur rattaché à un club, la bannière devient un dégradé sombre de **la couleur du club** (même fond sombre que les bannières club, rouge pour toi), sans la photo verte ; sans club ou sans couleur, la photo actuelle reste.

## Fichiers touchés
| Fichier | Changement |
|---|---|
| `src/lib/statsEducateur.js` | nouveau, calculs purs (records, barre V/N/D, différence, 4 chiffres de la carte) |
| `tests/statsEducateur.test.js` | nouveau |
| `src/components/saisons/CarteEducateur.jsx` | nouveau |
| `src/components/saisons/MesSaisonsCoach.jsx` | nouvelle mise en page |
| `src/components/carte-premium/ExportCarte.jsx` | option `rendreCarte` et bouton unique (défaut inchangé) |
| `src/pages/DashboardEducateur.jsx` | passe à l'onglet : identité, couleurs du club, équipes actuelles, lien « Saisir un match » ; menu de gauche ; couleur de la bannière |
| `src/components/identite/EnTeteProfil.jsx` | bannière aux couleurs du club |
| `src/lib/menuLateral.js` | si le correctif du menu passe par le CSS |
Sauvegardes : `backups/mes-stats-educateur-20261229/`. Aucune requête, table ou donnée modifiée. Aucun commit.

## Décisions à prendre (toi)
1. **Chiffres de la carte** : ceux de la **saison en cours** (toutes tes équipes additionnées, avec la saison écrite sur la carte), ou ceux de toute ta carrière ?
2. **Bouton de partage** : un seul bouton « Partager ma carte » qui ouvre le partage du téléphone, et qui **télécharge l'image** sur ordinateur. Ça te va ?
3. **Équipes sans aucune donnée** : je montre aussi tes équipes actuelles qui n'ont encore ni match ni séance, avec « Aucun match saisi pour l'instant ». Ok ?
4. **Bannière** : dégradé de la couleur du club quand tu es rattaché à un club (photo verte conservée sinon) ?
5. **Menu** : tu as une capture du chevauchement ?

Je m'arrête ici et j'attends ton « ok ».
