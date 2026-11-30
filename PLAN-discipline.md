# PLAN : Discipline
Date : 2026-11-27 · Brief : BRIEF-discipline.md
Objectif : boucler la chaîne disciplinaire (carton, décision officielle saisie, matchs à purger, joueur bloqué dans les convocations, registre du club), plus une charte interne du club et ses écarts, toujours séparés des sanctions officielles.
Promesse : plus jamais un joueur suspendu aligné par erreur.

Chaque bloc : session neuve, `/bloc N PLAN-discipline.md`. SQL écrit en Opus, testé sur une base jetable, présenté avec fichier de vérification, empreinte de l'existant et fichier d'annulation bloqué ; appliqué par Kevin seulement après sauvegarde. Rien n'est commité ni poussé sans ton ok (push sur main = production Vercel).

## Ce que l'exploration a trouvé (2026-11-27, lecture prod)
- Cartons : `stats_match_joueur` (colonnes `cartons_jaunes`, `cartons_rouges`, `joueur_id`, `match_id`, `date`). En prod : 26 lignes avec jaune, 1 avec rouge.
- Matchs : `matchs_equipe` (colonnes `type_competition`, `competition`, `date`, `score_nous`, `score_eux`, `club_categorie_id`, `educateur_id`). **Piège : les 104 matchs en base sont tous en `type_competition = 'championnat'`.** Soit le formulaire ne propose pas vraiment amical et coupe, soit la valeur par défaut est restée. La règle de purge (matchs officiels seulement) en dépend : à vérifier au bloc 0, et corriger le formulaire si besoin.
- Convocations : `convocations` (`joueurs_convoques`, `titulaires`, `remplacants`, `match_id`, `equipe_id`, `club_id`).
- Code existant à réutiliser : [disciplineCartons.js](src/lib/disciplineCartons.js) (79 lignes, règle des 3 mois, états menace et trois, utilisé par AlertesPanel, DashboardJoueur, DashboardEducateur), [AlertesPanel.jsx](src/components/AlertesPanel.jsx), [ListeAlertes.jsx](src/components/joueur/ListeAlertes.jsx), [GrilleConvocations.jsx](src/components/categories/GrilleConvocations.jsx), [FicheJoueurOnglets.jsx](src/components/FicheJoueurOnglets.jsx), [FicheJoueurCategorie.jsx](src/components/categories/FicheJoueurCategorie.jsx), [RgpdJoueur.jsx](src/components/RgpdJoueur.jsx).
- À trancher au bloc 0 : à quoi se rattache une sanction (ligne d'effectif `equipe_joueurs` ou compte joueur), puisqu'un joueur sans compte doit pouvoir être suspendu lui aussi.

## Ce que je dois fournir
| Élément | Pourquoi | Où le trouver | Nécessaire avant |
|---|---|---|---|
| Exemple de décision de commission, anonymisé (facultatif) | Coller au vocabulaire exact du district (motifs, formulations) | Mail du district ou Footclubs, nom du joueur masqué | Bloc 0 (sinon liste générique) |
| Exemple de charte de club (facultatif) | Base du modèle de charte proposé aux clubs | Ton club ou un club connu | Bloc 0 (sinon modèle écrit par Claude) |
| Compte éducateur de test rattaché au club test | Tester saisie, convocations, registre à deux rôles | À créer (le club test deabreu.amorim+club@ existe déjà) | Bloc 3 |
| Joueur de test avec compte, plus un parent lié | Tester ce que voit la famille | À créer, dans l'équipe de l'éducateur test | Bloc 6 |

## Manipulations à faire moi-même
1. Avant le bloc 0 : finir ton contrôle à l'écran du bloc 11b des fiches d'évaluation (il touche aussi la fiche joueur et RgpdJoueur), ou me dire de passer outre.
2. Avant d'appliquer le SQL du bloc 1 : lancer `~/Sauvegardes-DigitalFootball/sauvegarder.sh`, puis exécuter `supabase_discipline_bloc1.sql` dans l'éditeur SQL de Supabase. Je passe ensuite la vérification moi-même.
3. Avant le bloc 3 : créer le compte éducateur de test et le rattacher au club test, dans une catégorie avec au moins 3 joueurs et 2 matchs.
4. Avant le bloc 6 : créer un joueur de test avec compte dans cette équipe, et un parent lié.
5. Avant d'appliquer le SQL du bloc 8 : nouvelle sauvegarde, puis exécuter `supabase_discipline_bloc8.sql`.
6. Fin de chaque bloc d'écran : tester le parcours indiqué dans « Ce que je teste » et me dire ok.
7. Bloc 12 : donner ton ok pour le commit, le push et donc la mise en production.

## Répartition suggérée
Je ne vois pas ta barre de statut : à ajuster selon ton compteur. Base : une fenêtre de 5 h supporte un bloc Opus élevé ou deux blocs Sonnet moyens.
- Jour 1 (aujourd'hui ou demain) : bloc 0 (Opus), bloc 1 (Opus, SQL). Tu appliques le SQL quand tu veux.
- Jour 2 : blocs 2 et 3 (Sonnet).
- Jour 3 : blocs 4 et 5 (Sonnet). À la fin, le cœur de la promesse marche : joueur bloqué dans la grille.
- Jour 4 : blocs 6 et 7 (Sonnet).
- Jour 5 : bloc 8 (Opus, SQL charte et écarts).
- Jour 6 : blocs 9 et 10 (Sonnet).
- Jour 7 : blocs 11 et 12 (Sonnet).
Rappel : `/clear` et une session neuve par bloc. Si la semaine est déjà bien entamée, la partie officielle (blocs 0 à 7) se suffit à elle-même : la charte (8 à 10) et le bilan (11) peuvent attendre la semaine suivante.

## Blocs

### Bloc 0 : cadrage, vocabulaire et droits
- Statut : fait (2026-11-27), décisions D1 à D12 validées par Kevin (toutes les recommandations)
- Objectif : figer avant tout SQL le modèle de données, la matrice de droits, la liste des motifs, les conséquences internes et le modèle de charte.
- Résultat testable : un livrable `docs/discipline/bloc0-cadrage.md` à relire, avec tableaux. Aucun code, aucune base modifiée.
- Modèle : opus · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : ce bloc fixe les droits sur des données de mineurs et la structure des tables ; une erreur ici se paie dans tous les blocs suivants.
- Lancement : `/clear`, puis `/model opus`, puis `/effort medium`, puis `/bloc 0 PLAN-discipline.md`
- Dépend de : aucun
- Prérequis : manipulation 1 ; exemples facultatifs de décision et de charte s'ils existent.
- Étapes :
  - Sauvegarde datée des fichiers qui seront touchés (dossier `backups/`).
  - Lire en prod (SELECT seulement) : `equipe_joueurs`, affiliations, `parents_acces`, `staff_club`, `role_permissions`, le lien entre `stats_match_joueur.joueur_id` et l'effectif ; vérifier dans le formulaire de match pourquoi tous les matchs sont « championnat ».
  - Décider le rattachement d'une sanction (ligne d'effectif ou compte) et comment la purge reconnaît « le joueur n'est pas sur la feuille ».
  - Matrice de droits : éducateur de la catégorie, club, rôles du staff, éducateur non affilié, joueur, parent, coéquipier ; pour sanctions, forçages, charte, validations, écarts, commentaires internes.
  - Liste des motifs officiels, des types d'écart et des conséquences ; modèle de charte (textes destinés aux clients : sans tirets longs, sans formules creuses).
- Ce que je teste pour valider : je relis le livrable et je réponds aux décisions numérotées.
- Reste à finir : réponses D1 à D12 à reporter dans le livrable avant le bloc 1 ; exemple réel de décision (facultatif) pour ajuster les motifs.
- Journal :
  - 2026-11-27 · Opus 5.5 · Livrable `docs/discipline/bloc0-cadrage.md`. Lecture prod en SELECT seulement, aucun code ni base modifiés, donc pas de sauvegarde de fichier nécessaire. Prérequis 1 (contrôle écran 11b) passé outre : bloc sans code, aucun conflit. Constats : `stats_match_joueur.joueur_id` = `equipe_joueurs.id` (275/281) ; `type_competition` jamais utilisé par le code (valeur par défaut), le vrai type est dans `competition` (36 championnat, 20 amical, 6 coupe, 42 libre ou vide) ; convocations en prod toutes vides, la présence vient de `stats_match_joueur`. Décisions figées : sanction rattachée à la ligne d'effectif (+ copie du compte, club, catégorie) ; purge lit `competition` normalisé, le doute ne purge jamais ; statut stocké = active ou annulee, « purgée » calculé ; aucune suppression physique ; réutilisation des fonctions `secu_*` des fiches d'évaluation.

### Bloc 1 : SQL des sanctions officielles
- Statut : fait (2026-11-27), SQL appliqué en prod par Kevin, vérification 15/15 et empreinte identique
- Objectif : créer les tables des sanctions officielles, des forçages de convocation et des alertes traitées (« pas de sanction »), avec RLS par club et catégorie.
- Résultat testable : fichiers `supabase_discipline_bloc1.sql`, `_verification.sql`, `_empreinte.sql`, `_ANNULATION_NE_PAS_EXECUTER.sql`, plus un banc de test rejouable dans `docs/discipline/banc-test/` avec son score.
- Modèle : opus · Effort : high · Coût estimé : élevé
- Pourquoi ce modèle : base de production et données de mineurs ; une faille RLS montrerait la sanction d'un enfant à toute l'équipe.
- Lancement : `/clear`, puis `/model opus`, puis `/effort high`, puis `/bloc 1 PLAN-discipline.md`
- Dépend de : bloc 0 validé
- Prérequis : aucun de ta part pendant le bloc ; la sauvegarde et l'application viennent après (manipulation 2).
- Étapes :
  - Table des sanctions : joueur, catégorie, club (nul pour un indépendant), motif, nombre de matchs OU date de fin, correction manuelle du compteur, montant d'amende, date de décision, statut (en cours, purgée, annulée), auteur et dates.
  - Table des forçages : convocation, joueur, sanction, qui, quand ; lecture club.
  - Table des alertes traitées : carton ou cumul concerné, décision « pas de sanction », qui, quand.
  - RLS : éducateur sur ses catégories, club et staff selon la matrice, joueur et parent lecture de ses propres sanctions seulement, aucun accès anonyme ; GRANT update par colonne dans le même fichier.
  - Banc Postgres jetable à deux clubs, chaque refus vérifié ; empreinte de l'existant relevée en prod.
- Ce que je teste pour valider : je lance la sauvegarde, j'exécute le fichier ; Claude passe la vérification (score attendu annoncé) et l'empreinte identique.
- Reste à finir :
  - FAIT le 2026-11-27 (vérification 15/15, empreinte identique, passées par Claude en lecture) : Kevin : sauvegarde, puis exécuter `supabase_discipline_bloc1.sql` dans l'éditeur SQL. Ensuite Claude lance `supabase_discipline_bloc1_verification.sql` (attendu : TOTAL 15/15) et `supabase_discipline_bloc1_empreinte.sql` (attendu : identique à `docs/discipline/banc-test/empreinte_prod_avant.csv`, relevée le 2026-11-27 ; ne pas appliquer d'autre SQL entre les deux, par exemple le bloc 11a des fiches d'évaluation).
  - Décision à prendre au bloc 3 : les matchs officiels avec score mais sans aucune feuille de joueurs (29 sur 47 en prod) ne purgent pas tout seuls (compteur `matchs_sans_feuille`). Proposition : bouton « Compter ce match » qui passe par la correction du compteur, avec motif.
  - Rôle `comptable` (il existe dans staff_club) : pas inclus dans le registre (D6 cite secrétaire et trésorier). À ajouter si Kevin le souhaite.
  - Discipline non fermée par les outils à la carte (aucun verrou `outil_ferme`) : conforme à « accès pour tous », à confirmer si un outil payant doit la couvrir.
  - [Hors chantier, sécurité] `stats_match_joueur` : règle `stats_match_joueur_policy` = tout compte connecté lit, modifie et efface toutes les feuilles de match de tous les clubs. Absente de PLAN-securite-novembre.md. Risque discipline : effacer une ligne de feuille ferait « purger » un match. À traiter dans un brief sécurité avant la mise en production du chantier (bloc 12).
- Journal :
  - 2026-11-27 · Opus 5.5 · D1 à D12 validées par Kevin (toutes les recommandations) en début de bloc, reportées dans `docs/discipline/bloc0-cadrage.md`. Fichiers : `supabase_discipline_bloc1.sql`, `_verification.sql`, `_empreinte.sql`, `_ANNULATION_NE_PAS_EXECUTER.sql`, banc `docs/discipline/banc-test/` (setup.sql avec les fonctions secu_* recopiées de la prod, tests.sql, run.sh). Banc : 126/126, chaque refus contrôlé sur son vrai message d'erreur ; vérification 15/15 sur base neuve ; empreinte identique avant/après ; annulation testée (base revenue à l'identique) puis réapplication ; suppression d'un compte club avec sanctions et forçages : passe. Écarts au plan : (1) la précision interne est dans une table à part (`sanctions_discipline_interne`) pour que secrétaire et trésorier lisent le registre sans elle ; (2) le calcul des matchs purgés est fait par la base (`discipline_etat_ligne`), pas seulement en JS, car la famille ne doit pas voir la correction du compteur et les autres équipes du club (D3) n'ont pas accès aux matchs de l'équipe du joueur ; (3) 3 fonctions de lecture : `discipline_etat_sanctions` (staff et registre), `discipline_mes_sanctions` (joueur et parent : motif, reste, jusqu'au, date, amende), `discipline_suspensions` (grilles, motif seulement pour ceux qui gèrent) ; (4) compteur `matchs_sans_feuille` ajouté (constat prod : 29 matchs sur 47 avec score n'ont aucune feuille). Statut « purgée » jamais stocké, conforme au cadrage.

### Bloc 2 : moteur de calcul de la suspension
- Statut : fait (2026-11-27), 26 tests verts, build ok ; contrôle écran du scanner à faire par Kevin
- Objectif : fonctions pures qui disent, pour un joueur et une date : suspendu ou non, motif, « reste N matchs » ou « jusqu'au JJ/MM », matchs déjà purgés.
- Résultat testable : `src/lib/sanctions.js` et ses tests qui passent (cas : match amical ignoré, match sans score ignoré, joueur présent sur la feuille, sanction à date, correction manuelle, report).
- Modèle : sonnet · Effort : high · Coût estimé : moyen
- Pourquoi ce modèle : logique précise mais sans base ni paiement ; les tests couvrent le risque.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort high`, puis `/bloc 2 PLAN-discipline.md`
- Dépend de : blocs 0 et 1 (SQL appliqué)
- Prérequis : aucun
- Étapes :
  - Règle de purge du brief : match officiel (championnat ou coupe) de l'équipe, daté après la décision, score saisi, joueur absent de la feuille.
  - Correction du formulaire de match si le bloc 0 a montré que le type amical ou coupe n'est pas bien enregistré.
  - Fonction de chargement unique (une requête par écran, pas par joueur).
  - Ne pas modifier le comportement actuel de `disciplineCartons.js` : l'étendre.
  - Note du bloc 1 : le décompte des matchs purgés est déjà fait par la base (fonctions `discipline_etat_sanctions`, `discipline_mes_sanctions`, `discipline_suspensions`). Le JS appelle ces fonctions (une par écran) et formate (« reste N matchs », « jusqu'au JJ/MM », « type de match à préciser », « match sans feuille »). Il ne refait pas la règle de purge. Les tests du bloc 2 portent sur le formatage et sur les cas limites du banc SQL rejoués côté écran.
- Ce que je teste pour valider : le compte rendu montre la liste des cas testés et leur résultat ; je crée un match amical et je vois qu'il est bien enregistré comme amical.
- Reste à finir :
  - TRAITÉ au bloc 2b (piste A retenue par Kevin le 2026-11-27). **[À trancher avant le bloc 3, SQL en Opus] La règle de purge lit la mauvaise table de feuille.** La feuille saisie par l'éducateur va d'abord dans `stats_match` (40 matchs, 421 lignes avec minutes), puis est recopiée dans `stats_match_joueur` (18 matchs) seulement par « remonter les stats » (joueurs avec minutes, jamais pour un match créé par le scanner). `discipline_etat_ligne` (bloc 1) ne lit que `stats_match_joueur`. Mesure prod 2026-11-27 : 24 matchs officiels avec score ; 12 ont une feuille dans `stats_match_joueur`, 15 dans `stats_match` (minutes > 0), dont 3 seulement dans `stats_match`. Effet : ces matchs sortent en « sans feuille » et ne purgent pas (côté sûr, jamais un joueur libéré à tort), mais le décompte restera en retard. Deux pistes : (A) SQL corrigé pour lire `stats_match` avec minutes > 0 (plus fidèle, fichier à appliquer par Kevin, avec banc) ; (B) le scanner appelle aussi `remonterStatsVersJoueurs` (pas de SQL, mais ça nourrit aussi les profils de recrutement des joueurs scannés, comportement nouveau). Recommandation : A. Même question pour les cartons du bloc 4 : `stats_match.carton_jaune/rouge` (booléens) est la source principale, `stats_match_joueur.cartons_*` n'en est que la copie.
  - Limite de `chargerSuspensions` (grille, bloc 5) : le décompte compte les matchs joués jusqu'à aujourd'hui seulement. Pour un match à venir, un joueur qui doit encore 1 match reste affiché suspendu même si un match joué d'ici là le libérerait. Côté sûr, le forçage reste possible.
  - Le formulaire « Nouveau match » (`newMatch`) laisse « — » par défaut : un match créé sans choisir le type sera « à préciser » et ne purgera pas. À envisager au bloc 3 ou 5 : afficher l'avertissement `avertissementsDecompte` près de la sanction (déjà prêt dans sanctions.js).
  - 6 tests de la suite complète échouent, sans lien avec ce bloc (déjà en échec avant) : paliers éducateur, outils offerts, catalogue des outils (offresOutils, catalogueOutils). À regarder dans une session dédiée aux outils.
- Journal :
  - 2026-11-27 · Sonnet 5.5 · `src/lib/sanctions.js` créé (formatage + chargement, un appel par écran : `chargerSanctions`, `chargerSuspensions`, `chargerMesSanctions`) ; `disciplineCartons.js` non touché. `tests/sanctions.test.js` : 26 tests verts avec ceux des cartons (suite complète : 548 sur 555, les 6 échecs ne viennent pas de ce bloc). Écarts au plan : (1) comme prévu par la note du bloc 1, le JS ne refait pas la règle de purge ; les cas « amical, sans score, joueur présent, correction, report » testent donc l'affichage, la règle elle-même est couverte par le banc SQL (126/126) ; (2) correction de formulaire : seul le scanner de feuille laissait le type de match en texte libre, il passe en liste fixe Championnat, Coupe, Amical, avec un texte lu par l'IA reconnu seulement s'il est sans ambiguïté (`normaliserCompetition`). Le formulaire principal (`modalMatchForm`) enregistre déjà bien « Amical » (20 amicaux en prod). Non testé à l'écran (pas de session connectée côté Claude) : build ok seulement.

### Bloc 2b : la purge lit la vraie feuille de match (ajouté le 2026-11-27)
- Statut : appliqué en prod (constaté le 2026-11-30 au bloc 8 : la fonction lit `stats_match`)
- Objectif : `discipline_etat_ligne` lit `stats_match` (feuille saisie par l'éducateur) au lieu de `stats_match_joueur` (copie partielle).
- Modèle : opus · Effort : medium
- Règle retenue (mesurée sur la prod) : feuille complète = au moins 5 joueurs avec minutes ET au moins autant de joueurs avec minutes que de joueurs notés sans minutes (buteur, passeur, carton). Sinon « sans feuille », pas de purge. Présent = n'importe quelle ligne de `stats_match` (même 0 minute, remplaçant non entré) OU une ligne de l'ancienne copie. L'ancienne copie ne peut plus créer de purge seule.
- Fichiers : `supabase_discipline_bloc2b.sql`, `_verification.sql` (6 contrôles), `_ANNULATION_NE_PAS_EXECUTER.sql` (remet la règle du bloc 1, bloqué), banc `docs/discipline/banc-test/run_2b.sh` + `tests_2b.sql` (setup.sql reçoit la table `stats_match`), empreinte de référence `docs/discipline/banc-test/empreinte_prod_avant_2b.csv`.
- Reste à finir :
  - Kevin : `~/Sauvegardes-DigitalFootball/sauvegarder.sh`, puis exécuter `supabase_discipline_bloc2b.sql` dans l'éditeur SQL. Ensuite Claude lance `supabase_discipline_bloc2b_verification.sql` (attendu TOTAL 6/6 ; avant application la prod donne 4/6, contrôles 3 et 6 en échec) et `supabase_discipline_bloc1_empreinte.sql` (attendu identique à `empreinte_prod_avant_2b.csv`, lui-même identique à celle du bloc 1).
  - Bloc 4 : les cartons se lisent aussi dans `stats_match.carton_jaune/carton_rouge` (source principale), pas seulement dans `stats_match_joueur.cartons_*`.
- Journal :
  - 2026-11-27 · Opus 5.5 · Mesure prod : 24 à 25 matchs officiels avec score ; 14 feuilles complètes dans `stats_match` ; les autres n'ont que des buteurs sans minutes (2 à 8 lignes) ou rien. L'ancienne règle comptait le 14/11 comme feuille sur une seule ligne copiée, donc aurait purgé à tort. Banc 2b : 136/136 (les 126 du bloc 1 avec feuilles aussi dans `stats_match`, plus 10 cas : seuil de 5, liste de buteurs, feuille mixte, buteur oublié, remplaçant à 0 minute, présence par l'ancienne copie, fausse copie, feuille complétée puis effacée, droits). Les 10 nouveaux cas lancés sur l'ancienne règle : 8 échecs, donc ils mesurent bien le changement. Banc du bloc 1 : toujours 126/126. Base propre : empreinte identique avant/après, vérification 6/6, fichier rejouable deux fois, annulation testée (fonction revenue à l'identique, droits inchangés). 0 sanction en prod : rien d'affiché ne bouge. Prérequis du bloc 3 vérifié : éducateur test `testfinal@gmail.com` rattaché (accepté) au club test, équipe U13 C, 4 joueurs, 3 matchs dont 1 officiel avec score.

### Bloc 3 : saisie d'une sanction et bloc Discipline de la fiche joueur
- Statut : fait côté code (2026-11-27), build et lint ok ; contrôle écran à faire par Kevin (éducateur test et club test)
- Objectif : l'éducateur (et le club) saisit, modifie, corrige le compteur d'une sanction ; la fiche du joueur montre l'historique de la saison (cartons, sanctions, purges).
- Résultat testable : depuis la fiche d'un joueur, « Ajouter une sanction », puis le bloc Discipline affiche « Suspendu, reste 2 matchs ».
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : écran et formulaire classiques.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 3 PLAN-discipline.md`
- Dépend de : bloc 2
- Prérequis : manipulation 3 (éducateur de test rattaché)
- Étapes :
  - Formulaire : motif (liste du bloc 0), matchs ou date de fin, amende, date de décision ; correction manuelle avec raison courte.
  - Bloc Discipline dans [FicheJoueurOnglets.jsx](src/components/FicheJoueurOnglets.jsx) et [FicheJoueurCategorie.jsx](src/components/categories/FicheJoueurCategorie.jsx) (selon le bloc 0).
  - Éducateur non affilié : même écran, sans lien club.
  - Contrôle sur téléphone et ordinateur ; build.
- Ce que je teste pour valider : en éducateur test, saisir une sanction de 2 matchs, la modifier, corriger le compteur à 1 ; en club test, la voir et la modifier.
- Reste à finir :
  - Kevin : tester à l'écran (parcours ci-dessus). Claude n'a pas de session connectée : seuls build, lint et tests (19 verts) sont faits.
  - Le bloc Discipline est dans la carte dépliée d'un joueur (espace éducateur et espace club), pas dans la fenêtre à onglets `FicheJoueurOnglets` : cette fenêtre retombe sur l'ancienne fiche quand aucun modèle d'évaluation n'est publié, donc elle n'aurait pas été joignable pour tous.
  - Décision « matchs officiels sans feuille » : pas de bouton par match (aucun suivi par match en base). L'avertissement affiché propose « corrige le compteur » ; la correction se saisit en « combien de matchs reste-t-il » avec une raison.
  - Un compte en lecture seule (staff couvrant, secrétaire, trésorier) voit les boutons de saisie ; la base refuse et un message clair s'affiche. À masquer proprement plus tard si besoin.
  - Cartons de la saison affichés depuis `stats_match` (booléens), conforme à la note du bloc 2b.
  - Prérempli depuis une alerte : le composant accepte déjà une propriété `prefill` (pour le bloc 4).
- Journal :
  - 2026-11-27 · Sonnet 5.5 · Composant `src/components/discipline/BlocDisciplineJoueur.jsx` (état suspendu, cartons de la saison, saisie, modification, correction du compteur, annulation avec raison, précision interne staff). Branché dans `DashboardEducateur.jsx` et `DashboardClub.jsx` (sauvegardes dans `backups/discipline-bloc3-20261127/`). Éducateur non affilié : même écran, la base gère l'absence de club. Aucune modification de la base. Vérifié : bloc 2b en prod 6/6, build, lint, tests sanctions 19/19.

### Bloc 4 : alerte « décision à saisir »
- Statut : fait côté code (2026-11-28), build, lint et tests (36/36) revérifiés le 2026-11-30 ; contrôle écran à faire par Kevin
- Objectif : quand un joueur atteint 3 jaunes ou reçoit un rouge, l'éducateur et le club voient « décision de la commission à saisir », avec un bouton qui pré-remplit la sanction et un bouton « pas de sanction ».
- Résultat testable : saisir un rouge dans les stats d'un match fait apparaître l'alerte ; saisir la sanction ou « pas de sanction » la fait disparaître.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : branchement sur un panneau existant.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 4 PLAN-discipline.md`
- Dépend de : bloc 3
- Prérequis : aucun
- Étapes :
  - Dans [AlertesPanel.jsx](src/components/AlertesPanel.jsx) : nouvelle alerte, à côté des alertes de cartons existantes, sans les casser.
  - Pré-remplissage : joueur, motif (cumul ou exclusion), date du match.
  - Même alerte dans l'espace club.
- Ce que je teste pour valider : rouge saisi, alerte visible côté éducateur et club, clic, formulaire pré-rempli, enregistrement, alerte partie ; idem avec « pas de sanction ».
- Reste à finir :
  - Kevin : tester à l'écran (parcours ci-dessus). Claude n'a pas de session connectée. Mesure prod 2026-11-28 : 1 carton rouge et 24 jaunes sur les 60 derniers jours, donc au moins une alerte réelle apparaîtra dès la mise en ligne ; « Pas de sanction » ou la saisie la fait partir.
  - Règles choisies : alerte pour les matchs des 60 derniers jours seulement ; un match avec rouge ne donne pas en plus une alerte de cumul ; alerte close par une sanction d'origine, par « Pas de sanction », ou par toute sanction non annulée du joueur datée du match ou après. Le motif d'un rouge n'est pas prérempli (4 motifs d'exclusion possibles), celui d'un cumul l'est.
  - Les anciennes alertes de cartons (menace, trois) restent telles quelles, à côté. L'alerte « 3 avertissements, suspension potentielle » existante fait doublon avec la nouvelle : à revoir au bloc 5 ou 12.
  - Un compte en lecture seule voit les boutons ; la base refuse et un message clair s'affiche.
- Journal :
  - 2026-11-28 · Sonnet 5.5 · `decisionsASaisir` et `chargerDecisionsASaisir` dans `src/lib/sanctions.js` (7 tests ajoutés), composant `src/components/discipline/DecisionsASaisir.jsx` (alerte, formulaire de sanction en fenêtre avec `prefill`, « Pas de sanction » avec confirmation, écrit dans `alertes_discipline_traitees`). Branché dans `AlertesPanel.jsx` (éducateur, compteur du briefing inclus) et `AlertesClub` de `DashboardClub.jsx`. Aucune modification de la base. Le test de la suite complète échoue sur `stripe-webhook-outils` (évaluations_video), sans rapport avec ce bloc.

### Bloc 5 : blocage dans la grille de convocations
- Statut : fait côté code (2026-11-28), 31 tests verts, build ok ; contrôle écran à faire par Kevin
- Objectif : joueur suspendu grisé dans la grille, motif et « reste N matchs » affichés, impossible à cocher sauf forçage confirmé, noté (qui, quand).
- Résultat testable : le joueur suspendu ne se coche pas ; le forçage demande une confirmation explicite et apparaît dans la table des forçages.
- Modèle : sonnet · Effort : high · Coût estimé : moyen
- Pourquoi ce modèle : écran, mais c'est la promesse centrale : chaque chemin de convocation doit être couvert.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort high`, puis `/bloc 5 PLAN-discipline.md`
- Dépend de : bloc 3
- Prérequis : aucun
- Étapes :
  - [GrilleConvocations.jsx](src/components/categories/GrilleConvocations.jsx) et tous les autres endroits où l'on convoque (titulaires, remplaçants, convocation depuis le dashboard éducateur) : les recenser d'abord.
  - Suspension évaluée à la date du match convoqué, pas à aujourd'hui.
  - Fenêtre de forçage claire : « Il est suspendu, reste 1 match. Le convoquer quand même ? » ; enregistrement du forçage.
  - Téléphone et ordinateur ; build.
- Ce que je teste pour valider : convoquer pour samedi un joueur qui doit 1 match : refus ; forçage : accepté et noté ; match suivant : il redevient cochable.
- Reste à finir :
  - Kevin : tester à l'écran (parcours ci-dessus) en éducateur test (U13 C) et en club test. Il faut une sanction active sur un joueur AVEC compte (la saisie du bloc 3 suffit). Claude n'a pas de session connectée.
  - Chemins de convocation recensés : (1) grille d'effectif commun `GrilleConvocations` (RPC `categories_publier_convocation`) ; (2) fenêtre « Sondage dispo / Convocation » du dashboard éducateur (`publierConvocation`, y compris les renforts d'une autre équipe) : les deux sont couverts. `TournoiClub` laissé tel quel (décision de Kevin : un tournoi ne purge pas et ne compte pas). Il n'y a pas de notion titulaire/remplaçant dans les écrans de convocation actuels.
  - Règle confirmée par Kevin (2026-11-30) : un match amical ou un tournoi ne purge jamais une suspension (déjà le cas : seuls championnat et coupe purgent) et ses cartons ne comptent pas. Ajouté `cartonsCompteDansMatch` : appliqué aux alertes « décision à saisir », aux cartons de la saison du bloc Discipline, aux alertes de cartons de l'éducateur (AlertesPanel, tableau de stats) et à celles du joueur (DashboardJoueur). Les totaux de statistiques (jaunes et rouges affichés comme stats) restent inchangés. Un match au type vide ou libre compte (on ne rate pas une décision). Les tournois ne sont donc pas à couvrir dans `TournoiClub`.
  - Si les suspensions ne se chargent pas, l'envoi est bloqué avec un message (on ne convoque jamais à l'aveugle). Si le forçage ne peut pas être noté après la publication, un message le dit et « Mettre à jour » / « Publier » permet de réessayer.
  - Un joueur déjà convoqué puis sanctionné reste coché mais marqué « À confirmer » ; à l'envoi suivant il faut le forcer ou le décocher.
  - Limite connue (bloc 2) : pour un match futur, le décompte ne compte que les matchs joués jusqu'à aujourd'hui ; le forçage reste possible. « Il redevient cochable au match suivant » marche donc une fois le match purgé joué et sa feuille saisie.
  - Le forçage ne couvre pas un compte en lecture seule : la base refuse et le message s'affiche.
