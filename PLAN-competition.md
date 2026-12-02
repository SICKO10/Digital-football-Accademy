# PLAN : Module Compétition (classement, calendrier, résultats)
Date : 2026-11-30 · Brief : BRIEF-competition.md
Objectif : un onglet « Compétition » dans le dashboard éducateur et le dashboard club (classement, calendrier, fiche match, fiche adversaire, statistiques, week-end du club), visible seulement en local et nourri par des données d'exemple.
La source de données est isolée dans `src/lib/competition/` pour être remplacée le jour d'un accès officiel FFF, Ligue ou District, sans toucher aux écrans.

## Ce que je dois fournir
| Élément | Pourquoi | Où le trouver | Nécessaire avant |
|---|---|---|---|
| Rien pour la maquette | Données d'exemple générées, adversaires et écussons fictifs | | |
| Plus tard : réponse FFF / Ligue et conditions d'accès | Brancher une vraie source à la place de la source exemple | Courrier ou email de la FFF / Ligue | Hors de ce plan |

## Manipulations à faire moi-même
1. Avant chaque bloc d'écran (3 à 11) : lancer le site en local (`npm run dev`) et se connecter avec l'éducateur test (testfinal@gmail.com, U13 C) ou le club test.
2. En fin de bloc : tester le parcours indiqué, puis donner ton « ok » pour le commit. Le push sur main reste sans risque (module invisible en production) mais Claude te prévient avant.
3. Au bloc 12 : regarder une dernière fois les deux dashboards en local, et confirmer que le site en ligne n'affiche aucun onglet « Compétition ».

Aucune manipulation Supabase, Stripe ou email dans ce plan.

## Décisions de conception (prises par Claude, pour éviter un aller-retour)
- Source « exemple » : un fichier JSON local d'adversaires fictifs (noms, villes, deux couleurs) et une génération déterministe des matchs à partir d'une graine (l'identifiant de l'équipe). Résultat : chaque équipe réelle du club connecté obtient sa propre poule, stable d'un rechargement à l'autre, sans écrire un JSON géant à la main.
- Le classement, la forme, les séries et les statistiques sont calculés à partir des résultats (fonctions pures testées), jamais saisis en dur. Une vraie source n'aura qu'à fournir les matchs.
- Saison d'exemple : 12 équipes par poule, 22 journées, 10 jouées. U7 à U11 (plateaux) : calendrier et résultats seulement, pas de classement.
- Branchement : `import.meta.env.DEV ? lazy(() => import(...)) : null`, comme `DevIdentite` dans `src/App.jsx`. En production, le code du module n'est même pas inclus dans le site.
- Réutilisation : `EcussonClub` (club connecté), `CarteMatchAVenir`, `CauserieAvantMatch`, `capturer()` de `src/lib/exportCarte.js` pour l'image PNG, `src/lib/categories.js` pour les catégories.

## Répartition suggérée
Je ne vois pas ta barre de statut depuis ici : à ajuster selon ton compteur. Sur une base de 2 à 3 blocs par fenêtre de 5 h :
- Jour 1 : blocs 0, 1, 2 (la couche données, testée par des tests automatiques).
- Jour 2 : blocs 3, 4, 5 (éducateur : classement, calendrier, fiche match, fiche adversaire).
- Jour 3 : blocs 6, 7, 8 (statistiques et courbe, encart accueil, « Préparer ce match »).
- Jour 4 : blocs 9, 10, 11 (dashboard club, statistiques club, week-end du club).
- Jour 5 : bloc 12 (vérification finale).
Rappel : `/clear` et une session neuve par bloc.

## Blocs

### Bloc 0 : mise en place et interface de la source
- Statut : fait (en attente de ta validation pour le commit)
- Objectif : sauvegarde, dossier `src/lib/competition/`, interface unique et source exemple vide mais branchée.
- Résultat testable : `npm test` passe avec un premier test qui appelle chaque fonction de l'interface.
- Modèle : sonnet · Effort : medium · Coût estimé : faible
- Pourquoi ce modèle : le découpage de l'interface conditionne tout le reste, mais reste simple.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 0 PLAN-competition.md`
- Dépend de : rien
- Prérequis : aucun
- Étapes :
  - Commit propre de l'état actuel (BRIEF-competition.md, PLAN-competition.md).
  - Créer `src/lib/competition/index.js` : getCompetitionsEquipe, getClassement, getCalendrier, getMatch, getClub, getStatsPoule, toutes asynchrones (une vraie source passera par le réseau).
  - Créer `src/lib/competition/sourceExemple.js` et le principe « une source active » choisie dans `index.js`.
  - Documenter en tête de fichier la forme des objets (compétition > phase > poule > journée > match, club, équipe).
  - Ajouter `tests/competition.test.js`.
