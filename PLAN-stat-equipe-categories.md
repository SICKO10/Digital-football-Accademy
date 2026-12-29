# PLAN : Stat équipe et Catégories & Équipes (espace club)

Écrit le 2026-12-29. Statut : blocs 0 à 3 faits (2026-12-29), reste les tests de Kevin sur npm run dev, puis commit sur son ok. **Avant le bloc 1 : Kevin répond aux décisions 1 à 4** (la 5 est réglée : correctif préparé, à lancer par Kevin quand il veut).

## Ce que j'ai trouvé (étape A)

### Où vivent les deux pages
- **Catégories & Équipes** : `src/pages/DashboardClub.jsx`, onglet `categories` (lignes ~4137 à 4325). Sous-écrans déjà séparés : `ListeCategories` (organisation des catégories, convocations), `ChangerModeCategorie` (effectif propre ou commun), `CreerCategorie`, `GrilleConvocations`. Fenêtre « Effectif » : `DashboardClub.jsx` ~7169.
- **Stat équipe** : `DashboardClub.jsx`, onglet `classements` (lignes ~4880 à 5100), plus le composant partagé `src/components/StatsEquipe.jsx` (aussi utilisé par l'éducateur, le joueur et l'historique saison).
- Bouton d'aide flottant : `src/components/FloatingHelper.jsx`, rond de 56 px fixé à 28 px du bas et de la droite. Il occupe donc les 84 px en bas à droite de l'écran.

### Données déjà chargées (aucune nouvelle requête nécessaire)
| Donnée | Chargée par | Quand | Portée |
|---|---|---|---|
| `categories` (équipes + éducateur) | `chargerCategories` | ouverture du dashboard | tout le club |
| `matchsClub` (tous les matchs) | `chargerAccueilData` | ouverture du dashboard | tout le club, paginé |
| `joueursClub` | `chargerAccueilData` | ouverture du dashboard | tout le club, paginé |
| `statsParCategorie` (stats joueurs, présences) | `chargerClassements` | entrée dans Stat équipe | tout le club, en lots groupés (6 requêtes paginées, pas une par équipe) |
| `clubMatchs[équipe]` | `chargerMatchsCategorie` | **à chaque équipe ouverte** | 1 requête par équipe |

Conséquence : la vue d'ensemble se construit **sans aucune requête en plus** (matchs et joueurs déjà en mémoire, présences déjà calculées pour toutes les équipes). Je propose aussi de remplacer `chargerMatchsCategorie` par un simple filtre sur `matchsClub` : **une requête en moins à chaque changement d'équipe**, mêmes règles de rattachement (`club_categorie_id`, sinon éducateur qui n'a qu'une équipe).

### Le « Bilan 71 % » : vérifié
- Calcul actuel (`DashboardClub.jsx` ~4955) : **victoires ÷ matchs ayant un score**. Les matchs à venir sont exclus. Une victoire aux tirs au but compte comme victoire (`lib/resultatMatch.js`). C'est donc bien un **% de victoires** : le renommer « Victoires 71 % » est juste.
- **Défaut trouvé** : ces 4 cartes du haut comptent **toutes les saisons**, alors que le bloc « Stats détaillées » juste en dessous ne compte que **la saison en cours**. Aujourd'hui les chiffres sont identiques (les 64 matchs avec score en base datent tous de la saison 2026-2027), mais ils divergeront dès juillet 2027. Je propose de tout caler sur la saison en cours ; les saisons passées restent dans « Historique saison ».

### Le doublon « Amical » : cause trouvée
- Ce n'est **pas** deux enregistrements de compétition : le nom est un texte libre sur chaque match (`matchs_equipe.competition`). Un seul match (saisi le 16/08/2026) porte « Amical » **avec une espace à la fin**, les 20 autres « Amical ». Le filtre regroupe les noms à l'identique, d'où deux boutons.
- C'est le seul cas en base (requête de lecture lancée sur tous les matchs : aucun autre nom en double après nettoyage de la casse et des espaces).
- Correction d'affichage : regrouper les noms après nettoyage (espaces et casse). Correction de données : facultative, 1 seule ligne (voir bloc 0).

### Libellés courts proposés (noms bruts de la base)
| Nom en base | Libellé affiché |
|---|---|
| U17 D1 - U17 - U16 (14 matchs) | U17 D1 |
| U18 Régional 2 - U19 - U18 (6) | U18 Régional 2 |
| U18 RÉGIONAL 2 - POULE 0 (2) | U18 Régional 2 |
| COUPE GAMBARDELLA CRÉDIT AGRICOLE - U19 - U18 1er Tour Fédéral (3) | Coupe Gambardella Crédit Agricole |
| U19 - U18 21 (1) | U19 - U18 21 (gardé tel quel) |

