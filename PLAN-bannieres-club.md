# PLAN : bannières personnalisées du dashboard club, service Digital Football
Date : 2026-12-29 · Statut : validé par Kevin (questions 1 à 4) ; bloc 0 en prod et vérifié 13/13 ; blocs 1 et 2 faits côté code (non commités) ; bloc 3 EN COURS (tests SQL 35/35 faits, guide prêt, reste les essais par Kevin avec de vraies photos)

## Décision de Kevin
- Ce n'est PAS une option que le club règle lui-même. C'est un **service de Digital Football** : Kevin met en place les photos aux couleurs et à l'image de chaque club (premier cas : AS Cannes). Le club n'a donc aucun bouton, aucun écran de personnalisation.
- Tous les clubs payants y ont droit (le dashboard club exige déjà un abonnement actif).
- Les photos personnalisées s'affichent seulement dans le dashboard club (pas sur les pages de l'éducateur).
- Les rubriques personnalisables : toutes celles qui ont une photo aujourd'hui (liste dans `BANNIERE_PAR_ONGLET`, `src/pages/DashboardClub.jsx`). Kevin choisit, club par club, lesquelles il remplace. Les autres gardent la photo Digital Football.

## Ce que j'ai lu
- Photos actuelles : `public/images/bannieres-club/<nom>.jpg` (1800 x 600), choisies par onglet dans `BANNIERE_PAR_ONGLET`, affichées par `BanniereEcran` (titre et écusson du club superposés, voile teinté de la couleur du club). Profil, Configuration et Mon club portent un grand titre au centre de l'image (cf. « À faire à part »).
- Espace admin : `/coach` (`src/pages/DashboardCoach.jsx`), onglets réservés aux 2 comptes admin (`isAdminClubs`, règles SQL par `est_admin_coach()`). L'onglet « Bibliothèque » (contenu Digital Football déposé par Kevin) est le modèle à suivre.
- Outil déjà fait pour « Mon équipe » : `src/lib/banniereEquipe.js` (URL signée 1 h en cache, envoi, retrait) et `BanniereEquipeEditeur.jsx` (import, recadrage 3:1, aperçu ordinateur et téléphone, JPEG si le navigateur ne sait pas faire du WebP, ex. Safari). Je les réutilise, sans toucher au stockage `bannieres-equipes` ni à ses règles.
- Droits existants réutilisables : `est_admin_coach()` (écriture), `secu_club_ou_staff(club)` (compte club, président, staff : lecture).