- Journal :
  - 2026-11-28 · Sonnet 5.5 · `src/lib/sanctions.js` (raisons de forçage, blocage, chargement des suspensions à la date du match, forçages déjà notés, enregistrement), `src/components/discipline/FenetreForcage.jsx` (question du cadrage, raison en liste fermée, « Autre » exige une précision), branché dans `GrilleConvocations.jsx` et `DashboardEducateur.jsx`. Aucune modification de la base (table `forcages_convocation` du bloc 1). Sauvegardes dans `backups/discipline-bloc5-20261128/`. 6 tests ajoutés (sanctions : 31/31), build ok, lint : aucune erreur nouvelle (les erreurs existantes de DashboardEducateur sont d'avant).

### Bloc 6 : côté joueur et parent, mention RGPD
- Statut : fait (code), contrôle à l'écran par Kevin en attente
- Objectif : la carte d'alerte du joueur passe de « suspension potentielle » à « Suspendu pour le match de samedi, reste 1 match » ; le parent lié voit la même chose ; mention ajoutée dans RgpdJoueur.
- Résultat testable : en joueur test, la carte affiche l'état exact ; un coéquipier ne voit rien.
- Modèle : sonnet · Effort : medium · Coût estimé : faible
- Pourquoi ce modèle : affichage sur des composants existants et un court texte.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 6 PLAN-discipline.md`
- Dépend de : bloc 3
- Prérequis : manipulation 4 (joueur et parent de test)
- Étapes :
  - [ListeAlertes.jsx](src/components/joueur/ListeAlertes.jsx) et l'appel dans DashboardJoueur.
  - Ton neutre, sans honte : factuel, avec la date de fin.
  - Mention discipline dans [RgpdJoueur.jsx](src/components/RgpdJoueur.jsx) (versions joueur et parent).
- Ce que je teste pour valider : connexion joueur test, puis parent, puis un coéquipier.
- Reste à finir :
  - Kevin : tester à l'écran (manipulation 4 d'abord : joueur test avec compte dans l'équipe de l'éducateur test, un parent lié, puis une sanction active saisie en éducateur). Claude n'a pas de session connectée.
  - Phrases : joueur « Tu es suspendu. Reste 1 match. », parent « Votre enfant est suspendu. Reste 1 match. », en pastille rouge. Sous la phrase, « Match concerné : le 05/12 contre X » seulement si le prochain match du calendrier est officiel (championnat, coupe) et couvert par la suspension ; sinon rien (un amical ne purge pas, on ne promet rien).
  - L'ancienne alerte « 3 avertissements : suspension potentielle » disparaît pour l'équipe où une suspension est en cours (doublon réglé).
  - Le parent voit l'écran de l'enfant (mode lecture) : la base ne renvoie que les sanctions de ses enfants, l'écran garde celles de l'effectif affiché. Un coéquipier ne reçoit rien (même fonction base, filtrée sur le joueur et ses parents).
  - Mention RGPD : encart repliable « Ta suspension, qui la voit ? » (version parent « Les sanctions de votre enfant, qui les voit ? »), affiché sous les alertes seulement quand il y a une suspension. Texte à faire relire par le juriste, comme le reste de RgpdJoueur.
  - Motif affiché à la famille (décision de Kevin, 2026-11-30) : « Motif : Cumul d'avertissements. » sous la phrase, fourni par la base à la vue joueur et parent.
  - Les deux branches du dashboard joueur sont branchées (estAffilie et navItems/isPro) via ListeAlertes.
- Journal :
  - 2026-11-30 · Sonnet 5.5 · `alertesSuspension` dans `src/lib/sanctions.js` (+1 test, 33/33), propriété `suspensions` dans `ListeAlertes.jsx`, `InfoRgpdDiscipline` dans `RgpdJoueur.jsx`, branchement dans `DashboardJoueur.jsx` (chargement via `discipline_mes_sanctions`, déjà en base depuis le bloc 1). Aucune modification de la base. Sauvegardes dans `backups/discipline-bloc6-20261130/`. Build ok, lint : 7 erreurs de DashboardJoueur identiques à avant. Incident : un `git stash` lancé par erreur a été défait aussitôt (`git stash pop`), rien perdu ; l'ancien `stash@{1}` n'a pas été touché.

### Bloc 7 : registre discipline du club
- Statut : fait côté code (2026-11-30), 36 tests verts, build et lint ok ; contrôle écran à faire par Kevin
- Objectif : un tableau de toutes les sanctions du club, en cours et passées, filtre par catégorie et par saison, total des amendes, liste des forçages.
- Résultat testable : en club test, le registre liste les sanctions saisies aux blocs 3 à 5 avec le bon total d'amendes.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : écran de liste et de totaux.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 7 PLAN-discipline.md`
- Dépend de : blocs 3 et 5
- Prérequis : aucun
- Étapes :
  - Emplacement dans l'espace club décidé au bloc 0.
  - Filtres catégorie, saison, en cours ou terminées ; total des amendes par catégorie et par saison.
  - Forçages visibles (qui, quand, quel match).
  - Lecture selon les droits du staff ; téléphone et ordinateur.
- Ce que je teste pour valider : filtrer une catégorie, vérifier le total à la main sur 2 ou 3 sanctions, retrouver le forçage du bloc 5.
- Reste à finir :
  - Kevin : tester à l'écran en club test. La prod ne contient encore AUCUNE sanction ni forçage (vérifié le 2026-11-30) : saisir d'abord 2 ou 3 sanctions avec amende (fiche joueur, bloc 3) dans deux catégories, puis un forçage (bloc 5), puis ouvrir Sportif > Discipline.
  - Emplacement : entrée « Discipline » du groupe Sportif du menu club (le bloc 0 ne l'avait pas figé). Visible pour président, directeur sportif, responsables formation, école de foot et préformation, secrétaire, trésorier. Pas de case dans la matrice de permissions du président : elle exige un changement de la base (contrainte `role_permissions_section_check`), hors périmètre. À faire si Kevin veut pouvoir l'ouvrir à d'autres rôles. La base filtre déjà les lignes lues selon le rôle.
  - Secrétaire et trésorier voient sanctions et amendes mais jamais les forçages (la base ne les leur donne pas, section masquée). Rôle comptable non inclus (décision du bloc 1 laissée telle quelle).
  - Les amendes des sanctions annulées ne comptent pas dans les totaux (choix de Claude, affiché à l'écran). Les totaux suivent catégorie et saison, pas le filtre d'état.
  - Le registre est en lecture seule : on saisit et corrige dans la fiche du joueur. La précision interne n'est jamais affichée.
  - Les sanctions d'un éducateur sans club ne figurent pas au registre (pas de registre pour un indépendant, cadrage).
  - Le nom de celui qui a forcé vient de `profiles_public` ; s'il est introuvable, l'écran écrit « un membre du club ».
- Journal :
  - 2026-11-30 · Sonnet 5.5 · Composant `src/components/discipline/RegistreDiscipline.jsx` (filtres catégorie, saison, état ; total des amendes et détail par catégorie ; cartes de sanctions lisibles sur téléphone ; section forçages avec joueur, match, auteur, date, raison). Fonctions pures `filtrerRegistre`, `totalAmendes`, `totauxParGroupe`, `formaterEuros`, `chargerRegistreForcages` dans `src/lib/sanctions.js` (+3 tests, 36/36). Branché dans `DashboardClub.jsx` (entrée de menu, onglet valide, rendu). Aucune modification de la base. Sauvegardes dans `backups/discipline-bloc7-20261130/`. Build et lint ok (aucune erreur nouvelle).

### Bloc 8 : SQL charte, validations et écarts internes
- Statut : fait (appliqué en prod, vérification 12/12 relancée et confirmée le 2026-11-30)
- Objectif : tables de la charte (par club ou par équipe d'indépendant, une version par saison), des validations (joueur ou parent), des écarts internes (type, conséquence, commentaire interne au staff), totalement séparées des sanctions officielles.
- Résultat testable : fichiers `supabase_discipline_bloc8.sql` et compagnons, banc rejouable, score annoncé.
- Modèle : opus · Effort : high · Coût estimé : élevé
- Pourquoi ce modèle : données de comportement de mineurs ; le commentaire interne ne doit jamais être lisible par la famille.
- Lancement : `/clear`, puis `/model opus`, puis `/effort high`, puis `/bloc 8 PLAN-discipline.md`
- Dépend de : bloc 0 (peut se faire avant les blocs 2 à 7 si tu préfères)
- Prérequis : la sauvegarde et l'application viennent après (manipulation 5)
- Étapes :
  - Charte : texte, saison, version, auteur ; validation : joueur ou parent, date, version.
  - Écarts : type et conséquence dans des listes fermées (aucun texte libre visible par la famille) ; commentaire staff dans une colonne ou une table que joueur et parent ne lisent pas.
  - RLS, GRANT par colonne, banc à deux clubs avec joueur, parent, coéquipier ; empreinte et annulation.
- Ce que je teste pour valider : sauvegarde, exécution, vérification passée par Claude.
- Reste à finir :
  - Kevin : `~/Sauvegardes-DigitalFootball/sauvegarder.sh`, puis exécuter `supabase_discipline_bloc8.sql` dans l'éditeur SQL. Ensuite Claude lance `supabase_discipline_bloc8_verification.sql` (attendu TOTAL 12/12 ; avant application la prod donne 0/12) et `supabase_discipline_bloc8_empreinte.sql` (attendu identique à `docs/discipline/banc-test/empreinte_prod_avant_8.csv`, relevée le 2026-11-30). Ne pas appliquer d'autre SQL entre les deux (par exemple le 11a des fiches d'évaluation).
  - Choix faits dans le SQL (à contester avant application si besoin) : (1) charte publiée figée ; la corriger = nouvelle version, qui remplace l'ancienne et doit être revalidée par les familles (le bloc 9 doit prévenir le club avant de publier) ; (2) charte créée pour la saison en cours ou la suivante seulement ; (3) mineur = date de naissance de l'effectif, sinon catégorie (Seniors ou Vétérans = majeur, tout le reste = mineur, côté sûr ; 105 lignes sur 177 sans date en prod) ; (4) clic d'un joueur mineur = « lu », ne compte pas comme validation ; parent ou « papier » = validation ; (5) « papier » permis à l'éducateur de la catégorie, au club, au président et à l'éducateur sans club, même si un parent est relié (le bloc 9 peut ne le proposer que sans parent) ; (6) écarts : club et président lisent l'écart et le commentaire mais n'écrivent pas (matrice) ; staff couvrant lit sans le commentaire ; secrétaire et trésorier rien ; (7) écart annulé = disparaît pour la famille, reste pour le staff, jamais supprimé, commentaire figé ; (8) la famille ne lit jamais la table des écarts, seulement `discipline_mes_ecarts` (date, type, conséquence) ; (9) charte lisible par les joueurs actuels (affiliation acceptée) et leurs parents, pas par les anciens.
  - Pour le bloc 9 : `discipline_mes_chartes()` donne, pour chaque joueur de la famille, la charte en vigueur, mineur ou non, ma validation, « validée » et « lu par le joueur ». Le remplacement de `{club}` dans le modèle reste à l'écran. Les validations se lisent dans `validations_charte` (portée `validation` = compte).
  - Pour le bloc 10 : durée de conservation des écarts à fixer avec la mention RGPD (un écart d'un joueur retiré de l'effectif reste, lien vidé). Le rappel discret D11 (« non convoqué au prochain match ») n'est lisible que par l'éducateur de la catégorie, pas par les autres équipes du club.
  - Hors bloc : les dirigeants délégués (`dirigeant_acces`) n'ont aucun accès aux chartes ni aux écarts (absents de la matrice). Supprimer un éducateur sans club dont des joueurs sont affiliés est déjà bloqué par la base (règle existante des affiliations), sans lien avec ce bloc.
- Journal :
  - 2026-11-30 · Opus 5.5 · Fichiers : `supabase_discipline_bloc8.sql` (4 tables : `chartes_discipline`, `validations_charte`, `ecarts_internes`, `ecarts_internes_commentaire` ; 13 fonctions dont 2 de lecture famille ; 12 règles RLS ; GRANT par colonne), `_verification.sql` (12 contrôles), `_empreinte.sql` (ajoute index et droits de colonnes), `_ANNULATION_NE_PAS_EXECUTER.sql` (bloqué), banc `docs/discipline/banc-test/run_8.sh` + `tests_8.sql`, référence `empreinte_prod_avant_8.csv`. Banc : 220/220 (deux clubs, joueur, parent, parent en attente, coéquipier, staff de 6 rôles, éducateur parti, éducateur sans club ; chaque refus contrôlé). Le banc a trouvé un vrai défaut : un joueur d'un éducateur sans club pouvait valider la charte d'un club (comparaison avec une valeur vide) ; corrigé, et l'ancienne version donne 217/220, donc le test mesure bien. `setup.sql` reçoit `date_naissance` et `secu_membre_club` (copiée de la prod) ; bancs des blocs 1 et 2b toujours 126/126 et 136/136. Base propre : vérification 0/12 puis 12/12, empreinte identique, deuxième application refusée sans effet, annulation testée (0/12, empreinte identique) puis réapplication. Prod (lecture seule) : empreinte relevée, vérification 0/12, PostgreSQL 17.6. Constat : le SQL du bloc 2b est appliqué en prod (la purge lit `stats_match`). Sauvegarde : `backups/discipline-bloc8-20261130/setup.sql`.
  - 2026-11-30 · Opus 5.5 · Clôture : vérification relancée en lecture seule sur la prod, TOTAL 12/12. Aucun changement de code ni de base.

### Bloc 9 : charte du club et validation par la famille
- Statut : fait (2026-11-30), contrôle à l'écran validé par Kevin
- Objectif : le club (ou l'éducateur indépendant) écrit sa charte à partir du modèle ; le joueur, ou le parent pour un mineur, la valide une fois par saison ; l'éducateur voit qui a validé.
- Résultat testable : charte publiée en club test, validée en joueur test, coche visible chez l'éducateur.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : éditeur de texte et case de validation.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 9 PLAN-discipline.md`
- Dépend de : bloc 8 appliqué
- Prérequis : aucun
- Étapes :
  - Éditeur de charte avec le modèle du bloc 0 prérempli, nouvelle version par saison.
  - Carte « Charte du club à lire et valider » côté joueur et parent.
  - Liste des validations par équipe chez l'éducateur.
- Ce que je teste pour valider : écrire, publier, valider, vérifier la liste ; changer de saison fictive n'est pas demandé.
- Reste à finir :
  - Kevin : parcours écran (voir compte rendu) avec le club test, l'éducateur testfinal et un joueur test avec un parent lié. Rien n'est commité ni poussé.
  - Non testé de bout en bout par Claude : les écritures en prod sont à Kevin. Le SQL est couvert par le banc du bloc 8 (220/220) ; l'écran a seulement été compilé et sa logique pure testée (tests/charte.test.js).
  - Limites : « Charte signée sur papier » proposé même quand un parent est relié (choix 5 du bloc 8). Le club (hors président) ne fait que lire le résumé. Le résumé club compte les joueurs des catégories du club (club_categorie_id). Aucun rappel ni alerte « charte non validée » (hors bloc).
- Journal :
  - 2026-11-30 · Sonnet 5.5 · Prérequis : SQL du bloc 8 appliqué par Kevin, vérification 12/12 et empreinte identique relevées en lecture seule. Fichiers : `src/lib/charte.js` (modèle, saisons, état de validation), `src/components/discipline/CharteEditeur.jsx` (brouillon, publication avec avertissement de revalidation, retrait), `ValidationsCharte.jsx` (liste par équipe avec papier ; résumé par catégorie pour le club), `CharteFamille.jsx` (carte joueur et parent, 2 emplacements dans DashboardJoueur), branchés dans DashboardClub (onglet Discipline, éditeur réservé au président), DashboardEducateur (Mon équipe ; éditeur seulement pour l'éducateur sans club), `tests/charte.test.js` (4 tests). Build OK.


### Bloc 10 : écarts internes
- Statut : à faire
- Objectif : l'éducateur note un écart (type, conséquence, commentaire interne) ; le joueur et ses parents voient l'écart et la conséquence, jamais le commentaire ; aucun mélange avec les sanctions officielles.
- Résultat testable : écart saisi, visible chez le joueur sans le commentaire, absent du registre officiel et de la grille de convocations.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : formulaire court et affichage.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 10 PLAN-discipline.md`
- Dépend de : bloc 9
- Prérequis : aucun
- Étapes :
  - Saisie depuis la fiche joueur, section « Vie d'équipe » distincte du bloc Discipline officiel.
  - Vue joueur et parent, ton neutre.
  - Mention dans RgpdJoueur si le bloc 0 l'a prévu.
- Ce que je teste pour valider : saisir « retard, rappel oral » avec un commentaire ; joueur et parent voient l'écart, pas le commentaire.
- Reste à finir :
  - Kevin : parcours écran (voir compte rendu). Rien n'est commité ni poussé. Aucun SQL.
  - Non testé de bout en bout par Claude (écritures en prod = Kevin). Le SQL est couvert par le banc du bloc 8 (220/220) ; l'écran est compilé et sa logique pure testée (tests/ecarts.test.js).
  - Choix : le club (hors éducateur) lit seulement, sans bouton de saisie (règle de la base). Le staff couvrant lit l'écart sans la note. Écart annulé : disparaît pour la famille, reste barré chez le staff. Conservation : mention RGPD (`InfoRgpdEcarts`) dit que l'écart suit la fiche tant que le joueur est dans l'effectif ; texte à faire relire par le juriste.
  - Le rappel D11 « non convoqué au prochain match » n'est qu'une conséquence notée : aucun lien avec la grille de convocations (voulu, jamais mélangé). Aucune alerte d'écart.
  - 6 tests en échec hors chantier (catalogue des outils : evaluations_video), à regarder à part.
- Journal :
  - 2026-11-30 · Sonnet 5.5 · Fichiers : `src/lib/ecarts.js` (listes fermées, tri), `src/components/discipline/EcartsInternes.jsx` (section « Vie d'équipe » : noter, modifier, annuler avec raison, note interne), `EcartsFamille.jsx` (carte repliable joueur et parent via `discipline_mes_ecarts`, sans note), `InfoRgpdEcarts` dans `RgpdJoueur.jsx`, branchés dans DashboardEducateur, DashboardClub (lecture seule) et DashboardJoueur (2 emplacements), `tests/ecarts.test.js` (2 tests). Build ok. Sauvegardes dans `backups/discipline-bloc10-20261130/`.

### Bloc 11 : bilan fair-play
- Statut : fait (2026-11-30), contrôle à l'écran à faire par Kevin
- Objectif : nombre de cartons par match de l'équipe, comparé au début de saison, visible du staff et du club seulement.
- Résultat testable : un encart avec la courbe ou les chiffres de l'équipe test.
- Modèle : sonnet · Effort : medium · Coût estimé : faible
- Pourquoi ce modèle : calcul simple sur des données existantes, aucun SQL.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 11 PLAN-discipline.md`
- Dépend de : bloc 2
- Prérequis : aucun
- Étapes :
  - Calcul à partir de `stats_match_joueur` et `matchs_equipe` (matchs officiels).
  - Encart staff et vue club par catégorie, utile au challenge fair-play.
  - Pas de chiffre affiché s'il y a trop peu de matchs (seuil fixé au bloc).
- Ce que je teste pour valider : comparer les chiffres affichés à un comptage à la main sur l'équipe test.
- Reste à finir :
  - Kevin : comparer à la main (voir compte rendu). Rien n'est commité ni poussé. Aucun SQL.
  - Non testé à l'écran par Claude (lecture prod via l'écran seulement). Logique pure testée (tests/fairplay.test.js, 3 tests) ; build ok.
  - Choix : seuil de 6 matchs officiels avec feuille saisie ; début = première moitié, récent = seconde moitié (même taille) ; un joueur avec jaune et rouge au même match = 2 cartons ; amical, tournoi, texte libre et match sans aucune ligne de stats sont écartés (le nombre écarté est affiché). Le club voit le bilan dans l'onglet Discipline, l'éducateur dans « Mon équipe », jamais joueur ni parent. Dépend des droits de lecture existants sur `matchs_equipe` et `stats_match` : si un rôle du staff club ne voit rien, c'est la RLS.
  - 6 tests en échec hors chantier (catalogue des outils), inchangés.
- Journal :
  - 2026-11-30 · Sonnet 5.5 · Fichiers : `src/lib/fairplay.js`, `src/components/discipline/BilanFairPlay.jsx`, `tests/fairplay.test.js`, branchés dans DashboardClub (onglet Discipline, sous le registre) et DashboardEducateur (Mon équipe, sous la charte). Build ok.

### Bloc 12 : contrôle final, nettoyage, mise en production
- Statut : contrôles faits (2026-11-30), commité et poussé (fc7bc75, 2026-11-30)
- Objectif : tout le parcours du brief vérifié de bout en bout, trois formats d'écran, console propre, build, puis commit et push sur ton ok.
- Résultat testable : compte rendu avec chaque point du brief et sa preuve ; site en production après ton ok.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : vérification et nettoyage, sans logique nouvelle.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 12 PLAN-discipline.md`
- Dépend de : blocs 0 à 11 (ou 0 à 7 si la charte est reportée)
- Prérequis : manipulation 7
- Étapes :
  - Parcours complet : rouge, alerte, sanction, grille bloquée, forçage, purge, registre, vue joueur et parent, charte, écart, bilan.
  - Vérifier qu'aucun écart interne n'apparaît côté officiel et l'inverse.
  - Ranger les sauvegardes du chantier, mettre à jour ce plan et la mémoire.
  - Commit en français, push seulement sur ton ok.
- Ce que je teste pour valider : le parcours complet en ligne après la mise en production.
- Reste à finir :
  - Kevin : ok pour commit + push (= production Vercel). Puis parcours complet en ligne.
  - Non vérifié à l'écran par Claude (connexion impossible) : parcours rouge, alerte, sanction, grille bloquée, forçage, purge, registre, vue joueur et parent, charte, écart, bilan, sur trois formats.
  - Ne pas commiter `backups/` (sauvegardes locales, hors dépôt). Commiter `docs/discipline/`, les SQL, les tests.
  - 6 tests en échec hors chantier (catalogue des outils), inchangés.
- Journal :
  - 2026-11-30 (suite) · Retours de Kevin après la mise en ligne : décision de sanction réservée au club ou président (éducateur de club en lecture seule, alerte retirée de son accueil) ; bilan fair-play déplacé dans Stats équipe > Discipline (après Ressenti RPE). Poussé (19e49a8). SQL de blocage écrit : `supabase_discipline_decision_club.sql` (+ `_verification`, `_empreinte`, `_ANNULATION_NE_PAS_EXECUTER`). Il remplace 5 règles d'écriture (sd_ajout, sd_modif, sdi_ajout, sdi_modif, adt_ajout) par une nouvelle fonction `secu_discipline_decision` (club ou président, ou éducateur sans club). Forçage de convocation inchangé. Testé sur base jetable : 18/18 (`docs/discipline/banc-test/tests_decision.sql`). **Pas encore appliqué en prod** : sauvegarde, empreinte, application, empreinte, vérification (8 lignes true).
  - 2026-11-30 · Sonnet 5.5 · Build ok ; npm test : 574 réussis, 6 échecs hors chantier. Les 7 tables discipline existent en prod. Séparation officiel / interne vérifiée dans le code (les écarts et la charte n'utilisent que `formaterDate` de sanctions.js ; aucune table de sanctions dans leurs composants). Pas de console.log, TODO ni emoji.