Règle : on garde ce qui précède le premier « - », on remet en minuscules les noms écrits tout en majuscules (sauf les codes U17, D1, R2…), et on garde le nom complet si le premier morceau n'est qu'une catégorie (« U19 »). Le nom complet reste visible au survol. Attention : avec cette règle, les deux « U18 Régional 2 » sont regroupés en un seul filtre (même championnat, écrit de deux façons). Les coupes passent déjà par `libelleCompetitionMatch` et ne changent pas.

### « ABDE . » : ce n'est pas le code
Le nom de famille enregistré dans le profil de cet éducateur est littéralement « . ». Le code affiche fidèlement prénom + nom. **Je vous le signale** : la correction se fait par l'éducateur dans son profil, ou par le club via Éducateurs › ··· › Modifier. Je peux aussi masquer à l'affichage un nom qui ne contient que de la ponctuation, si vous le souhaitez (une petite fonction réutilisable).

### Deux trous dans la demande initiale
1. **« Changer l'éducateur » n'existe pas aujourd'hui** sur cet écran ni ailleurs côté club (l'éducateur se choisit seulement à la création de l'équipe). La base l'autorise déjà au club (règle d'accès et droit sur la colonne `educateur_id` en place) : **pas de SQL à écrire**. Mais attention : les joueurs et les matchs restent rattachés au compte de l'ancien éducateur. Si l'ancien éducateur n'encadre plus aucune équipe, l'effectif peut sembler se vider dans Stat équipe.
2. **Le club ne peut pas ajouter de joueurs lui-même** : c'est l'éducateur qui gère son effectif. Le bouton « Ajouter des joueurs » ne peut donc pas ajouter directement (règle : jamais de bouton qui ne fait rien).

### Une incohérence de comptage à corriger au passage
Le nombre de joueurs par équipe n'est pas calculé de la même façon sur les deux pages : Catégories & Équipes ignore les joueurs non rattachés quand l'éducateur a deux équipes, alors que Stat équipe utilise en plus la catégorie écrite sur la fiche du joueur. Je propose une seule règle partagée (celle de Stat équipe, la plus complète). Il suffit d'ajouter la colonne `categorie` à la requête déjà faite à l'ouverture, sans nouvelle requête. Certains chiffres de Catégories & Équipes peuvent donc monter un peu.

## Décisions à prendre (toutes d'un coup)
1. **Changer l'éducateur** : (a, recommandé) je l'ajoute au menu ··· avec un avertissement clair « les joueurs et matchs saisis par l'ancien éducateur restent dans son compte » ; (b) seulement « Assigner un éducateur » pour les équipes sans éducateur.
2. **Équipe à 0 joueur** : (a, recommandé) bouton « Relancer l'éducateur », qui ouvre la messagerie vers lui (je vérifie au bloc 1 qu'on peut ouvrir une conversation précise ; sinon : effectif vide + explication) ; (b) bouton « Ajouter des joueurs » qui ouvre l'effectif avec l'explication « c'est l'éducateur qui ajoute ses joueurs ».
3. **Saison** : tout Stat équipe sur la saison en cours (recommandé), oui ou non.
4. **Libellés courts et regroupement des filtres** : ils s'appliquent dans `StatsEquipe.jsx`, donc aussi chez l'éducateur, le joueur et dans l'historique (même amélioration partout). Oui, ou club seulement ?
5. **Correctif du match « Amical »** en base (1 ligne) : à lancer ou non (l'affichage est corrigé de toute façon).

## Fichiers touchés
- `src/pages/DashboardClub.jsx` : branchement des deux onglets, adresse (`?onglet=classements&equipe=…`), suppression de `chargerMatchsCategorie` au profit de `matchsClub`, colonne `categorie` ajoutée à la requête des joueurs, marge basse.
- **Nouveau** `src/components/categories/ListeEquipesClub.jsx` : la nouvelle liste Catégories & Équipes (sort du gros fichier de 7 400 lignes).
- **Nouveau** `src/components/club/VueEnsembleStatEquipe.jsx` : tableau des équipes triable (liste compacte sur téléphone).
- **Nouveau** `src/lib/competitions.js` : nettoyage des noms et libellé court.
- **Nouveau** `src/lib/equipeDuJoueur.js` : règle unique de rattachement joueur et match → équipe.
- `src/components/StatsEquipe.jsx` : filtres regroupés et libellés courts, carte « Clean sheets » masquée côté club (on garde celle du haut).
- `src/lib/translations.js` : nouveaux libellés (6 langues, vouvoiement), correction du « + + » (le « + » est à la fois dans le texte et dans l'icône : je retire celui du texte, vérifié sans autre usage cassé).
- `src/components/tutoriels/TutorielsClub.jsx` : textes des tutoriels `categories` et `classements` mis à jour s'ils parlent des encadrés retirés.
- Sauvegarde avant chaque modification : `backups/stat-categories-20261229/`.

## Liens profonds
- `?onglet=stages` et l'ouverture des onglets par les tutoriels et raccourcis : inchangés.
- Nouveau : `?onglet=classements` (vue d'ensemble) et `?onglet=classements&equipe=<id>` (détail). Ouvrir une équipe ajoute une entrée d'historique, le retour du navigateur revient à la vue d'ensemble. Quitter l'onglet nettoie l'adresse. Une équipe inconnue dans l'adresse ramène à la vue d'ensemble.

## Blocs

### Bloc 0 : sauvegarde et SQL (Sonnet, effort medium)
- Copier les fichiers concernés dans `backups/stat-categories-20261229/`.
- `supabase_stat_equipe_competitions_lecture.sql` : liste les noms de compétition qui se doublonnent après nettoyage (lecture seule, je peux le lancer moi-même).
- `supabase_stat_equipe_competitions_correctif.sql` : retire les espaces en trop sur les noms concernés (1 ligne aujourd'hui), avec une vérification attendue ; **à lancer par Kevin** seulement s'il le décide, après `~/Sauvegardes-DigitalFootball/sauvegarder.sh`.
- `supabase_stat_equipe_competitions_ANNULATION_NE_PAS_EXECUTER.sql` : explication du retour arrière (commenté, jamais prêt à lancer).
- Commande : `/bloc 0 PLAN-stat-equipe-categories.md`

### Bloc 1 : Catégories & Équipes (Sonnet, effort high)
- En-tête « 10 équipes · 7 éducateurs · 103 joueurs · N à compléter », boutons « Comment ça marche » (panneau repliable avec les deux explications et « Choisir l'organisation des catégories »), « Historique saison » (gardé) et « Ajouter une catégorie » (un seul +).
- Pastilles « Toutes » et « À compléter » (sans éducateur ou sans joueur).
- Liste regroupée par catégorie, une ligne par équipe : pastille couleur + lettre, éducateur, joueurs (0 en rouge), « 10 V · 1 N · 3 D ». Clic sur la ligne = effectif.
- Boutons sur les lignes à problème (selon décisions 1 et 2).
- Menu ··· par ligne : Effectif, Ajouter une équipe B/C, Changer l'éducateur, Supprimer (confirmation actuelle gardée). Menu ··· par catégorie de 2 équipes ou plus : Organisation de l'effectif, Convocations.
- Formulaire « Nouvelle équipe » gardé tel quel. Téléphone : lignes compactes sur 2 niveaux.
- `npm run build`. Commande : `/bloc 1 PLAN-stat-equipe-categories.md`

### Bloc 2 : Stat équipe, vue d'ensemble (Sonnet, effort high)
- Nouvel écran d'arrivée : « Stat équipe · <club> · 2026-2027 », 4 chiffres (matchs joués, % de victoires, buts pour / contre, présence moyenne pondérée par séance).
- Tableau triable (clic sur l'en-tête de colonne) : pastille, équipe, matchs, « 12 V · 2 N · 3 D », % victoires (« trop tôt » sous 3 matchs), buts pour / contre, présence. « Aucun match saisi » si 0. Téléphone : liste de lignes compactes + sélecteur de tri.
- Présence affichée « … » le temps du calcul des présences, le reste s'affiche tout de suite.
- Adresse `?onglet=classements`, clic sur une ligne = `&equipe=<id>`.
- `npm run build`. Commande : `/bloc 2 PLAN-stat-equipe-categories.md`

### Bloc 3 : Stat équipe, détail amélioré (Sonnet, effort high)
- « ← Toutes les équipes », liste déroulante d'équipe à la place des 10 boutons, sous-titre au vouvoiement (« Choisis une équipe » devient « Choisissez une équipe »).
- « Bilan » devient « Victoires », une seule carte « Clean sheets », tout sur la saison en cours (décision 3).
- Matchs pris dans `matchsClub` (plus de requête par équipe).
- Filtres de compétition regroupés et libellés courts (décision 4).
- Marge basse de 100 px sur les deux pages pour le bouton d'aide (téléphone compris, avec la zone sûre de l'iPhone).
- Retour navigateur testé.
- `npm run build`. Commande : `/bloc 3 PLAN-stat-equipe-categories.md`

## Ce que Kevin teste sur `npm run dev` (à chaque bloc)
- Club test (deabreu.amorim+club@) avec 10 équipes ; une équipe sans match ; une équipe sans éducateur ; une équipe à 0 joueur.
- Téléphone 375 px (outil développeur du navigateur), mode clair et sombre.
- Bloc 1 : filtre « À compléter », menu ···, suppression (confirmation), ajout d'une équipe B, organisation des catégories, effectif.
- Blocs 2 et 3 : tri du tableau, ouverture d'une équipe, copier-coller de l'adresse dans un autre onglet, bouton retour du navigateur, un seul « Amical », aucun chiffre caché par le bouton d'aide.

## Suivi
- [x] Plan validé par Kevin (2026-12-29, via /bloc 0 ; décisions 1 à 4 encore à confirmer avant le bloc 1)
- [x] Bloc 0 (fait le 2026-12-29)
- [x] Bloc 1 (fait le 2026-12-29, à tester par Kevin sur npm run dev)
- [x] Bloc 2 (fait le 2026-12-29, à tester par Kevin sur npm run dev)
- [x] Bloc 3 (fait le 2026-12-29, à tester par Kevin sur npm run dev)

## Journal
- 2026-12-29, décisions de Kevin : 1 = changer l'éducateur (a) ; 2 = « Relancer l'éducateur » (a) ; 3 = tout sur la saison en cours (oui) ; 4 = libellés courts partout (oui) ; 5 = correctif Amical : à lancer par Kevin quand il veut.
- 2026-12-29, bloc 0, Sonnet 5.5 : sauvegardes dans `backups/stat-categories-20261229/` (DashboardClub.jsx, StatsEquipe.jsx, translations.js, TutorielsClub.jsx, ListeCategories.jsx, copies vérifiées identiques). SQL de lecture lancé en prod : 1 seule ligne à nettoyer (match 77ea5ba4…, « Amical » avec espace finale, saisi le 16/08/2026). Correctif et annulation écrits, NON lancés. Seul déclencheur sur matchs_equipe : mise à jour de `updated_at`. Aucun fichier du site modifié. Les autres tables qui ont une colonne « competition » (calendrier_matchs, joueur_badges, plan_semaines) ne sont pas concernées par cet écran.
- 2026-12-29, bloc 1, Sonnet 5.5 : nouvelle liste `ListeEquipesClub.jsx` (en-tête avec « N à compléter », panneau « Comment ça marche », filtres Toutes / À compléter, menu ··· par équipe : Effectif, Ajouter une équipe X, Changer l'éducateur, Supprimer ; menu ··· par catégorie de 2 équipes ou plus : Organisation de l'effectif, Convocations si effectif commun). `lib/equipeDuJoueur.js` = règle unique de rattachement (colonne `categorie` ajoutée à la requête des joueurs, aucune requête de plus). « + + » corrigé dans translations.js. Tutoriel `categories` mis à jour. Build OK ; rendu vérifié par un test serveur (chiffres et boutons corrects) ; `npm test` : 10 échecs déjà présents avant mes changements (catalogue d'outils), identiques avec et sans mes fichiers. Pas testé dans un vrai navigateur connecté (pas d'identifiants).
  - Écart : « Relancer l'éducateur » ouvre un **email prérempli** (mailto) et non la messagerie, car le dashboard club n'a pas de messagerie. Rien n'est envoyé sans que Kevin valide dans son logiciel de mail.
  - Ajouts : bouton « Assigner un éducateur » sur les équipes sans éducateur (même fenêtre que « Changer l'éducateur »), marge basse de 100 px (bouton d'aide) déjà posée sur cette page ; reste à faire sur Stat équipe au bloc 3.
  - Reste à finir : supprimer le code mort `ajouterCategorie`/autres si inutilisé (rien de supprimé, tout sert encore) ; traduction des nouveaux libellés (les nouveaux textes sont en français seulement, comme le reste de l'écran).
- 2026-12-29, bloc 2, Sonnet 5.5 : nouveau `components/club/VueEnsembleStatEquipe.jsx` (4 chiffres + tableau triable sur bureau, liste de lignes compactes + sélecteur de tri sur téléphone ; « Aucun match saisi », « trop tôt » sous 3 matchs, présence « … » pendant le calcul). Tout est sur la saison en cours (matchs filtrés par saison ; compteurs de présence d'équipe aussi, via `prSaison` dans `chargerClassements`). Adresse portée par le routeur : `?onglet=classements` (vue d'ensemble, posée à l'arrivée sur l'onglet) et `&equipe=<id>` (détail, une entrée d'historique), nettoyée en quittant l'onglet, équipe inconnue = vue d'ensemble. Le chargement des matchs/lien ligue de l'équipe ne se fait plus qu'à l'ouverture d'un détail (avant : une équipe était chargée d'office). Sauvegarde : `backups/stat-categories-20261229/DashboardClub.avant-bloc2.jsx`. Tutoriel `classements` : première étape réécrite.
  - Vérifié : `npm run build` OK ; rendu serveur de la vue d'ensemble avec des données factices (bureau et téléphone, présences prêtes ou pas : chiffres, saison passée ignorée, tri par défaut, 0 match, « trop tôt » corrects) ; `npm test` : mêmes 10 échecs qu'avant (catalogue d'outils), rien de nouveau. Pas testé dans un vrai navigateur connecté (pas d'identifiants) : tri au clic, retour navigateur et lien collé dans un autre onglet restent à vérifier par Kevin.
  - Écart : j'ai posé dès maintenant un bouton « ← Toutes les équipes » dans le détail (sinon aucun moyen de revenir à la vue d'ensemble sauf le retour navigateur) ; l'ancienne rangée de boutons d'équipes est gardée jusqu'au bloc 3 (qui la remplace par une liste déroulante).
  - Reste pour le bloc 3 : les cartes du haut du détail et le classement des joueurs comptent encore toutes les saisons (seule la présence d'équipe est déjà sur la saison) ; marge basse 100 px du détail ; vouvoiement du sous-titre.
- 2026-12-29, bloc 3, Sonnet 5.5 : détail d'une équipe refait. « ← Toutes les équipes » + liste déroulante « Équipe » (remplace les 10 boutons), sur-titre « club · saison », sous-titre « Choisissez une équipe ». Carte « Bilan » devenue « Victoires » ; une seule carte « Clean sheets » (celle du haut, nouvelle option `masquerCleanSheets` de StatsEquipe). Matchs de l'équipe pris dans `matchsClub` (règle `equipeDuMatch`), saison en cours : `chargerMatchsCategorie`, `clubMatchs` et `loadingMatchs` supprimés (une requête en moins à chaque changement d'équipe). Classement des joueurs sur la saison en cours : nouvel objet `stats.saison` (buts, passes, matchs, présence, points séance) calculé dans `chargerClassements` ; l'Effectif et la fiche joueur gardent le cumul toutes saisons (inchangés). Nouveau `src/lib/competitions.js` (nettoyage des noms, libellé court, regroupement) utilisé par les filtres de `StatsEquipe` (donc aussi éducateur, joueur, historique) : un seul « Amical », « U18 Régional 2 » regroupé, nom complet au survol. Marge basse de 100 px (zone sûre iPhone comprise) sur le détail. Tutoriel `classements` mis à jour. Sauvegardes : `DashboardClub.avant-bloc3.jsx` et `StatsEquipe.avant-bloc3.jsx` dans `backups/stat-categories-20261229/`.
  - Vérifié : `npm run build` OK ; nouveau test `tests/competitionsNoms.test.js` (5 tests OK) ; `npm test` : 704 réussis, mêmes 10 échecs qu'avant (catalogue d'outils) ; rendu serveur de `StatsEquipe` avec des matchs factices : un seul bouton « Amical » (avec et sans espace), les deux « U18 Régional 2 » fusionnés, match de la saison passée ignoré, pas de carte Clean sheets en double. Pas testé dans un vrai navigateur connecté (pas d'identifiants) : liste déroulante, retour navigateur, lien collé, bouton d'aide et classement des joueurs à vérifier par Kevin.
  - Limites : la « Note éducateur » du classement reste la moyenne de toutes les saisons (la fonction de base ne la découpe pas). Les libellés ajoutés aux blocs 1 à 3 sont en français seulement (comme le reste de ces écrans).