## Architecture proposée
- **Nouveau stockage privé `bannieres-clubs`** (2 Mo, jpeg/png/webp), séparé de `bannieres-equipes` : rien d'existant n'est modifié.
- Chemin : `club/<id du club>/<rubrique>.webp` (la rubrique est l'un des noms de la liste fermée ; tout autre nom est refusé).
- Règles : écriture, remplacement, suppression = admin seulement (`est_admin_coach()`). Lecture = admin + compte club + président + staff du club (`secu_club_ou_staff`). Rien d'ouvert au public, pas de colonne ajoutée, aucune table touchée. Garde-fou « restrictif » comme pour les bannières d'équipe.
- Affichage club : à l'ouverture du dashboard, une seule liste du dossier `club/<id>` (quelles photos existent) puis URL signée pour chacune, en cache. Photo perso si elle existe, sinon photo Digital Football. Aucun bouton côté club.
- Outil admin : nouvel onglet « Bannières clubs » dans `/coach` : choisir un club payant, voir la grille des rubriques (photo actuelle ou par défaut), importer et recadrer 3:1 avec aperçu au vrai gabarit (titre, écusson, couleur du club), remplacer, revenir à la photo par défaut.

## Blocs
| Bloc | Contenu | Modèle |
|---|---|---|
| 0 | SQL : stockage `bannieres-clubs`, fonction de droits `secu_banniere_club(chemin, écriture)`, règles et garde-fou, fichiers `supabase_bannieres_clubs.sql`, `..._verification.sql`, `..._ANNULATION_NE_PAS_EXECUTER.sql`. Test sur base jetable. Sauvegarde Supabase puis exécution par Kevin, vérification en lecture par Claude. | Opus |
| 1 | `src/lib/banniereClub.js` (liste du dossier, URL signées, envoi, retrait, cache) + affichage dans `DashboardClub.jsx` : photo perso sinon photo par défaut. Aucun bouton côté club. Commit fait depuis une copie propre (voir « Précautions »). | Sonnet |
| 2 | Onglet admin « Bannières clubs » dans `/coach` : choix du club, grille des rubriques, éditeur de recadrage réutilisé (rendre `BanniereEquipeEditeur` générique : chemin et stockage en paramètres, sans changer son comportement pour « Mon équipe »). | Sonnet |
| 3 | Tests réels : club A ne voit pas les photos du club B ; un club ne peut rien écrire ; visiteur refusé ; adresse publique devinée refusée ; premier cas AS Cannes avec 1 ou 2 photos ; Safari ; téléphone. Note d'usage : « comment livrer une bannière à un club ». | Sonnet |

## Cahier des charges des photos à fabriquer pour un club
- Format 3:1 (par exemple 2172 x 724), à la couleur du club (maillots, plots, tableau).
- Zone de gauche (environ 40 %) calme et sombre : le titre et l'écusson du club sont écrits dessus par le site.
- Aucun texte écrit dans l'image (le titre est ajouté par le site).
- Poids sous 2 Mo avant recadrage (l'outil réduit en 1800 x 600).

## À faire à part (hors de ce plan)
- **Profil, Configuration, Mon club** : leurs photos portent un grand titre au centre. Pour Profil et Configuration le filtre doit être très foncé pour que le titre superposé se lise, ce qui cache la moitié de la photo (constaté par Kevin sur AS Cannes). Solution recommandée : refaire ces 3 photos sans texte central, puis remettre le filtre léger standard. En attendant, option : les remettre en photo seule.

## Précautions (leçon du 2026-12-29)
- Deux sessions modifient parfois `DashboardClub.jsx`. Avant de commiter ce fichier : `git status` + `git diff` pour voir ce qu'il contient, ou faire le commit depuis une copie propre (`git worktree` sur `origin/main`), puis réaligner le dossier avec `git reset --mixed origin/main`. Vérifier le build avant de pousser. Ne jamais pousser sans le « push » de Kevin.

## Avancement
- 2026-12-29 : plan écrit, rien de commencé.
- 2026-12-29 : **bloc 0 SQL PRÊT (Opus 5.5, effort bas)**. Fichiers : `supabase_bannieres_clubs.sql`, `supabase_bannieres_clubs_verification.sql` (13 contrôles + 1 info), `supabase_bannieres_clubs_ANNULATION_NE_PAS_EXECUTER.sql`. Testé sur une base Postgres 17 jetable (copies exactes de `est_admin_coach`, `secu_club_ou_staff`, `foldername`, `filename` lues en prod, bannières d'équipe appliquées, plus une règle volontairement ouverte à tous pour prouver le garde-fou) : 42 scénarios conformes, vérification 13/13, fichier rejouable, annulation puis réapplication OK, arrêt propre si une fonction manque.
  - Décisions : fonction `secu_banniere_club(chemin, écriture)`, nom de fichier = nom de la photo actuelle + `.webp` (15 noms : bibliotheque, categories, configuration, deplacements, discipline, educateurs, evenements, finance, mon-club, newsletter, planning, profil, projet-sportif, stats-equipe, taches ; `finance` sert à Budget ET Sponsors). Fichier toujours nommé `.webp` même si le contenu est JPEG (même règle que les bannières d'équipe). Écriture admin seulement ET seulement dans le dossier d'un compte `plan = 'club'`. Lecture : admin, ou compte club / staff avec rôle (président compris) de CE club.
  - Lu en prod avant : 29 règles de stockage, 7 clubs, 2 admins, stockage et fonction absents.
  - Exécuté par Kevin, vérifié par Claude en lecture le 2026-12-29 : **13/13 au vert** (stockage privé 2 Mo, fonction protégée, 4 règles + 4 garde-fous, 29 autres règles et bannières d'équipe intactes, 0 photo déposée).
- 2026-12-29 : **bloc 1 FAIT (Sonnet 5.5)**. Nouveau `src/lib/banniereClub.js` : liste du dossier `club/<id>` (un seul appel), URL signées en un seul appel, cache 1 h (30 s si vide ou en erreur, une seule liste à la fois), envoi et retrait réservés à l'outil admin du bloc 2, liste des 15 rubriques exportée. `DashboardClub.jsx` : 1 import, 1 état, 1 effet, 1 petite fonction `photoEnTete(onglet)` qui sert la photo perso sinon la photo Digital Football (utilisée pour les 2 affichages : photo seule de Mon club et bannière avec titre). Aucun bouton côté club. En cas d'erreur ou de liste vide : photos Digital Football, rien ne casse.
  - Vérifié : build du site OK ; logique de la bibliothèque testée avec un faux stockage (liste filtrée sur les 15 noms, nom inconnu ignoré, 1 seule liste pour 2 appels, erreur et dossier vide donnent un objet vide, chemin refusé si rubrique inconnue) ; en prod, visiteur non connecté : liste vide, URL signée refusée, envoi refusé par la sécurité, adresse publique devinée refusée (400).
  - Pas testé (aucune photo déposée, outil admin = bloc 2) : affichage d'une vraie photo perso dans un dashboard club, et liste du dossier par un compte club (voir « Reste à finir »).
- 2026-12-29 : **bloc 2 FAIT (Sonnet 5.5)**. Nouvel onglet admin « Bannières clubs » dans `/coach` (groupe Outils, réservé aux 2 comptes admin) : `src/pages/coach/BannieresClubs.jsx`. Choix d'un club payant (`plan = 'club'`, 7 en prod), grille des 15 rubriques (miniature perso ou par défaut, pastille « Personnalisée » / « Par défaut »), bouton Personnaliser ou Remplacer/retirer. L'éditeur de recadrage existant devient réutilisable : `BanniereEquipeEditeur.jsx` reçoit 5 propriétés facultatives (`envoyer`, `retirer`, `consigne`, `messageEchec`, `mentionRetrait`) ; sans elles, « Mon équipe » se comporte exactement comme avant. Aperçu au vrai gabarit (titre, écusson, couleur du club, voile fort pour Profil et Configuration) ; Mon club s'affiche en photo seule, comme chez le club. Stockage et règles inchangés.
  - Vérifié : build OK ; rendu de l'éditeur testé côté serveur dans 3 cas (usage Mon équipe inchangé avec ses textes d'origine, usage club avec textes personnalisés, mode photo seule sans titre) ; liste des clubs lue en prod (7 clubs, colonnes club, logo, couleur présentes).
  - Pas testé (compte admin requis, mon accès ne se connecte pas à `/coach`) : clic réel dans l'onglet, envoi d'une photo, remplacement, retrait. À faire par Kevin puis bloc 3.
- 2026-12-29 : **bloc 3 EN COURS (Sonnet 5.5)**. Fait côté Claude : `supabase_bannieres_clubs_tests.sql` (35 tests, s'annule tout seul, aucun fichier réel) et `GUIDE-BANNIERES-CLUB.md` (note « comment livrer une bannière à un club »).
  - Tests couverts : visiteur (rien vu, envoi refusé) ; compte club A et staff A voient A pas B ; compte club B et staff B voient B pas A ; éducateur et joueur ne voient rien ; club, staff, éducateur, joueur ne peuvent ni envoyer, ni remplacer, ni retirer ; club A ne peut pas écrire chez B ; admin voit tout, envoie, remplace, retire ; admin refusé sur nom de rubrique inconnu, mauvaise extension, sous-dossier, mauvais dossier racine, identifiant mal formé, compte non club, compte inexistant, racine ; rien ne reste en base.
  - Validé sur base Postgres 17 jetable (copie des fonctions et règles) : 35/35 ; avec une règle trop large volontairement ajoutée, les tests échouent bien (ils détectent une fuite). Pas lancé sur la vraie base (fichier qui écrit, même annulé : à lancer par Kevin).
  - Comptes de test lus en prod (SELECT) : admin dcbdeaef…, club A = club test 0e341547…, staff A = a011f381…, club B = af8db5d3…, staff B = 9f30757b…, éducateur 75df7fba…, joueur 7caeb888…. Le fichier s'arrête avec un message clair si l'un a changé.
  - **Tests SQL lancés par Kevin sur la vraie base : 35/35 au vert, R00 « rien ne reste » OK** (2026-12-29). Au 1er essai, le retrait a planté (Supabase interdit tout DELETE direct dans le stockage, avant les règles d'accès) : le fichier lève ce garde-fou pour sa seule transaction de test (`storage.allow_delete_query`), les règles d'accès restent actives. Écart de ma base jetable, qui n'a pas ce garde-fou.
  - Reste à faire par Kevin : voir « Reste à finir ».

## Reste à finir
- **Bloc 3, à faire par Kevin** : (1) FAIT : tests SQL 35/35 ; (2) se connecter à `/coach`, onglet Bannières clubs, déposer 1 ou 2 photos pour AS Cannes (cahier des charges plus haut) ; (3) ouvrir le dashboard du club AS Cannes (ordinateur, puis téléphone, puis Safari) et vérifier la photo ; (4) retirer une photo et vérifier le retour à la photo Digital Football ; (5) le test « un compte club lit bien la liste de SON dossier » (voir ligne plus bas) se fait là, avec le vrai compte AS Cannes.
- Bloc 2 : l'outil admin ne distingue pas « liste illisible » de « aucune photo » (la bibliothèque renvoie un objet vide dans les deux cas) : en cas de panne réseau, toutes les rubriques s'affichent « Par défaut ». Sans danger (un envoi réussit ou échoue avec un message), à corriger seulement si gênant.
- Bloc 1 : pas encore commité (DashboardClub.jsx sans autre modification en cours au démarrage ; `git status` avant commit). Push = production, seulement sur le « push » de Kevin.
- Bloc 3 : vérifier en vrai, avec un compte club, que la liste du dossier `club/<id>` renvoie bien les photos (impossible sans photo déposée, ni sur la base jetable).
- Un club qui n'est plus `plan = 'club'` : l'admin ne peut plus déposer ni retirer ses photos par l'outil (retrait possible depuis le tableau de bord Supabase). Sans gêne : l'outil ne liste que les clubs payants.