- Ce que je teste pour valider : rien à l'écran ; Claude montre la sortie de `npm test`.
- Reste à finir : 6 tests anciens échouent déjà avant ce chantier (catalogue des outils : `evaluations_video` présent dans le code mais pas attendu par les tests paliers / outils offerts). Hors périmètre, à traiter à part.
- Journal : 2026-11-30, Sonnet 5.5. Commit 7c404d4 (brief + plan). Créé `src/lib/competition/index.js` (6 fonctions asynchrones, `definirSource`, `sourceCourante`, formes d'objets en en-tête), `sourceExemple.js` (vide, branchée), `tests/competition.test.js` (4 tests, tous verts). Suite complète : 581 réussis, 6 échecs préexistants (identiques avant mon travail).

### Bloc 1 : données d'exemple
- Statut : fait (en attente de ta validation pour le commit)
- Objectif : générer, pour chaque équipe réelle du club connecté, une poule réaliste et stable.
- Résultat testable : un test affiche le calendrier complet d'une poule U13 (22 journées, 10 jouées, chaque équipe joue une fois par journée, aller et retour).
- Modèle : sonnet · Effort : high · Coût estimé : moyen
- Pourquoi ce modèle : algorithme de calendrier (rotation) et graine déterministe, à faire juste du premier coup.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort high`, puis `/bloc 1 PLAN-competition.md`
- Dépend de : bloc 0
- Prérequis : aucun
- Étapes :
  - `src/lib/competition/adversairesExemple.json` : une soixantaine de clubs fictifs (nom plausible, ville, deux couleurs). Aucun nom de vrai club.
  - Générateur aléatoire à graine (même équipe = même saison à chaque chargement).
  - Calendrier aller-retour à 12 équipes, dates le week-end, lieux (domicile / extérieur, nom de stade fictif).
  - Scores crédibles selon un niveau caché par équipe ; plateaux U7 à U11 sans classement.
  - Le club connecté garde son vrai nom et son logo ; libellé de compétition du type « District, Départemental 2, Poule B ».
- Ce que je teste pour valider : Claude montre un extrait du calendrier généré ; vérifier que les noms d'adversaires ne correspondent à aucun club que tu connais.
- Reste à finir : les noms de clubs et de villes sont inventés mais je ne peux pas garantir qu'aucun ne ressemble à un vrai petit club : à parcourir toi-même (`src/lib/competition/adversairesExemple.json`). Les dates suivent le jour (le dernier week-end joué est toujours celui qui vient de passer), les scores restent identiques. Le classement et les statistiques restent vides jusqu'au bloc 2.
- Journal : 2026-11-30, Sonnet 5.5. Créé `adversairesExemple.json` (60 clubs fictifs), `generateur.js` (hasard à graine, calendrier aller-retour en méthode du cercle, scores selon un niveau caché, libellés, stades fictifs), `sourceExemple.js` branchée (getCompetitionsEquipe, getCalendrier, getMatch, getClub réels ; getClassement et getStatsPoule renvoient la poule sans calcul). Écart : la forme d'entrée `equipe` reçoit un champ optionnel `club` (nom, ville, couleurs, logo) et la poule un `clubConnecteId`, documentés dans `index.js`. Anomalie trouvée par les tests puis corrigée : la première version de la rotation donnait 11 matchs d'affilée à domicile à certaines équipes (maintenant 2 maximum). Plateaux U7 à U11 : 6 équipes, 10 journées dont 5 jouées. Tests : 16 nouveaux (`tests/competitionExemple.test.js`) ; suite complète 597 réussis, 6 échecs anciens identiques. Vérifié aussi que Vite empaquette bien le module et son JSON.

### Bloc 2 : calculs (classement, forme, statistiques, objectifs)
- Statut : fait (en attente de ta validation pour le commit)
- Objectif : toutes les fonctions de calcul, pures et testées.
- Résultat testable : `npm test` vérifie un classement calculé à la main sur une mini poule de 4 équipes.
- Modèle : sonnet · Effort : high · Coût estimé : moyen
- Pourquoi ce modèle : règles de départage et calculs de séries où une erreur se verrait tout de suite à l'écran.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort high`, puis `/bloc 2 PLAN-competition.md`
- Dépend de : bloc 1
- Prérequis : aucun
- Étapes :
  - Classement : points (victoire 3, nul 1, défaite 0), J, G, N, P, BP, BC, différence, forme sur 5 matchs ; départage points puis différence puis buts marqués.
  - Rang journée par journée (courbe de saison), séries en cours (victoires, invincibilité, défaites).
  - Bilan domicile / extérieur, moyennes de buts, historique des confrontations entre deux équipes.
  - Objectifs : points restants possibles, écart avec la place de montée et la place de relégation, phrase « il faut X points sur les Y derniers matchs » (nombre de places montantes et descendantes réglé dans les données de la poule).
  - Brancher ces calculs dans getClassement et getStatsPoule.
- Ce que je teste pour valider : Claude montre la sortie des tests et un classement complet d'exemple.
- Reste à finir : dans l'exemple U13 généré, le club connecté tombe dernier (niveau caché tiré au sort) : peu flatteur pour les captures d'écran. À décider au bloc 3 en regardant l'écran : on peut tirer son niveau plus au milieu. Les phrases d'objectifs comparent aux points d'aujourd'hui des autres équipes (elles joueront aussi) : le texte l'indique. Les 6 échecs anciens (catalogue des outils) restent hors périmètre.
- Journal : 2026-11-30, Sonnet 5.5. Créé `src/lib/competition/calculs.js` (fonctions pures : classement avec départage points, différence, buts marqués puis ordre alphabétique ; forme sur 5 ; rang journée par journée ; séries ; bilan domicile/extérieur et moyennes ; confrontations ; objectifs montée et maintien avec états assuré / impossible / certain par calcul mathématique ; statistiques complètes). Branché dans `getClassement` et `getStatsPoule` de `sourceExemple.js` (plateaux : vide, pas de classement). Fonctions pures réexportées par `index.js` pour les écrans qui ont déjà une poule. Écart : le classement ajoute `nom` et `estClubConnecte` à chaque ligne, pour éviter une recherche côté écran. Tests : 16 nouveaux (`tests/competitionCalculs.test.js`), dont un classement de 4 équipes calculé à la main ; un ancien test du bloc 1 (classement « vide jusqu'au bloc 2 ») mis à jour. Suite complète : 613 réussis, 6 échecs anciens identiques ; build Vite OK. Deux attendus de mes tests étaient faux au départ (erreur de calcul à la main, pas de code) et ont été corrigés après revérification.

### Bloc 3 : onglet Compétition éducateur et classement
- Statut : fait (en attente de ta validation pour le commit)
- Objectif : premier écran visible : l'onglet « Compétition » du dashboard éducateur avec le classement.
- Résultat testable : en local, onglet visible, classement de la poule, ton équipe mise en avant, mention « Données d'exemple ».
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : écran et branchement dans un très gros fichier, travail de production classique.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 3 PLAN-competition.md`
- Dépend de : blocs 0 à 2
- Prérequis : site lancé en local, compte éducateur test
- Étapes :
  - `src/components/competition/EspaceCompetition.jsx` (composant séparé), chargé en lazy et seulement si `import.meta.env.DEV`.
  - Ajout de l'onglet dans DashboardEducateur.jsx (quelques lignes seulement, pas de refonte du fichier).
  - Sélecteur d'équipe s'il en a deux ; sous-onglets prévus : Classement, Calendrier, Statistiques.
  - `EcussonGenere.jsx` : écusson fictif (initiales + deux couleurs) pour les adversaires.
  - Tableau de classement lisible sur téléphone (colonnes secondaires repliées), couleurs du club, pas d'emojis, bandeau « Données d'exemple ».
  - Plateaux U7 à U11 : message clair « pas de classement en plateaux », bascule sur le calendrier.
- Ce que je teste pour valider : éducateur test, onglet Compétition, classement U13 C, sur ordinateur et en vue téléphone.
- Reste à finir : l'appui sur une ligne du classement en vue téléphone (dépliage G, N, P, buts, forme) est écrit mais je ne l'ai pas cliqué en vrai (captures sans clic) : à essayer toi-même. Les sous-onglets Calendrier et Statistiques n'existent pas encore (blocs 4 et 6) : seul « Classement » est affiché, pas de bouton mort. Pour les plateaux U7 à U11, la « bascule sur le calendrier » est remplacée par la liste des rencontres jouées de l'équipe ; le vrai calendrier arrive au bloc 4. Capture faite sur une page de test temporaire (supprimée) : la vérification dans le vrai dashboard avec le compte éducateur reste à ton essai.
- Journal : 2026-11-30, Sonnet 5.5. Créé `src/components/competition/` (EspaceCompetition, ClassementPoule, EcussonGenere), `src/lib/competition/categorie.js` (nom d'équipe « U13 C » vers catégorie), `src/lib/initialesClub.js` (extrait de EcussonClub, qui l'importe maintenant). Écart de décision : le dashboard avait déjà un menu « Compétition » (Causerie, Résultats, Classement manuel, Calendrier), donc au lieu d'un nouvel onglet j'ai ajouté un sous-onglet « Ma poule » à la fin de ce menu, visible seulement en local (`import.meta.env.DEV`, vérifié : le build de production ne contient pas le module). Trois lignes de branchement dans DashboardEducateur.jsx, rien d'autre touché. Décision du bloc 2 : le niveau caché du club connecté est maintenant tiré dans la partie médiane (0,35 à 0,65) pour qu'il ne finisse plus dernier (U13 d'exemple : 6e sur 12). Ton équipe en bleu, zones de montée en vert et de relégation en rouge, bandeau « Données d'exemple ». Un éducateur sans équipe de club utilise la catégorie de son profil. Tests : 2 nouveaux (`tests/competitionCategorie.test.js`), suite 615 réussis, 6 échecs anciens identiques ; lint du dashboard : 27 problèmes avant et après, aucun ajouté ; build OK.


### Bloc 4 : calendrier, résultats et fiche match
- Statut : fait (en attente de ta validation pour le commit)
- Objectif : calendrier par journée, prochain match en tête, fiche match détaillée.
- Résultat testable : clic sur un match ouvre sa fiche (score, date, lieu, journée, confrontations précédentes).
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : écrans de production.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 4 PLAN-competition.md`
- Dépend de : bloc 3
- Prérequis : site lancé en local
- Étapes :
  - Sous-onglet Calendrier : liste par journée, navigation journée précédente / suivante, résultats colorés (victoire, nul, défaite).
  - Prochain match en tête, en réutilisant CarteMatchAVenir si ses props s'y prêtent, sinon un composant voisin au même style.
  - `FicheMatch.jsx` : score, date, lieu, journée, historique des confrontations.
  - Retour arrière clair (fermer la fiche sans perdre la journée affichée).
- Ce que je teste pour valider : parcourir 3 journées, ouvrir un match joué et un match à venir.
- Reste à finir : les boutons des sous-onglets (Classement, Calendrier) apparaissaient sans style sur ma page de test temporaire (le style des onglets est injecté par le dashboard) : à confirmer dans le vrai dashboard avec l'éducateur test. Je n'ai pas cliqué en vrai dans le dashboard connecté, seulement sur une page de test (supprimée) en vue ordinateur et téléphone. Les fiches match ne proposent pas encore d'ouvrir la fiche de l'adversaire (bloc 5). Sur plateaux (U7 à U11), le calendrier s'ouvre par défaut et l'onglet Classement garde son message « pas de classement ».
- Journal : 2026-11-30, Sonnet 5.5. Créé `CalendrierPoule.jsx` (navigation Précédente / Suivante, journée à venir ouverte par défaut, ton équipe en surbrillance, pastille V/N/D sur tes matchs), `ProchainMatch.jsx`, `FicheMatch.jsx` (score ou horaire, lieu, date, journée, poule, confrontations de la saison via historiqueConfrontations), `formatMatch.js` (aides d'affichage). Branché dans EspaceCompetition : la journée affichée et le sous-onglet restent en mémoire quand on ferme une fiche (vérifié : journée 9 avant et après). Écart de décision : CarteMatchAVenir n'a pas été réutilisée, elle attend une adresse d'image pour l'écusson adverse que la source n'a pas ; j'ai fait un composant voisin au même style avec les écussons de la poule. Tests : 4 nouveaux (`tests/competitionFormatMatch.test.js`), suite 619 réussis, 6 échecs anciens identiques ; lint propre ; build de production : aucun fichier du module Compétition dedans.


### Bloc 5 : fiche club adverse
- Statut : fait (en attente de ta validation pour le commit)
- Objectif : depuis le classement ou un match, ouvrir la fiche de l'adversaire.
- Résultat testable : fiche avec position, forme, attaque, défense, bilan domicile / extérieur, derniers résultats.
- Modèle : sonnet · Effort : medium · Coût estimé : faible
- Pourquoi ce modèle : écran de production qui réutilise les calculs du bloc 2.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 5 PLAN-competition.md`
- Dépend de : blocs 3 et 4
- Prérequis : site lancé en local
- Étapes :
  - `FicheClubAdverse.jsx` alimentée par getClub et getStatsPoule.
  - Accès depuis une ligne du classement et depuis la fiche match.
  - Comparaison simple avec ton équipe (buts marqués et encaissés par match).
- Ce que je teste pour valider : ouvrir la fiche du premier, du dernier et du prochain adversaire.
- Reste à finir : je n'ai pas cliqué en vrai dans le dashboard connecté ni vu la fiche à l'écran : les calculs sont vérifiés par un test jetable (premier, dernier, ton équipe), l'affichage par lint et build seulement. À essayer toi-même. Sur téléphone, l'accès se fait en dépliant la ligne du classement puis « Voir la fiche du club ». Pas de fiche en plateaux (U7 à U11), faute de classement. La comparaison porte sur rang, points et buts par match.
- Journal : 2026-11-30, Sonnet 5.5. Créé `FicheClubAdverse.jsx` (position, forme, attaque, défense, domicile / extérieur, 5 derniers résultats, comparaison avec ton équipe) alimentée par getStatsPoule et les calculs purs. Accès : nom du club cliquable au classement (ordinateur), bouton dans la ligne dépliée (téléphone), bouton « Fiche du club » sous chaque adversaire dans la fiche match. Retour contextuel (au match ou au classement). Écart : getClub non utilisé, la poule contient déjà les infos du club. Lint propre, build de production sans le module.

### Bloc 6 : statistiques de l'équipe et courbe de saison [IDÉE 3]
- Statut : fait (en attente de ta validation pour le commit)
- Objectif : sous-onglet Statistiques avec l'évolution du rang, les moyennes, les séries et les objectifs montée / maintien.
- Résultat testable : courbe du rang journée après journée et phrase « il faut X points sur les Y derniers matchs ».
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : graphique et textes, calculs déjà prêts.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 6 PLAN-competition.md`
- Dépend de : bloc 3
- Prérequis : site lancé en local
- Étapes :
  - Regarder d'abord comment StatsEquipe et les graphiques existants sont faits, et réutiliser la même bibliothèque.
  - Courbe du rang (rang 1 en haut), lignes repères montée et relégation.
  - Cartes : moyenne de buts pour et contre, série en cours, bilan domicile / extérieur.
  - Bloc objectifs en phrases simples, compréhensibles par un joueur de U13.
- Ce que je teste pour valider : la courbe correspond au classement du bloc 3 ; la phrase d'objectif est juste pour ton équipe.
- Reste à finir : je n'ai pas vu la courbe à l'écran ni cliqué dans le dashboard connecté : calculs vérifiés par un test jetable (équipe d'exemple U13 C : 4e, 17 points, courbe 5-7-4-4-4-3-3-3-4-4 qui finit bien sur le 4e du classement ; phrases montée et maintien cohérentes), affichage vérifié par lint et build seulement. À essayer toi-même, en clair et en sombre, ordinateur et téléphone. En plateaux (U7 à U11), l'onglet Statistiques affiche un message sans chiffres.
- Journal : 2026-11-30, Sonnet 5.5. Créé `StatsEquipeCompetition.jsx` : courbe du rang en SVG écrit à la main (même méthode que StatsEquipe, pas de bibliothèque), rang 1 en haut, zones verte (montée) et rouge (relégation), tuiles buts pour et contre par match et série en cours, forme récente, bilan domicile / extérieur, objectifs en phrases (calculerObjectifs). Sous-onglet « Statistiques » ajouté dans EspaceCompetition. Aucun nouveau test automatique : les calculs étaient déjà testés au bloc 2.

### Bloc 7 : encart accueil éducateur
- Statut : fait (en attente de ta validation pour le commit)
- Objectif : sur l'accueil du dashboard éducateur, un encart « prochain match + rang » qui ouvre l'onglet Compétition.
- Résultat testable : l'encart s'affiche en local seulement et mène au bon sous-onglet.
- Modèle : sonnet · Effort : medium · Coût estimé : faible
- Pourquoi ce modèle : petit branchement d'écran.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 7 PLAN-competition.md`
- Dépend de : blocs 3 et 4
- Prérequis : site lancé en local
- Étapes :
  - `EncartCompetition.jsx` : rang, points, prochain adversaire (écusson, date, domicile / extérieur), mention « Données d'exemple ».
  - Placement sur l'accueil éducateur sans pousser les éléments existants importants.
  - Clic : ouvre l'onglet Compétition sur la bonne équipe.
- Ce que je teste pour valider : accueil éducateur test, clic sur l'encart.
- Reste à finir : je n'ai pas vu l'encart à l'écran ni cliqué : vérifié par lint (nouveau fichier) et build seulement ; le lint du gros fichier DashboardEducateur plante (problème de mémoire qui existait déjà). Build de production contrôlé : aucune trace du module dans `dist`. À essayer toi-même, en clair et en sombre, ordinateur et téléphone.
- Journal : 2026-11-30, Sonnet 5.5. Créé `EncartCompetition.jsx` (rang, points, matchs joués, prochain adversaire avec écusson, date, domicile ou extérieur, étiquette « Données d'exemple » ; en plateaux : « Plateaux, pas de classement »). Placé dans l'accueil éducateur sous les actions rapides, au-dessus des alertes, via la même condition `import.meta.env.DEV` que « Ma poule ». Nouvelle prop `competition` sur AccueilEducateur (équipes et club identiques à l'onglet, pour que les chiffres concordent). Clic : onglet Matchs, sous-onglet « Ma poule », sur l'équipe active. Rien ne s'affiche si pas de poule ou erreur.

### Bloc 8 : « Préparer ce match » [IDÉE 1]
- Statut : fait (en attente de ta validation pour le commit)
- Objectif : depuis le prochain match, ouvrir la causerie d'avant-match avec l'adversaire et sa forme déjà remplis.
- Résultat testable : un clic ouvre CauserieAvantMatch avec le nom, l'écusson, le rang et la forme de l'adversaire.
- Modèle : sonnet · Effort : high · Coût estimé : moyen
- Pourquoi ce modèle : on touche un composant existant utilisé en vrai : il ne doit rien casser pour les éducateurs actuels.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort high`, puis `/bloc 8 PLAN-competition.md`
- Dépend de : blocs 4 et 7
- Prérequis : site lancé en local
- Étapes :
  - Lire CauserieAvantMatch (props et façon dont l'adversaire est saisi aujourd'hui).
  - Ajouter des props optionnelles de pré-remplissage (adversaire, rang, forme, date, lieu) ; sans elles, comportement strictement inchangé.
  - Bouton « Préparer ce match » sur le prochain match (calendrier, fiche match, encart accueil).
  - Vérifier que la causerie classique, ouverte sans passer par la compétition, marche comme avant.
- Ce que je teste pour valider : ouvrir la causerie par le nouveau bouton, puis par le chemin habituel : les deux fonctionnent.
- Reste à finir : je n'ai pas cliqué dans l'écran : calculs vérifiés par 3 tests automatiques (adversaire, rang, points, buts, forme, aller, date, lieu ; match joué ou étranger = rien ; plateaux = sans classement), lint et build ; aucune trace du module dans `dist`. À essayer toi-même : bouton « Préparer ce match » sur l'accueil (sous l'encart), sur le calendrier (sous le prochain match) et sur la fiche d'un match à venir, puis la causerie par « Causerie » > « Nouvelle fiche » (doit rester vide comme avant). L'écusson de l'adversaire de la causerie reste aux initiales (le logo vient de la liste des vrais clubs). 6 tests de tarifs échouent déjà avant ce bloc (sans lien).
- Journal : 2026-12-01, Sonnet 5.5. Créé `src/lib/competition/preparation.js` (fonction pure) et `tests/competitionPreparation.test.js`. CauserieAvantMatch : deux props optionnelles `preparation` et `onPreparationLue` ; sans elles rien ne change. La forme de l'adversaire est écrite en première « clé du match » (pas de nouvelle colonne en base), le résultat de l'aller dans « Match aller ». Boutons ajoutés dans EncartCompetition, CalendrierPoule, FicheMatch ; branchement dans DashboardEducateur (état `preparationMatch`, ouvre Matchs > Causerie sur une nouvelle fiche).

### Bloc 9 : dashboard club, vue de toutes les équipes
- Statut : fait (en attente de ta validation pour le commit)
- Objectif : onglet « Compétition » du dashboard club : une carte par équipe, filtres par catégorie, entrée dans le détail.
- Résultat testable : club test, toutes les équipes en cartes (catégorie, rang, dernier résultat, prochain match), filtre U13 à Seniors et féminines, clic vers le même détail que l'éducateur.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : écrans de production, le détail est déjà fait.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 9 PLAN-competition.md`
- Dépend de : blocs 3 à 6
- Prérequis : site lancé en local, compte club test
- Étapes :
  - Récupérer la liste des équipes du club comme le fait déjà DashboardClub (pas de nouvelle requête inventée).
  - `VueClubCompetition.jsx` : grille de cartes, filtres par catégorie (libellés de `src/lib/categories.js`).
  - Ouverture du détail (EspaceCompetition) en lecture seule pour tout le staff club ; pas de bouton « Préparer ce match » côté club.
  - Onglet branché en lazy et seulement en local.
- Ce que je teste pour valider : club test, filtrer U13, ouvrir une équipe, revenir à la vue d'ensemble.
- Reste à finir : je n'ai pas vu l'écran ni cliqué dans le dashboard club connecté : vérifié par lint, build, et un test jetable (supprimé) des données des cartes (U13 C, U9 A, Seniors A, U15 Féminin : rang, dernier résultat et prochain match trouvés ; nom illisible : carte explicative). Build de production contrôlé : aucune trace du module dans `dist`. À essayer toi-même avec le club test, en clair et en sombre, ordinateur et téléphone. Le menu « Compétition » du club apparaît seulement en local, sous « Stat équipe », et suit le droit « sportif » (pas de réglage d'outil propre : maquette).
- Journal : 2026-12-01, Sonnet 5.5. Créé `VueClubCompetition.jsx` : grille de cartes (nom, catégorie, rang et points ou « Plateaux », dernier résultat avec pastille, prochain match avec écusson), filtres par catégorie présentes dans le club, clic = EspaceCompetition de cette équipe sans `onPreparer` (donc sans « Préparer ce match ») et bouton « Retour à toutes les équipes ». Équipes lues dans `categories` de DashboardClub (table club_categories, aucune nouvelle requête). Entrée de menu `competition_poule` et écran ajoutés dans DashboardClub, en lazy et sous `import.meta.env.DEV`.

### Bloc 10 : statistiques club et encart accueil club
- Statut : fait (en attente de ta validation pour le commit)
- Objectif : bilan global du club et équipes à surveiller, plus un encart sur l'accueil club.
- Résultat testable : victoires, nuls, défaites de toutes les équipes, meilleure attaque, meilleure défense, équipes en course pour la montée ou en danger.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : agrégation simple de calculs existants, plus de l'écran.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 10 PLAN-competition.md`
- Dépend de : bloc 9
- Prérequis : site lancé en local
- Étapes :
  - Fonction d'agrégation club dans `src/lib/competition/` avec son test.
  - Section « Statistiques du club » dans la vue club.
  - « En course pour la montée » et « En danger » d'après les places de la poule (pas d'opinion inventée).
  - Petit encart sur l'accueil du dashboard club (bilan du dernier week-end), local seulement.
- Ce que je teste pour valider : les chiffres du bilan correspondent à la somme des cartes équipes.
- Reste à finir : je n'ai pas vu l'écran ni cliqué dans le dashboard club connecté : vérifié par 4 tests automatiques (le bilan est la somme des équipes, meilleures attaque et défense, week-end, club vide), lint et build ; aucune trace du module dans `dist`. À essayer toi-même avec le club test : onglet Compétition (section « Statistiques du club » sous les cartes) et accueil club (encart sous les chiffres clés, un clic mène à l'onglet), en clair et en sombre, ordinateur et téléphone. « En course pour la montée » = montée assurée, dans les places ou encore atteignable ; « En danger » = zone de relégation ou relégation certaine (calcul, aucune opinion). Les 6 échecs anciens (tarifs) restent hors périmètre.
- Journal : 2026-12-01, Sonnet 5.5. Créé `src/lib/competition/bilanClub.js` (agregerClub, pure), `chargerClub.js` (charge poules et classements des équipes), `BilanClub.jsx` (tuiles matchs, V, N, D, buts ; meilleure attaque et défense ; montée ; danger), `EncartBilanClub.jsx` (bilan du dernier week-end), `tests/competitionBilanClub.test.js`. Décision : le « dernier week-end » = matchs joués dans les 3 jours avant le dernier match joué, toutes équipes. DashboardClub : constante `infosCompetition` partagée (équipes, club) entre l'accueil et l'onglet ; encart en lazy sous `import.meta.env.DEV`. Suite : 626 réussis, 6 échecs anciens identiques.

### Bloc 11 : « Le week-end du club » et export image [IDÉE 2]
- Statut : fait (en attente de ta validation pour le commit)
- Objectif : récapitulatif de tous les résultats du dernier week-end, téléchargeable en PNG pour les réseaux du club.
- Résultat testable : bouton « Télécharger l'image » qui enregistre un PNG propre (logo du club, couleurs du club, résultats par catégorie).
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : visuel et export, l'outil d'export existe déjà (`capturer()` dans exportCarte.js).
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 11 PLAN-competition.md`
- Dépend de : bloc 9
- Prérequis : site lancé en local
- Étapes :
  - Choix du week-end (dernier par défaut, précédents accessibles).
  - Visuel carré pensé pour Instagram et Facebook, lisible sur téléphone, sans emojis, sans tiret long.
  - Export PNG avec `capturer()`, tout sur l'appareil, aucune publication ni envoi.
  - Mention « Données d'exemple » visible tant que la source est l'exemple.
- Ce que je teste pour valider : télécharger l'image, l'ouvrir sur ton téléphone.
- Reste à finir : je n'ai pas vu l'écran ni téléchargé l'image (pas de navigateur piloté ici) : vérifié par 2 tests automatiques (regroupement par week-end, totaux, liste vide), lint et build ; aucune trace du module dans `dist`. À essayer toi-même avec le club test, onglet Compétition, section « Le week-end du club » sous les statistiques : changer de week-end, télécharger l'image, l'ouvrir sur ton téléphone (contrôler le logo, les couleurs du club, qu'aucune ligne n'est coupée avec beaucoup d'équipes, et la mention « Données d'exemple »). Si le logo du club n'apparaît pas dans l'image, c'est son hébergement (accès CORS) : l'écusson généré prend alors le relais.
- Journal : 2026-12-01, Sonnet 5.5. Créé `src/lib/competition/weekends.js` (listerWeekends, pure) et `tests/competitionWeekends.test.js`, `WeekendClub.jsx` (aperçu carré, choix du week-end, export PNG 1080 px par `capturer()`, bouton Partager si le téléphone le permet). `agregerClub` ajoute `adversaireNom` à chaque match (sans changer le reste). Branché dans `VueClubCompetition` sous le bilan. Décision : une ou deux colonnes selon le nombre de matchs (plus de 8), fond blanc fixe pour que l'image soit identique en clair et en sombre, résultat écrit en lettre (V, N, D) en plus de la couleur.

### Bloc 12 : vérification finale et nettoyage
- Statut : fait (en attente de ta validation pour le commit)
- Objectif : prouver que le module est complet en local et absent du site construit pour la production.
- Résultat testable : `npm run build` passe ; aucune trace du module (« Données d'exemple », noms d'adversaires fictifs) dans le dossier `dist`.
- Modèle : sonnet · Effort : medium · Coût estimé : faible
- Pourquoi ce modèle : vérification méthodique avec preuves, plus un nettoyage léger.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 12 PLAN-competition.md`
- Dépend de : blocs 0 à 11
- Prérequis : aucun
- Étapes :
  - `npm test` et `npm run build`, recherche dans `dist` des textes du module.
  - Parcours complet éducateur puis club en local, captures en vue ordinateur et téléphone.
  - Retirer le code mort et les journaux de console ajoutés pendant le chantier.
  - Écrire en tête de `src/lib/competition/index.js` la marche à suivre pour brancher une vraie source plus tard.
  - Mettre à jour la mémoire du projet, commit et push (avec ton ok).
- Ce que je teste pour valider : le site en ligne n'affiche aucun onglet Compétition ; en local, tout le parcours fonctionne.
- Reste à finir : parcours à l'écran et captures non faits par moi (pas de navigateur piloté ici) : à toi de regarder éducateur (testfinal) puis club test en local, ordinateur et téléphone. Contrôle du site en ligne : seulement possible après un déploiement, mais le build prouve que le module n'y est pas. Commit et push pas encore faits (attente de ton ok). Mémoire du projet à mettre à jour après le commit. Les 6 échecs anciens (tarifs, stripe-webhook-outils : outil evaluations_video) restent hors périmètre.
- Journal : 2026-12-01, Sonnet 5.5. Tests : 635, 628 réussis, 6 échecs anciens identiques. Lint du module propre. Build réussi ; dans `dist`, 0 occurrence de « Données d'exemple », des noms d'adversaires fictifs (Valmeraie, Rocheval, Trévenac), des fichiers sourceExemple, adversairesExemple, EspaceCompetition, WeekendClub. Aucun TODO ni code mort repéré ; les `console.error` du module sont de la gestion d'erreur, gardés. Ajouté en tête de `src/lib/competition/index.js` la marche à suivre pour brancher une vraie source.
