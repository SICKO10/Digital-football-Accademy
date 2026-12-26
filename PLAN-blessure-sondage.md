# PLAN : Blessure déclarée dans le sondage, reliée à Santé
Date : 2026-12-26 · Brief : BRIEF-blessure-sondage.md
Quand un joueur répond « Blessé » à un sondage, il touche la zone du corps : la blessure apparaît directement dans Santé de chacun de ses éducateurs, sans ressaisie.
Quand il répond ensuite « Présent », l'éducateur reçoit une alerte « Reprise possible ? » et clôture en un clic.

## Décisions prises (brief + /plan du 2026-12-26)
- Une blessure vaut pour toutes les équipes du joueur : une ligne `blessures` par `equipe_joueur_id` (affiliations acceptées), toutes liées par un même identifiant de déclaration.
- **Tout suit partout** : une correction, une suppression ou une clôture faite par le joueur ou par n'importe lequel de ses éducateurs s'applique à toutes les copies.
- Pas de statut « à confirmer » : la blessure arrive « en cours ».
- Sondage : le joueur choisit seulement la zone (gravité facultative, légère par défaut). Le type est rempli « À préciser » et se corrige ensuite dans Santé.
- **Parents : on garde la lecture** (`parent_lit_blessures` inchangée). « Réservé » veut dire : pas les autres joueurs, pas le club, pas les sponsors.
- Le joueur garde la lecture de ses blessures.
- Pas de doublon : si une blessure non guérie existe déjà pour cette zone, le sondage ne crée rien (message « déjà signalée »).
- Liste de zones unique, partagée entre sondage, Santé joueur et Santé équipe. Les zones existantes gardent leur nom exact (les anciennes blessures en dépendent).
- Périmètre : `SondageSemaine` (table `disponibilites`) et `SondageCategorie` (table `disponibilites_categorie`).
- Défaut technique choisi : les écritures qui doivent se répercuter (créer, corriger, supprimer, clôturer) passent par des fonctions SQL protégées, pas par des droits directs. Raison : l'éducateur A n'a pas le droit de modifier la copie de l'éducateur B ; une fonction le fait proprement, en une seule fois, après avoir vérifié qui demande.
- Défaut : le joueur ne peut corriger ou supprimer que les blessures qu'il a déclarées lui-même (sondage ou Santé), pas celles créées par l'éducateur.

## Points relevés dans le code (2026-12-26)
- `blessures` : `type_blessure` et `educateur_id` obligatoires ; statuts `en_cours`, `en_soin`, `retour_prog`, `gueri` ; gravités `legere`, `moderee`, `grave`.
- Règles actuelles : `educateur_gere_blessures` (tout), `joueur_declare_blessure` (ajout), `joueur_lit_blessures`, `parent_lit_blessures`.
- `SanteJoueur.jsx` déclare une blessure pour une seule équipe (`maybeSingle` sur l'affiliation) : un joueur dans deux équipes provoque une erreur. Corrigé au bloc 3.
- Liste `ZONES_CORPS` et dessin `BODY_ZONES` copiés dans `SanteJoueur.jsx` (et à vérifier dans `SanteEquipe.jsx`).

## Ce que je dois fournir
| Élément | Pourquoi | Où le trouver | Nécessaire avant |
|---|---|---|---|
| Un compte joueur de test affilié à **deux équipes** (ou en créer un) | Tester la copie de la blessure dans les deux équipes | Ton espace club test (deabreu.amorim+club@) | Bloc 3 |
| Le compte éducateur de test (testfinal@gmail.com, U13 C) | Voir la blessure arriver côté Santé et l'alerte de reprise | Déjà existant | Bloc 5 |
| Un sondage de la semaine et un sondage de catégorie ouverts pour ce joueur | Répondre « Blessé » puis « Présent » | Créer une séance ou un match sur l'équipe test | Bloc 3 |

## Manipulations à faire moi-même
1. Avant le bloc 1 : lancer la sauvegarde `~/Sauvegardes-DigitalFootball/sauvegarder.sh`.
2. Pendant le bloc 1 : relire puis exécuter `supabase_blessure_sondage.sql` dans l'éditeur SQL Supabase, puis me dire « fait » pour que je lance les requêtes de vérification.
3. Avant le bloc 3 : préparer le joueur test dans deux équipes et un sondage ouvert.
4. Au bloc 7 : faire le parcours complet sur téléphone, puis dire « ok » pour la mise en production (un push sur main = production via Vercel).

## Répartition suggérée
Je ne vois pas ta barre de statut d'ici : adapte selon ton compteur.
- Jour 1 : bloc 0 (faible) puis bloc 1 (Opus, élevé). Le bloc 1 seul dans sa fenêtre si la barre « 5h » dépasse 30 %.
- Jour 2 : blocs 2 et 3.
- Jour 3 : blocs 4 et 5.
- Jour 4 : blocs 6 et 7.
Rappel : `/clear` et une session neuve par bloc.

## Blocs

### Bloc 0 : mise en place et liste de zones unique
- Statut : fait (code, 2026-12-26) ; test visuel à faire par Kevin
- Objectif : sauvegarde, point Git propre, et une seule source pour la liste des zones (sans changer ce que voit l'utilisateur).
- Résultat testable : Santé joueur et Santé équipe s'affichent exactement comme avant ; la liste vit dans un seul fichier.
- Modèle : haiku · Effort : low · Coût estimé : faible
- Pourquoi ce modèle : déplacement de code sans décision.
- Lancement : `/clear`, puis `/model haiku`, puis `/effort low`, puis `/bloc 0 PLAN-blessure-sondage.md`
- Dépend de : rien
- Prérequis : aucun
- Étapes :
  - Vérifier `git status` et signaler les fichiers modifiés non commités (sans y toucher).
  - Créer `src/lib/zonesCorps.js` avec `ZONES_CORPS`, `BODY_ZONES`, `GRAVITE_LABELS`, `STATUT_META` si partagés.
  - Remplacer les copies dans `SanteJoueur.jsx` et `SanteEquipe.jsx` par un import.
  - `npm run build` sans erreur.
- Ce que je teste pour valider : ouvrir Santé côté joueur et côté éducateur, le corps et la liste sont identiques à avant.
- Reste à finir :
  - Test visuel de Santé joueur et Santé équipe (Kevin).
  - `STATUT_META` non partagé : il dépend des couleurs du thème (hook `useColors`), il reste dans chaque fichier.
  - Dans `SanteEquipe.jsx`, l'import est placé après les icônes (valide, mais à remonter en tête au bloc 3 si on touche le fichier).
- Journal :
  - 2026-12-26 · Haiku 5.5 · effort low. Sauvegarde des deux fichiers : `backups/blessure-bloc0-20261226/`. Créé `src/lib/zonesCorps.js` (ZONES_CORPS, BODY_ZONES, GRAVITE_LABELS). Imports ajoutés dans `SanteJoueur.jsx` et `SanteEquipe.jsx`. `npm run build` : sans erreur. Pas de commit (git : fichiers non liés déjà modifiés, non touchés).

### Bloc 1 : base de données (SQL)
- Statut : fait (SQL appliqué en production par Kevin, 13/13 vérifications au vert, 2026-12-26)
- Objectif : préparer la table et les fonctions qui créent, corrigent, suppriment et clôturent une blessure dans toutes les équipes du joueur.
- Résultat testable : fichier `supabase_blessure_sondage.sql` exécuté par Kevin ; requêtes de vérification lancées par Claude, toutes au vert.
- Modèle : opus · Effort : high · Coût estimé : élevé
- Pourquoi ce modèle : données de santé de mineurs et droits d'accès, une erreur coûte cher.
- Lancement : `/clear`, puis `/model opus`, puis `/effort high`, puis `/bloc 1 PLAN-blessure-sondage.md`
- Dépend de : bloc 0
- Prérequis : sauvegarde lancée par Kevin
- Étapes :
  - Nouvelles colonnes : `declaration_id` (relie les copies ; rempli avec `id` pour les anciennes blessures), `origine` (`educateur`, `joueur`, `sondage`), `origine_reponse_id` et `origine_table` (lien vers la réponse au sondage), `reprise_vue_le` (pour « Pas encore » sur l'alerte de reprise).
  - Fonction `declarer_blessure(zone, gravite, origine, reponse)` : vérifie que l'appelant est le joueur, crée une copie par affiliation acceptée avec le bon `educateur_id`, saute les équipes où la zone est déjà blessée non guérie, renvoie le nombre de copies créées.
  - Fonctions `modifier_blessure`, `supprimer_blessure`, `cloturer_blessure(declaration_id, date_retour)` : vérifient que l'appelant est le joueur déclarant ou un éducateur d'une copie, puis agissent sur toutes les copies.
  - Fonctions réservées aux comptes connectés (retirer l'accès public et anonyme), sans toucher `parent_lit_blessures` ni `joueur_lit_blessures`.
  - Requêtes de vérification (SELECT seulement) : colonnes, règles, droits des fonctions, anciennes blessures toutes avec un `declaration_id`.
- Ce que je teste pour valider : exécuter le fichier, dire « fait », lire le compte rendu des vérifications.
- Mode d'emploi des fonctions (pour les blocs 3 à 6) :
  - `declarer_blessure(p_zone, p_gravite='legere', p_origine='sondage'|'joueur', p_reponse_id, p_reponse_table='disponibilites'|'disponibilites_categorie', p_type, p_date_debut, p_notes)` renvoie `{declaration_id, copies_creees, equipes_deja_signalees, equipes_total}`. `equipes_total = 0` : aucune équipe ; `copies_creees = 0` et `equipes_deja_signalees > 0` : « déjà signalée ». La réponse au sondage doit déjà être enregistrée avec le statut `blesse` (récupérer son `id` avec `.select('id')` après l'upsert).
  - `modifier_blessure(declaration_id, champs_json)` : joueur = zone_corps, gravite, type_blessure, date_debut, date_retour_estimee ; éducateur = les mêmes + statut, date_retour_effective, notes. Renvoie le nombre de copies.
  - `supprimer_blessure(declaration_id)`, `cloturer_blessure(declaration_id, date_retour)` : renvoient le nombre de copies.
  - `reprise_vue_le` : l'éducateur le met à jour en direct sur sa copie (droit existant).
- Reste à finir :
  - Bloc 3 : Santé joueur affichera une ligne par équipe pour une même blessure : regrouper par `declaration_id`.
  - Bloc 4 : `GrilleConvocations.jsx` et `categoriesGrille.js` ne connaissent que `present`/`absent` dans `disponibilites_categorie` : gérer `blesse`.
  - Bloc 5 : `SanteEquipe.jsx` modifie et supprime encore en direct (une seule copie) : passer par les fonctions.
  - Bloc 7 : retirer la règle `joueur_declare_blessure` une fois Santé joueur branché sur `declarer_blessure` (garde-fou déjà en place : une insertion directe du joueur reste une déclaration isolée, origine `joueur`).
  - Limite connue : corriger `date_debut` ne recalcule pas la `saison`.
  - Choix par défaut à confirmer par Kevin : un éducateur qui supprime efface toutes les copies, y compris le suivi médical ajouté par un autre éducateur ; le joueur, lui, est bloqué dès qu'un suivi existe.
  - Hors périmètre, noté : fichiers de `documents-medicaux` laissés orphelins quand une blessure est supprimée (déjà le cas avant) ; droits de table complets pour `anon` sur `blessures` (protégés par les règles, à resserrer un jour).
- Journal :
  - 2026-12-26 · Opus 5.5 · effort high. Structure lue en production (lecture seule). Écrit `supabase_blessure_sondage.sql` et `supabase_blessure_sondage_verif.sql`. Testé sur une base Postgres 17 jetable en local (copie des tables et règles) : 28 scénarios conformes (copies dans 2 équipes, doublon, joueur sans équipe, accès refusé à un autre joueur et à un éducateur sans lien, garde-fou, clôture, suppression, bilan), 13 contrôles de vérification au vert, fichier rejouable deux fois. Écarts au plan : ajout de `blesse` au sondage de catégorie (la base le refusait, nécessaire au bloc 4) ; `joueur_maj_date_retour` étendue à toutes les copies ; bilans médicaux recruteur dédoublonnés ; réparation de `bilan_medical_detail`, qui plantait déjà en production (erreur 42702, vérifié par un appel en lecture) ; déclencheur `blessures_garde_liaison` qui empêche de relier sa ligne à la blessure d'un autre joueur ; suppression par le joueur bloquée si un suivi médical existe.

### Bloc 2 : liste de zones élargie et corps humain
- Statut : fait (code, 2026-12-26) ; test visuel à faire par Kevin
- Objectif : ajouter les zones manquantes (ischio-jambiers gauche et droit, fessier, abdominaux, hanche gauche et droite, pied gauche et droit, poignet et main, coude) sans renommer les zones existantes.
- Résultat testable : les nouvelles zones apparaissent dans la liste de Santé ; celles visibles de face sont cliquables sur le dessin.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : petit travail visuel sur le dessin SVG.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 2 PLAN-blessure-sondage.md`
- Dépend de : bloc 0
- Prérequis : aucun
- Étapes :
  - Compléter `ZONES_CORPS` dans `src/lib/zonesCorps.js`, rangées du haut vers le bas du corps.
  - Ajouter au dessin les zones visibles de face (abdominaux, hanches, pieds, bras) ; les zones de dos (ischio-jambiers, fessier) restent choisissables dans la liste.
  - Vérifier sur une largeur téléphone que les zones restent assez grandes pour le doigt.
- Ce que je teste pour valider : Santé joueur, toucher chaque nouvelle zone, la déclarer, la voir en orange.
- Reste à finir :
  - Test visuel téléphone par Kevin (zones assez grandes pour le doigt : hanches et poignets sont les plus petites, ~16 px).
  - Coude et « Poignet et main » : une seule valeur, dessinée des deux côtés (pas de côté gauche/droit, comme prévu au plan).
  - Fessier et ischio-jambiers : liste seulement (corps vu de dos = bloc optionnel A).
  - Le dessin est dans SanteJoueur seulement ; SanteEquipe n'utilise que la liste déroulante.
- Journal :
  - 2026-12-26 · Sonnet 5.5 · effort medium. `ZONES_CORPS` passée de 16 à 26 zones (anciennes valeurs inchangées, réordonnées haut vers bas). `BODY_ZONES` : ajout abdominaux, hanches, coudes, poignets/mains, pieds ; Côtes/Dos raccourcis pour loger Abdominaux. Dessin agrandi (viewBox 160x320, largeur max 170 px), clés React par index. Aucune contrainte SQL sur `zone_corps`. `npm run build` sans erreur ; rendu du dessin vérifié en image (pas de chevauchement). Pas de commit.

### Bloc 3 : « Blessé » dans le sondage de la semaine
- Statut : fait (code, 2026-12-26) ; test sur compte joueur à faire par Kevin
- Objectif : au clic sur « Blessé », une fenêtre demande la zone (dessin + liste) et la gravité facultative ; la confirmation enregistre la réponse et crée la blessure dans toutes les équipes.
- Résultat testable : répondre « Blessé » sur un entraînement, choisir « Genou gauche », la blessure existe pour les deux équipes du joueur test.
- Modèle : sonnet · Effort : high · Coût estimé : moyen
- Pourquoi ce modèle : écran joueur avec un enchaînement réponse puis blessure à ne pas rater.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort high`, puis `/bloc 3 PLAN-blessure-sondage.md`
- Dépend de : blocs 1 et 2
- Prérequis : joueur test dans deux équipes, sondage ouvert
- Étapes :
  - Créer un composant réutilisable `ChoixZoneBlessure` (dessin + liste + gravité, texte court : « Où as-tu mal ? »).
  - Dans `SondageSemaine.jsx` : « Blessé » ouvre ce composant ; Annuler = rien n'est enregistré ; Valider = réponse enregistrée puis appel de `declarer_blessure`.
  - Messages clairs : « Blessure transmise à ton éducateur », ou « Cette blessure est déjà signalée ».
  - Brancher aussi la déclaration de `SanteJoueur.jsx` sur `declarer_blessure` (corrige l'erreur du joueur dans deux équipes).
  - Aucun emoji ajouté.
- Ce que je teste pour valider : depuis le compte joueur test, répondre « Blessé », puis vérifier dans Santé joueur ; tenter une deuxième fois la même zone.
- Reste à finir :
  - Test par Kevin sur le joueur test dans deux équipes : « Blessé » dans le sondage de la semaine, puis seconde tentative sur la même zone (message « déjà signalée »), puis Santé joueur et Santé équipe (testfinal).
  - Santé joueur affiche une seule ligne par blessure (copies regroupées par `declaration_id`) ; le statut montré est celui de la copie la plus récente. Les changements de statut par l'éducateur ne se répercutent sur toutes les copies qu'au bloc 5.
  - Si la réponse « Blessé » est enregistrée mais que `declarer_blessure` échoue, la réponse reste enregistrée et le joueur peut recliquer « Blessé » pour réessayer.
  - Lint : une erreur déjà présente avant (`charger()` dans un effet de SondageSemaine), non touchée.
  - Un joueur sans équipe : la réponse est enregistrée, message explicite, aucune blessure.
- Journal :
  - 2026-12-26 · Sonnet 5.5 · effort high. Bloc 1 clos avant de commencer (SQL appliqué par Kevin, 13/13 au vert). Créé `src/components/CorpsHumain.jsx` (sorti de SanteJoueur) et `src/components/ChoixZoneBlessure.jsx` (fenêtre « Où as-tu mal ? » : dessin, liste, ressenti facultatif, Valider désactivé sans zone). `SondageSemaine.jsx` : « Blessé » ouvre la fenêtre, Annuler n'enregistre rien, Valider = upsert de la réponse puis `declarer_blessure` (origine sondage). `SanteJoueur.jsx` : déclaration via `declarer_blessure` (origine joueur, corrige l'erreur du joueur dans deux équipes), blessures regroupées par déclaration, suivis et rééducation lus sur toutes les copies. `npm run build` sans erreur. Non testé en conditions réelles (pas de compte joueur de test utilisable sans écrire en production). Pas de commit.

### Bloc 4 : sondage de catégorie et corrections par le joueur
- Statut : fait (code, 2026-12-26) ; test sur compte joueur à faire par Kevin
- Objectif : même parcours dans `SondageCategorie.jsx`, et le joueur peut corriger ou supprimer une blessure qu'il a déclarée.
- Résultat testable : « Blessé » dans un sondage de catégorie crée la blessure ; dans Santé joueur, boutons Corriger et Supprimer sur ses propres déclarations, avec effet dans toutes les équipes.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : réutilisation du composant du bloc 3, peu de logique nouvelle.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 4 PLAN-blessure-sondage.md`
- Dépend de : bloc 3
- Prérequis : un sondage de catégorie ouvert pour le joueur test
- Étapes :
  - Brancher `ChoixZoneBlessure` dans `SondageCategorie.jsx` (origine `disponibilites_categorie`).
  - Dans `SanteJoueur.jsx` : Corriger (zone, gravité, type) et Supprimer (avec confirmation) via les fonctions du bloc 1, seulement pour les blessures d'origine `joueur` ou `sondage`.
  - Texte d'aide : « Erreur de clic ? Corrige ou supprime ici. »
- Ce que je teste pour valider : déclarer par erreur, supprimer, vérifier côté éducateur que la blessure a disparu des deux équipes.
- Reste à finir :
  - Test par Kevin : « Blessé » dans un sondage de catégorie (joueur d'une catégorie en effectif commun), puis Corriger et Supprimer dans Santé joueur, puis vérifier côté éducateur (testfinal) que la blessure a changé ou disparu dans les deux équipes.
  - Le bouton « Blessé » n'apparaît que pour une catégorie en effectif commun (sondage de catégorie) ; la grille de convocations lisait déjà `blesse`, rien à changer.
  - Suppression refusée par la base si un suivi médical ou une rééducation existe : le message de la base s'affiche (« demande-lui de la supprimer »).
  - Corriger ne change pas la date de début ni la date de reprise (la date de reprise garde son bloc existant).
- Journal :
  - 2026-12-26 · Sonnet 5.5 · effort medium. `SondageCategorie.jsx` : bouton « Blessé » à côté de Présent/Absent, même fenêtre `ChoixZoneBlessure`, upsert puis `declarer_blessure` (table `disponibilites_categorie`), mêmes messages que le sondage de la semaine, affichage « Blessé » en lecture seule. `SanteJoueur.jsx` : Corriger (zone, type, gravité) via `modifier_blessure` et Supprimer avec confirmation via `supprimer_blessure`, seulement pour les origines `joueur` et `sondage`, texte « Erreur de clic ? Corrige ou supprime ici. ». `npm run build` et eslint sur les deux fichiers : sans erreur. Non testé en conditions réelles (pas de joueur de test sans écrire en production). Pas de commit.

### Bloc 5 : côté éducateur, étiquette et réponses du sondage
- Statut : fait (code, 2026-12-26) ; test par Kevin (testfinal) à faire
- Objectif : l'éducateur voit d'où vient la blessure et ses modifications se répercutent partout.
- Résultat testable : dans Santé équipe, la carte porte « Déclarée via sondage » et « Type à préciser » ; dans les réponses du sondage, « Blessé » affiche la zone.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : affichage et branchement sur les fonctions existantes.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 5 PLAN-blessure-sondage.md`
- Dépend de : bloc 3
- Prérequis : une blessure déclarée par le joueur test
- Étapes :
  - `SanteEquipe.jsx` : étiquette « Déclarée via sondage », mise en avant discrète de « À préciser » pour inviter à compléter le type.
  - Brancher modification, suppression et passage en « guéri » de l'éducateur sur les fonctions du bloc 1 (effet sur toutes les copies).
  - [IDÉE] Dans la vue des réponses du sondage côté éducateur, afficher la zone à côté de « Blessé » (ex. « Blessé, genou gauche ») : il compose son équipe sans ouvrir Santé.
- Ce que je teste pour valider : compte testfinal, ouvrir Santé, compléter le type, vérifier que l'autre équipe du joueur voit la même chose.
- Reste à finir :
  - Test par Kevin (testfinal) : ouvrir une blessure venue du sondage, compléter le type, enregistrer, vérifier dans l'autre équipe du joueur ; ouvrir « Sondage dispo » d'un match et lire « Blessé, genou gauche ».
  - La zone affichée dans le sondage est la blessure non guérie la plus récente du joueur dans l'équipe, pas forcément celle déclarée pour ce match précis.
  - Le sondage des entraînements et la grille de convocations de catégorie n'affichent pas encore la zone (seule la modale « Sondage dispo » d'un match est faite).
  - Lint : erreur `chargerBlessures` dans un effet, déjà présente avant, non touchée.
- Journal :
  - 2026-12-26 · Sonnet 5.5 · effort medium. `SanteEquipe.jsx` : modification (statut, dates, notes, type, zone) via `modifier_blessure` et suppression via `supprimer_blessure` (effet sur toutes les copies, confirmation mentionnant l'autre équipe) ; champs Type et Zone ajoutés dans l'onglet Retour compétition ; étiquettes « Déclarée via sondage » et « Type à préciser » sur la carte et le détail. `DashboardEducateur.jsx` : la modale « Sondage dispo » d'un match affiche « Blessé, zone ». `npm run build` sans erreur. Non testé en conditions réelles. Pas de commit.

### Bloc 6 : alerte « Reprise possible ? »
- Statut : fait (code, 2026-12-26) ; test sur comptes joueur et éducateur à faire par Kevin
- Objectif : quand un joueur avec une blessure en cours répond « Présent » à un événement après le début de sa blessure, l'éducateur voit une alerte et clôture en un clic.
- Résultat testable : le joueur test répond « Présent » ; dans Santé équipe, un encart « Reprise possible ? » avec deux boutons : « Clôturer la blessure » (statut guéri, date de retour du jour, modifiable) et « Pas encore » (l'alerte revient au prochain « Présent »).
- Modèle : sonnet · Effort : high · Coût estimé : moyen
- Pourquoi ce modèle : croisement des réponses des deux sondages avec les blessures, à bien cadrer pour éviter les fausses alertes.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort high`, puis `/bloc 6 PLAN-blessure-sondage.md`
- Dépend de : blocs 1 et 5
- Prérequis : une blessure en cours sur le joueur test
- Étapes :
  - Calculer les reprises possibles à partir de `disponibilites` et `disponibilites_categorie` (réponse « Présent » plus récente que la blessure et que `reprise_vue_le`).
  - Encart en tête de Santé équipe, avec nom, zone, date de la réponse.
  - Pastille sur l'onglet Santé du dashboard éducateur quand une alerte attend.
  - Pas de clôture automatique.
- Ce que je teste pour valider : répondre « Présent » côté joueur, voir l'alerte côté éducateur, tester « Pas encore » puis « Clôturer ».
- Reste à finir :
  - Test par Kevin : joueur test blessé répond « Présent » (sondage de la semaine ou de catégorie) ; côté testfinal, pastille orange sur « Mon équipe » et sur l'onglet Santé, encart « Reprise possible ? » en tête de Santé ; « Pas encore » fait disparaître l'encart ; une nouvelle réponse « Présent » le fait revenir ; « Clôturer la blessure » passe le joueur en guéri dans toutes ses équipes.
  - Règle de l'alerte : réponse « Présent » plus récente que la création de la blessure et que le dernier « Pas encore ». Une réponse donnée avant la blessure ne déclenche rien. Les blessures anciennes non guéries peuvent donc alerter dès qu'un joueur répond « Présent » (voulu).
  - Changement hors blessure : les réponses du joueur au sondage (`SondageSemaine` et `DashboardJoueur`) enregistrent maintenant `updated_at` (la base ne le mettait pas à jour sur un changement de réponse). Les anciennes réponses gardent leur date de création.
  - Pas de pastille pour un dirigeant délégué. Un joueur sans compte lié (`joueur_id` vide) ne peut pas répondre au sondage, donc jamais d'alerte pour lui.
  - Lint : une erreur `chargerReprises` dans un effet, même motif que `chargerBlessures` (déjà présent), non traitée.
- Journal :
  - 2026-12-26 · Sonnet 5.5 · effort high. Créé `src/lib/reprisesBlessures.js` (`chargerReprisesPossibles`, croise blessures non guéries et réponses « Présent » des deux sondages, une alerte par déclaration). `SanteEquipe.jsx` : encart « Reprise possible ? » (nom, zone, date de la réponse, date de retour modifiable, boutons « Clôturer la blessure » via `cloturer_blessure` et « Pas encore » via `reprise_vue_le`). `DashboardEducateur.jsx` : pastille sur « Mon équipe » et sur l'onglet Santé, mise à jour après chaque action. Règle testée en local sur données simulées (3 cas : réponse avant blessure, réponse avant « Pas encore », doublon entre copies, ordre) ; `npm run build` sans erreur. Aucun SQL nécessaire (colonne et fonction du bloc 1). Non testé en conditions réelles. Pas de commit.

### Bloc 7 : vérification finale et mise en production
- Statut : fait, poussé en production le 2026-12-26 (852617d + a78b189) sur « ok » de Kevin ; reste le parcours en ligne
- Objectif : parcours complet vérifié, nettoyage, commit et push après ton « ok ».
- Résultat testable : parcours de bout en bout sur téléphone, `npm run build` sans erreur, commit poussé.
- Modèle : sonnet · Effort : medium · Coût estimé : faible
- Pourquoi ce modèle : contrôle et rangement.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 7 PLAN-blessure-sondage.md`
- Dépend de : blocs 0 à 6
- Prérequis : comptes de test prêts
- Étapes :
  - Parcours : Blessé (sondage semaine) puis Blessé (catégorie, même zone, aucun doublon) puis correction par le joueur puis type complété par l'éducateur puis Présent puis alerte puis clôture.
  - Vérifier qu'un autre joueur, le club et un sponsor ne voient aucune blessure (requête SELECT de contrôle).
  - Retirer le code mort, vérifier l'absence d'emoji et de texte « à compléter ».
  - Me prévenir avant le push (push sur main = production), commit en français.
- Ce que je teste pour valider : le parcours sur téléphone, puis la même chose en production après le push.
- Reste à finir :
  - Parcours complet sur téléphone par Kevin (Blessé semaine, Blessé catégorie même zone = « déjà signalée », correction joueur, type complété par testfinal, Présent, alerte, clôture), puis « ok » pour le push.
  - Après le push : refaire le même parcours en production.
  - Lint : 3 erreurs « setState dans un effet » (SanteEquipe x2, SondageSemaine x1), même motif que le reste de l'appli, non traitées.
  - Pas de pastille d'alerte pour un dirigeant délégué ; zone du sondage affichée seulement dans la modale « Sondage dispo » d'un match.
  - Hors périmètre, à décider un jour : `bilan_medical_resume` est lisible par tout éducateur ou club dont le joueur a activé « partage du bilan médical » (choix du joueur, antérieur à ce chantier, ne montre que des totaux).
- Journal :
  - 2026-12-26 · Sonnet 5.5 · effort high (lancé en medium prévu). Bloc 5 trouvé « à faire » dans le plan alors que le code était fait : statut corrigé. Vérifications : build sans erreur ; 13/13 contrôles SQL du bloc 1 toujours au vert en production ; règles de lecture de `blessures` = 4 seulement (éducateur propriétaire, joueur lui-même, parent), aucune pour un autre joueur, le club ou un sponsor ; aucune vue ne lit `blessures` ; les 9 fonctions qui y touchent contrôlées (celles d'écriture fermées aux visiteurs anonymes) ; aucun emoji, tiret long, « à compléter » ni console.log dans les fichiers du chantier ; liste de zones unique (`zonesCorps.js`). Commit local des seuls fichiers du chantier (les fichiers scan-*, PLAN-dashboards-avantages.md, PLAN-page-stages.md, backups/, deno.lock, modele-affiche.jpg, supabase_avantages_allumage.sql ne sont pas inclus). Poussé sur main après le « ok » de Kevin (déploiement Vercel).

### Bloc optionnel A : corps vu de dos
- Statut : fait (code, 2026-12-26) ; test visuel et téléphone à faire par Kevin, pas encore commité ni poussé
- Objectif : [IDÉE] bouton « Face / Dos » sur le dessin pour toucher ischio-jambiers, fessier, dos, mollets arrière. Les blessures musculaires les plus fréquentes au football sont à l'arrière de la cuisse : les rendre cliquables évite les zones « Autre ».
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc A PLAN-blessure-sondage.md`
- Dépend de : bloc 2
- Reste à finir :
  - Test par Kevin : Santé joueur et fenêtre « Où as-tu mal ? », bouton Dos, toucher ischio-jambiers, fessier, dos, mollets ; la zone choisie reste sélectionnée en changeant de vue ; une blessure existante s'affiche en orange sur la bonne vue.
  - Les zones d'une même valeur (Coude, Poignet et main) sont dessinées des deux côtés, comme de face. Côté gauche = gauche du dessin, dans les deux vues (cohérent avec la vue de face existante).
  - Une zone sélectionnée sur l'autre vue n'est pas visible tant qu'on n'y revient pas (la liste déroulante la montre).
  - Push = production : à ne faire qu'après ton « ok ».
- Journal :
  - 2026-12-26 · Sonnet 5.5 · effort medium. `zonesCorps.js` : ajout de `BODY_ZONES_DOS` (19 zones, mêmes valeurs que la liste, aucune nouvelle valeur). `CorpsHumain.jsx` : boutons Face / Dos au-dessus du dessin (état interne, aucun changement pour les 3 usages). `npm run build` et eslint sans erreur. Non testé à l'écran.
