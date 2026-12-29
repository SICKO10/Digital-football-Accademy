# PLAN : bannières personnalisées du dashboard club, service Digital Football
Date : 2026-12-29 · Statut : validé par Kevin (questions 1 à 4) ; bloc 0 en prod et vérifié 13/13 ; blocs 1 et 2 en prod (8958bec, 30a4933) ; blocs 4 à 6 décidés (identité + filtre) ; bloc 4 EN PROD (13/13), tests 53/53 lancés par Kevin (OK) ; blocs 5 et 6 faits et COMMITÉS (ee1647d, 2026-12-29, pas encore poussés) ; reste le parcours écran de Kevin dans /coach et son « push » ; bloc 3 EN COURS (tests SQL 35/35 faits, guide prêt, reste les essais par Kevin avec de vraies photos)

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

## Suite décidée le 2026-12-29 (blocs 4 à 6) : identité du club et filtre réglables depuis /coach
Demande de Kevin : (1) poser les couleurs principale et secondaire d'un club depuis le dashboard coach ; (2) régler le filtre des bannières, y compris le supprimer.

### Décisions (à confirmer par Kevin au bloc 4 si besoin)
- **Identité** : écriture admin seulement par une fonction dédiée (`security definer`, `est_admin_coach()`, club `plan = 'club'`, format `#rrggbb` vérifié), qui ne touche QUE `couleur_principale` et `couleur_secondaire`. La table `profiles` n'est pas ouverte. Limite connue : le club garde son écran Mon club › Identité et peut remplacer ces couleurs.
- **Filtre** : nouvelle petite table `bannieres_clubs_reglages` (clé club + rubrique ; la rubrique `*` = réglage par défaut du club, une des 15 rubriques = réglage de cette rubrique, qui prime). Colonnes : mode (`standard`, `personnalise`, `aucun`), couleur (`#rrggbb`, vide = couleur principale du club), intensité 0 à 100 (100 = le voile actuel, 30 = « 30 % » demandé). Lecture : admin + compte club + staff du club (comme les photos). Écriture : admin seulement. Pas de réglage = comportement actuel inchangé pour tous les clubs.
- **Supprimer le filtre** (`aucun`) : le voile disparaît, le titre et l'écusson restent avec une ombre portée légère pour rester lisibles. Variante possible si Kevin préfère : photo seule, sans titre (comme Mon club). Rubrique Mon club : inchangée (photo seule).
- Le dégradé garde sa forme (opaque à gauche, transparent à droite) ; seules la couleur et l'intensité changent.

### Blocs
| Bloc | Contenu | Modèle |
|---|---|---|
| 4 | SQL : fonction d'identité + table des réglages du filtre + règles, fichiers `supabase_bannieres_reglages.sql`, `..._verification.sql`, `..._tests.sql`, `..._ANNULATION_NE_PAS_EXECUTER.sql`. Test sur base jetable, sauvegarde, exécution par Kevin, vérification en lecture par Claude. Voir si le journal de Mon club doit noter « modifié par Digital Football ». | Opus |
| 5 | **FAIT** Affichage côté club : lecture des réglages avec la liste des photos (un seul aller-retour supplémentaire, cache comme les photos), `BanniereEcran` accepte couleur, intensité et mode `aucun` ; tests de rendu. Pas de réglage = rendu identique à aujourd'hui. | Sonnet |
| 6 | **FAIT côté Claude, reste le test écran par Kevin** Outil admin « Bannières clubs » : section Identité (2 sélecteurs de couleur, aperçu), section Filtre (mode, couleur, curseur d'intensité, par défaut du club puis par rubrique, aperçu en direct au vrai gabarit), enregistrement, retour au réglage standard. Tests. | Sonnet |

Marche à suivre pour le bloc 6 : `/clear`, `/model sonnet`, `/effort medium`, `/bloc 6 PLAN-bannieres-club.md`.

### Bloc 6 : détail (écrit le 2026-12-29)
- Statut : fait côté Claude (Sonnet 5.5, 2026-12-29) ; reste le parcours écran par Kevin, puis ton « ok » pour commit et push (blocs 5 et 6 ensemble)
- Objectif : depuis l'onglet « Bannières clubs » de `/coach`, Kevin pose les couleurs d'un club et règle le filtre de ses bannières, avec un aperçu en direct, sans toucher à la base à la main.
- Résultat testable : sur AS Cannes, Kevin change la couleur principale, met le filtre de « Profil » à 30 %, supprime celui de « Catégories », enregistre ; le dashboard du club le montre (après rechargement). Un clic sur « Revenir au standard » rend le voile d'aujourd'hui.
- Modèle : Sonnet 5.5 · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : écran et branchement sur des fonctions SQL déjà testées (bloc 4) et sur un affichage déjà fait (bloc 5). Aucune logique de sécurité nouvelle.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 6 PLAN-bannieres-club.md`
- Dépend de : blocs 2, 4 (en prod, 13/13) et 5 (fait).
- Prérequis :
  - Idéal avant de commencer : Kevin a lancé `supabase_bannieres_reglages_tests.sql` (53/53). Sans ce résultat, le bloc peut démarrer, mais la sécurité des écritures n'est pas prouvée sur la vraie base.
  - Pour VOIR l'effet côté club en ligne, le bloc 5 doit être commité et poussé (le « push » de Kevin déploie en production). L'aperçu de l'outil admin ne dépend pas de ce push.
  - `git status` et `git diff` de `DashboardClub.jsx` avant tout commit (voir « Précautions »). Ce bloc ne devrait pas toucher ce fichier.
- Fichiers concernés : `src/pages/coach/BannieresClubs.jsx` (outil admin), `src/lib/banniereClub.js` (écriture des réglages, mêmes habitudes que l'envoi de photo), `src/lib/voileBanniere.js` (déjà fait, ne pas changer son rendu standard), `tests/voileBanniere.test.js` (compléter si besoin). Aucune nouvelle table, aucun SQL.
- Étapes :
  1. Lecture de la liste des clubs : ajouter `couleur_secondaire` au `select` actuel (le profil de l'admin lit déjà tous les profils). Charger les réglages du club choisi avec `banniereClubReglages(id, { forcer: true })`.
  2. **Section Identité** : 2 sélecteurs de couleur (principale, secondaire) avec champ texte `#rrggbb`, aperçu d'une bannière avec la couleur choisie, bouton Enregistrer qui appelle `supabase.rpc('admin_identite_club', { ... })`. Les 2 couleurs sont obligatoires. Message clair en cas de refus. Texte d'aide : le club garde son écran Mon club › Identité et peut remplacer ces couleurs (limite connue).
  3. **Section Filtre** : d'abord le réglage par défaut du club (`*`), puis une ligne par rubrique (les 14 avec voile ; Mon club n'apparaît pas). Pour chacune : mode (Standard, Personnalisé, Aucun), couleur (vide = couleur principale du club), curseur d'intensité 0 à 100 avec la valeur écrite (100 = voile actuel). Option « Standard » sur une rubrique = ligne `standard`, qui ignore le défaut du club ; bouton « Revenir au standard » = suppression de la ligne.
  4. Aperçu en direct au vrai gabarit : réutiliser `BanniereEcran` avec la propriété `filtre` (même code que chez le club), photo perso ou photo par défaut de la rubrique.
  5. Enregistrement : `upsert` / `delete` sur `bannieres_clubs_reglages` (écriture admin seulement, déjà protégée). Couleur toujours écrite en minuscules (`toLowerCase()`). Cohérence imposée par la base : Personnalisé = intensité obligatoire ; Standard et Aucun = ni couleur ni intensité. Après chaque enregistrement : `oublierBanniereClub(id)` pour que le dashboard du club relise tout.
  6. Tests : compléter `tests/voileBanniere.test.js` si une fonction pure est ajoutée (par exemple la fabrication de la ligne à enregistrer depuis le formulaire) ; build ; rendu serveur de la section ; en prod, lecture seule : un visiteur non connecté ne lit aucun réglage.
- Ce que Kevin teste pour valider :
  1. `/coach` > Outils > Bannières clubs > AS Cannes > Identité : changer la couleur, enregistrer, recharger : elle reste.
  2. Filtre par défaut du club à 30 %, puis Profil en « Aucun » : le titre et l'écusson restent lisibles.
  3. Dashboard du club AS Cannes (après le push du bloc 5) : le rendu correspond à l'aperçu, rubrique par rubrique.
  4. « Revenir au standard » : retour exact au voile d'avant.
  5. Un autre club n'est pas touché. Mon club ne propose aucun réglage.
- Reste à finir : voir « Reste à finir » plus bas (parcours écran par Kevin, commit des blocs 5 et 6).
- Journal : voir « Avancement », entrée du bloc 6.
- Questions ouvertes : aucune qui bloque. Si Kevin préfère « Aucun » = photo seule sans titre (variante notée plus haut), le dire avant le bloc ; sinon le titre reste avec une ombre légère.

## Suite décidée le 2026-12-29 (blocs 7 et 8) : logo du club posé depuis /coach
Demande de Kevin : pouvoir ajouter ou remplacer le logo d'un club depuis l'outil « Bannières clubs », comme les couleurs.

### Ce que j'ai lu
- Aujourd'hui le club change son logo lui-même (crayon sur l'écusson, `handleAvatarClubUpload` dans `DashboardClub.jsx`) : signature Cloudinary demandée à `api/upload-image.js` (usage `avatar_club`), envoi à Cloudinary, puis `profiles.update({ avatar_url })`.
- Un admin est refusé deux fois : (1) `peutAgirPourClub` (`api/upload-image.js`, `api/_droits.js`) n'accepte que le club, son staff selon la matrice des droits, ou un éducateur selon l'usage ; (2) aucune règle ni fonction ne laisse un admin écrire `avatar_url` d'un autre profil.
- Dossier Cloudinary imposé par le serveur : `digital-football/<id du club>/avatar_club/`, nom `avatar_club_<horodatage>_<aléatoire>`.
- Côté serveur, la base est interrogée avec la clé de service : `est_admin_coach()` (qui lit `auth.uid()`) n'y marcherait pas. Il faut lire la table `admins_coach` par `user_id`.
- Le logo est déjà public (écusson affiché partout) : pas de nouvelle donnée sensible.

### Décisions
- Écriture par une fonction dédiée `admin_logo_club(p_club_id, p_url)` (même modèle que `admin_identite_club`) : `security definer`, `est_admin_coach()` obligatoire (sinon 42501), club `plan = 'club'` seulement (sinon 22023), ne modifie QUE `avatar_url`. `profiles` n'est pas ouverte.
- L'adresse doit être une adresse Cloudinary du dossier de CE club (`https://res.cloudinary.com/<cloud>/image/upload/[v123/]digital-football/<id du club>/avatar_club/<fichier>`), pas de requête, pas de fragment, sinon 22023. Le bloc 7 lit d'abord en prod (SELECT) les adresses déjà enregistrées pour confirmer ce format.
- Pas de retrait de logo : un logo en remplace un autre (comme chez le club). Limite connue : le club garde son crayon et peut remplacer le logo posé.
- Conseil affiché dans l'outil : image carrée, fond transparent, au moins 512 px, poids raisonnable ; le logo s'affiche partout (bannière, menu, PDF, espace sponsor).
- Le nom du club n'est PAS inclus (non demandé). Si Kevin le veut, l'ajouter au bloc 7 avant exécution.

### Blocs
| Bloc | Contenu | Modèle |
|---|---|---|
| 7 | SQL : fonction `admin_logo_club`, droits (`revoke` public et anon, `grant` authenticated), fichiers `supabase_logo_club.sql`, `..._verification.sql`, `..._tests.sql` (s'annule tout seul), `..._ANNULATION_NE_PAS_EXECUTER.sql`. Lecture des adresses réelles avant (SELECT). Test sur base jetable, sauvegarde, exécution par Kevin, vérification en lecture par Claude, tests lancés par Kevin. | Opus |
| 8 | Serveur et écran : `api/upload-image.js` accepte un admin (lecture de `admins_coach`) pour l'usage `avatar_club` seulement, avec ses tests (admin accepté, autre usage refusé pour un admin, non-admin refusé comme avant). Section « Logo » dans l'onglet Bannières clubs : logo actuel, import, aperçu dans la vraie bannière, enregistrement via la fonction, conseil de format. Tests. | Sonnet |

Marche à suivre : `/clear`, `/model opus`, `/effort medium`, `/bloc 7 PLAN-bannieres-club.md`, puis (après l'exécution du SQL et la vérification) `/clear`, `/model sonnet`, `/effort medium`, `/bloc 8 PLAN-bannieres-club.md`.

### Bloc 7 : détail
- Statut : FAIT, EN PROD (2026-12-29, Opus 5.5) : vérification 9/9, tests 42/42 lancés par Kevin
- Objectif : un admin Digital Football peut écrire le logo d'un club payant par une fonction protégée, et personne d'autre.
- Résultat testable : vérification en lecture au vert ; tests SQL au vert (visiteur, club, staff, éducateur, joueur refusés ; admin accepté ; autre club intact ; adresses hors dossier du club, autre dossier, autre usage, http, avec requête, vides : refusées ; compte non club et inexistant refusés ; rien ne reste en base).
- Modèle : Opus 5.5 · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : écriture sur la table des comptes, droits à prouver ; une erreur toucherait tous les clubs.
- Lancement : `/clear`, puis `/model opus`, puis `/effort medium`, puis `/bloc 7 PLAN-bannieres-club.md`
- Dépend de : bloc 4 (modèle `admin_identite_club` en prod).
- Prérequis : sauvegarde Supabase (`~/Sauvegardes-DigitalFootball/sauvegarder.sh`) avant exécution par Kevin ; relire `profiles_proteger_colonnes` (le garde-fou doit laisser passer `avatar_url` devant une fonction protégée, comme pour les couleurs).
- Étapes : (1) SELECT en prod : format réel des `avatar_url` des clubs, déclencheurs de `profiles`, fonction absente ; (2) écrire les 4 fichiers SQL sur le modèle de `supabase_bannieres_reglages.sql` ; (3) tester sur base jetable (rejouable, tests, annulation, fuite détectée avec une règle trop large) ; (4) Kevin sauvegarde puis exécute ; (5) Claude vérifie en lecture ; (6) Kevin lance les tests.
- Ce que Kevin teste : sauvegarde, exécution du fichier principal, puis du fichier de tests (tout au vert, ligne R00 « rien ne reste »).
- Reste à finir : rien pour ce bloc. Les 4 fichiers SQL ne sont pas encore commités (à commiter avec le bloc 8, sur le « ok » de Kevin).
- Journal :
  - 2026-12-29, Opus 5.5, effort medium. Fichiers : `supabase_logo_club.sql`, `..._verification.sql` (9 contrôles + 1 info, lecture seule), `..._tests.sql` (42 tests, s'annule tout seul), `..._ANNULATION_NE_PAS_EXECUTER.sql` (bloqué par une 1re ligne).
  - Lu en prod avant : 7 clubs, 3 avec logo ; **écart** : ces 3 logos sont dans l'ancien dossier `certifications/` (envois d'avant la séparation des usages), aucun dans `avatar_club/`. Le format actuel `digital-football/<id>/<usage>/<usage>_<horodatage>_<aléatoire>.<ext>` est confirmé sur des envois récents (stages, terrains). Compte Cloudinary `dkz9ozvgc`. 3 déclencheurs sur `profiles` ; `profiles_proteger_colonnes` ne touche pas `avatar_url` et s'efface devant une fonction protégée ; 5 règles sur `profiles`, aucune ne laisse un admin écrire le profil d'un autre ; `admin_logo_club` absente.
  - Décisions : adresse acceptée = `https://res.cloudinary.com/dkz9ozvgc/image/upload/[v<n>/]digital-football/<id du club>/avatar_club/avatar_club_<chiffres>_<lettres-chiffres>.<png|jpg|jpeg|webp>`, espaces autour retirés. **gif et heic refusés** (heic illisible dans Chrome, gif inutile pour un écusson) : le bloc 8 doit filtrer ces formats à l'écran. Compte Cloudinary écrit en dur : si le compte change un jour, la fonction est à mettre à jour. La fonction ne vérifie pas que l'image existe chez Cloudinary (impossible en SQL) : sans danger, le bloc 8 n'écrit qu'après un envoi réussi.
  - Testé sur une base Postgres 17 jetable (copies de `est_admin_coach`, des 4 règles de `profiles`, du point utile du garde-fou) : fichier appliqué 2 fois, tests 42/42 ; avec une fonction volontairement trop ouverte (sans contrôle admin ni d'adresse, ouverte aux visiteurs), 28 tests et 3 contrôles échouent ; annulation bloquée telle quelle, puis sans sa ligne elle retire la fonction (couleurs du bloc 4 intactes), tests arrêtés en T00 sans la fonction, réapplication 42/42 ; arrêt propre du fichier principal si `est_admin_coach` manque.
  - Vérification lancée en prod en lecture AVANT exécution : 01 à 06 faux (fonction absente, normal), 07 à 09 vrais (empreinte des règles de `profiles` confirmée).
  - **Exécuté par Kevin ; vérifié par Claude en lecture : 9/9 au vert, 3 clubs sur 7 avec un logo (inchangé). Tests lancés par Kevin sur la vraie base : 42/42 au vert, R00 « rien ne reste » OK (2026-12-29).**

### Bloc 8 : détail
- Statut : FAIT, poussé (dd31741, 2026-12-29, Sonnet 5.5) ; reste le parcours écran de Kevin
- Objectif : depuis `/coach`, Bannières clubs, Kevin choisit un club, importe un logo, voit l'aperçu et l'enregistre.
- Résultat testable : sur un club de test, le logo change dans l'outil, puis chez le club après rechargement ; un compte non admin reste refusé par l'API.
- Modèle : Sonnet 5.5 · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : écran et branchement sur une fonction déjà testée ; seule retouche de sécurité : une règle de plus dans l'API, couverte par des tests.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 8 PLAN-bannieres-club.md`
- Dépend de : bloc 7 en production et vérifié.
- Prérequis : fonction `admin_logo_club` en prod (vérification au vert).
- Étapes : (1) `api/_droits.js` ou `api/upload-image.js` : un admin (ligne dans `admins_coach`) est accepté pour l'usage `avatar_club` uniquement, pour n'importe quel club ; tests dans les tests existants de l'API ; (2) `src/lib/banniereClub.js` : `enregistrerLogoClub(clubId, url)` (fonction SQL) et envoi signé avec `demanderSignatureImage({ usage: 'avatar_club', clubId })` ; (3) section « Logo » dans `BannieresClubsReglages.jsx` (ou fichier voisin) : logo actuel, choix du fichier, contrôle de format et de taille, aperçu dans `BanniereEcran`, bouton Enregistrer, messages clairs ; (4) la liste des clubs reprend le logo écrit ; (5) tests, build, rendu serveur, refus visiteur en prod.
- Ce que Kevin teste : sur un club de test, importer un logo carré puis un logo mal formaté (refusé ou signalé) ; vérifier l'aperçu ; recharger le dashboard du club ; vérifier qu'un compte club ou éducateur ne peut toujours pas envoyer pour un autre club.
- Reste à finir : (1) parcours écran par Kevin (voir « Ce que Kevin teste ») ; (2) commit : les fichiers du bloc 8 + les 4 fichiers SQL du bloc 7, sur le « ok » de Kevin ; push = production (l'API `upload-image` ne change qu'après le déploiement), sur le « push » de Kevin ; (3) le compte club garde son crayon sur l'écusson et peut remplacer le logo posé (limite connue, décidée).
- Journal :
  - 2026-12-29, Sonnet 5.5, effort medium. Aucune sauvegarde de dossier nécessaire (aucun gros fichier existant réécrit, tout est suivi par Git).
  - Serveur : `api/_droits.js` gagne `estAdmin(id)` (lecture de `admins_coach` avec la clé de service, comme `api/outils.js`). `api/upload-image.js` : l'usage `avatar_club` porte `adminPeutEnvoyer: true` ; un admin est accepté seulement APRÈS les règles habituelles (le chemin du club, du staff et de l'éducateur ne change pas et ne fait aucune lecture de plus), et seulement si le compte visé est `plan = 'club'`. Dossier imposé inchangé : `digital-football/<id du club>/avatar_club`. Écart avec le plan : pour `educateursAcceptes` (stages), la règle devient « si affilié, accepté, sinon on continue » au lieu de « return » direct, sans changement de résultat pour les stages.
  - Écran : `src/pages/coach/BannieresClubsLogo.jsx` (section « Logo du club » au-dessus de l'identité) : logo actuel, choix du fichier (png, jpg, webp), contrôles avant envoi, aperçu dans la vraie bannière + sur fond clair, bouton Enregistrer (envoi chez Cloudinary puis fonction SQL), Annuler, messages clairs. Rien n'est envoyé avant le clic. `src/lib/logoClub.js` : contrôles purs (format png/jpg/webp ; poids ≤ 5 Mo ; côté ≥ 128 px bloquant ; < 512 px, image pas carrée, JPG sans transparence : avertissements). `src/lib/banniereClub.js` : `envoyerLogoClub` et `enregistrerLogoClub`. `BannieresClubs.jsx` : la liste reprend l'adresse écrite par la base (écusson de l'en-tête et aperçus).
  - Décisions : 5 Mo max et 128 px mini choisis par moi (le plan ne chiffrait pas) ; gif/heic/svg filtrés à l'écran comme demandé par le bloc 7.
  - Vérifié : `tests/upload-image.test.js` 25/25 (5 nouveaux : admin accepté pour 3 clubs payants avec le bon dossier ; refusé pour un compte non club, un joueur, un compte inexistant, sans clubId ; refusé pour les 6 autres usages de club ; non-admin refusés comme avant, club et staff autorisés gardent leur accès ; jeton inconnu 401, panne de lecture 500). Test de fuite : avec `theme` ouvert aux admins par erreur, le test correspondant échoue, puis fichier remis. `tests/logoClub.test.js` 5/5. Build OK. Rendu serveur de la section dans 2 états (club avec logo, club sans logo) conforme. `npm test` : 778 réussis, mêmes 10 échecs qu'avant (catalogue d'outils, Stripe), sans lien.
  - Pas testé : clic réel dans `/coach` (compte admin requis, mon accès ne s'y connecte pas), envoi réel chez Cloudinary, appel de l'API déployée par un admin (le code n'est pas encore en production).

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
- 2026-12-29 : **bloc 4 SQL PRÊT (Opus 5.5, effort bas)**, attend sauvegarde + exécution par Kevin. Fichiers : `supabase_bannieres_reglages.sql`, `..._verification.sql` (13 contrôles + 1 info, lecture seule), `..._tests.sql` (53 tests, s'annule tout seul), `..._ANNULATION_NE_PAS_EXECUTER.sql` (bloqué par une 1re ligne).
  - Lu en prod avant : `couleur_principale` / `couleur_secondaire` en texte, 7 clubs tous au format `#rrggbb` minuscules ; 3 déclencheurs sur `profiles` (le garde-fou `profiles_proteger_colonnes` laisse passer les couleurs et s'efface devant une fonction protégée) ; l'admin lit tous les profils (`profiles_select_admin_coach`) ; table `bannieres_clubs_reglages` absente.
  - Identité : `admin_identite_club(club, principale, secondaire)` rend les 2 couleurs écrites ; admin seulement (sinon 42501), club `plan = 'club'` seulement, format `#rrggbb` (espaces retirés, écrit en minuscules), les 2 couleurs obligatoires (sinon 22023). Ne touche que ces 2 colonnes. Interdite aux visiteurs.
  - Filtre : table `bannieres_clubs_reglages` (clé club + rubrique). Rubriques : `*` + les 14 photos avec voile (**mon-club exclu** : photo seule). `couleur` acceptée en minuscules seulement (le site devra écrire `toLowerCase()`). Cohérence imposée : `personnalise` exige une intensité ; `standard` et `aucun` n'ont ni couleur ni intensité. Date `modifie_le` posée par le serveur. Réglages effacés avec le compte club. Visiteur : aucun droit. Lecture admin + club/staff du club ; écriture admin seulement, et seulement pour un compte club.
  - Journal de Mon club : **rien à ajouter**. Il ne note que menus, outils fournis et places ; les couleurs n'y sont pas journalisées, même quand le club les change lui-même.
  - Testé sur une base Postgres 17 jetable (copies exactes de `est_admin_coach`, `secu_club_ou_staff`, `profiles_proteger_colonnes` lues en prod) : fichier appliqué 2 fois (rejouable), vérification 13/13, tests 53/53 ; avec une règle volontairement trop large et la fonction ouverte aux visiteurs, 13 tests et 2 contrôles échouent (ils détectent la fuite) ; annulation bloquée telle quelle, puis sans sa ligne de blocage elle retire tout, réapplication 53/53.
- 2026-12-29 : blocs 0 à 2 commités et poussés (8958bec). Kevin a déposé 4 photos AS Cannes (profil, catégories, configuration, mon-club) : l'outil admin fonctionne en prod. Corrections demandées par Kevin, poussées (30a4933) : bannière au-dessus du menu Stages | Tournois ; voile standard (plus de voile renforcé) pour Profil et Configuration. Puis demande blocs 4 à 6 (identité + filtre réglables).
- 2026-12-29 : **bloc 4 EN PROD**. Exécuté par Kevin, vérifié par Claude en lecture : **13/13 au vert**, 0 réglage enregistré. Tests `supabase_bannieres_reglages_tests.sql` (53 attendus) : pas encore lancés par Kevin.
- 2026-12-29 : **bloc 5 FAIT (Sonnet 5.5)**. Affichage côté club, pas encore commité.
  - `src/lib/voileBanniere.js` (nouveau, pur) : `voileBanniere()` calcule le voile, `filtreDeRubrique()` choisit le réglage (rubrique prime sur `*`, standard ou incomplet = null). `BanniereEcran.jsx` reçoit une propriété `filtre` (null = comportement d'avant) : `aucun` = pas de voile + ombre légère sous titre et sous-titre ; `personnalise` = même dégradé, couleur du réglage (vide = couleur du club comme avant) et opacités multipliées par intensité/100. `banniereClub.js` : `banniereClubReglages(clubId)` (une seule lecture de la table, cache 1 h, 30 s si vide ou erreur, une seule requête à la fois). `DashboardClub.jsx` : 1 état, 1 appel dans l'effet existant (en parallèle des photos), `filtre=` passé à la bannière.
  - Vérifié : build OK ; `tests/voileBanniere.test.js` 10/10 (sans réglage = voile identique caractère pour caractère à l'ancien, y compris voile fort et club sans couleur ; aucun ; 30 % ; 0 % ; couleur imposée ; intensité hors limites ; priorité rubrique sur défaut ; null/standard/incomplet) ; rendu serveur de la vraie bannière avec les 4 réglages conformes.
  - Pas testé : lecture réelle de la table par un compte club (0 réglage en base, outil admin = bloc 6). Les 10 autres échecs de `npm test` (catalogue d'outils, paliers Stripe, changement programmé) ne touchent aucun fichier de ce bloc : à voir à part.
- 2026-12-29 : **bloc 6 FAIT côté Claude (Sonnet 5.5, effort medium)**, pas encore commité. Outil admin « Bannières clubs » : 2 nouvelles sections au-dessus de la grille de photos (qui reçoit un titre « Photos d'en-tête »).
  - **Identité** : sélecteurs de couleur principale et secondaire + champ `#rrggbb`, les 2 obligatoires, bouton désactivé tant que rien n'a changé ou que le format est faux ; enregistrement par `admin_identite_club` ; la liste des clubs reprend les couleurs écrites par la base. Le texte d'aide rappelle que le club peut les remplacer dans Mon club › Identité.
  - **Filtre** : choix de la portée (« Tout le club » ou une des 14 rubriques, Mon club absent), modes Standard / Personnalisé / Aucun filtre (+ « Comme le reste du club » pour une rubrique), couleur (vide = couleur du club), curseur et champ d'intensité 0 à 100, aperçu en direct avec la vraie `BanniereEcran` et le même calcul que le dashboard du club, récapitulatif cliquable des rubriques réglées, « Revenir au standard » (défaut du club) ou « Retirer le réglage de cette rubrique » (retire la ligne). Standard sur une rubrique = ligne `standard`, qui ignore le défaut du club.
  - Fichiers : `src/lib/reglageBanniere.js` (logique pure), `src/pages/coach/BannieresClubsReglages.jsx` (les 2 sections), `src/pages/coach/BannieresClubs.jsx` (branchement, lecture de `couleur_secondaire`, réglages chargés avec garde contre un changement de club), `src/lib/banniereClub.js` (`enregistrerReglageBanniere`, `enregistrerIdentiteClub`), `tests/reglageBanniere.test.js`. Sauvegarde avant : `backups/bannieres-club-bloc6-20261229/`. Aucun SQL, `DashboardClub.jsx` non touché.
  - Vérifié : build OK ; `tests/reglageBanniere.test.js` + `tests/voileBanniere.test.js` 20/20 (le test a trouvé un vrai défaut : une intensité vide était lue comme 0, corrigé) ; rendu serveur des 2 sections dans 4 états (sans réglage, avec réglages, chargement, page entière) conforme ; en prod, visiteur non connecté : lecture, écriture de la table et fonction d'identité refusées (401). `npm test` : mêmes 10 échecs qu'avant (catalogue d'outils, Stripe), sans lien.
  - Pas testé : clic réel dans `/coach` (compte admin requis, mon accès ne s'y connecte pas), enregistrement d'une couleur et d'un réglage, rendu chez le club AS Cannes.

- 2026-12-29 : **bloc 8 FAIT côté Claude (Sonnet 5.5)**, pas commité : API `upload-image` ouverte aux admins pour le seul usage `avatar_club`, section « Logo du club » dans l'outil Bannières clubs. Voir le journal du bloc 8.

- 2026-12-29 : rappel de Kevin (logo et couleurs visibles chez club, joueur et éducateur affilié). Vérifié dans le code : principale OK pour les 3 ; secondaire manquait chez le joueur, corrigée (`DashboardJoueur.jsx`). Écart connu : `image_hero_url` (grande image choisie par le club dans Mon club, Identité) passe avant le logo dans le menu et l'en-tête de l'accueil des 3 dashboards (4 clubs sur 7 en ont une, dont AS Cannes). **Décision de Kevin : ne rien changer** ; l'outil affiche un encadré d'avertissement quand le club a cette image. Option écartée pour l'instant : bouton « retirer la grande image » (SQL, Opus).

## Reste à finir
- **Bloc 7 : clos** (en prod, 9/9 et 42/42). **Bloc 8 : fait, commité et poussé le 2026-12-29 (dd31741, avec les 4 fichiers SQL du bloc 7)**, déploiement Vercel en cours ; reste le parcours écran de Kevin.
- **Bloc 6, à faire par Kevin** : parcours écran (voir « Ce que Kevin teste » du bloc 6) sur AS Cannes. Les tests SQL 53/53 sont au vert (2026-12-29).
- **Blocs 5 et 6 : commités (ee1647d) et poussés le 2026-12-29 (42ff22e), déploiement Vercel en cours.** Reste le parcours écran de Kevin.
- Bloc 6 : l'aperçu du défaut du club utilise la photo Digital Football « Planning » ; l'aperçu d'une rubrique avec photo perso la montre. Si la liste des photos est illisible (panne réseau), l'aperçu montre la photo par défaut (même limite que le bloc 2).
- Bloc 4 : tests `supabase_bannieres_reglages_tests.sql` lancés par Kevin sur la vraie base le 2026-12-29 : **53/53 au vert, R00 « rien ne reste » OK**.
- Bloc 5 : commit en attente (`git status` + `git diff` de DashboardClub.jsx avant, voir « Précautions ») ; push = production, seulement sur le « push » de Kevin.
- Blocs 5 et 6 : écrire la couleur du filtre en minuscules ; ne jamais proposer de réglage pour Mon club ; « revenir au standard » = retirer la ligne (pas de ligne `standard` nécessaire, sauf pour qu'une rubrique ignore le défaut `*` du club).
- **Bloc 3, à faire par Kevin** : (1) FAIT : tests SQL 35/35 ; (2) se connecter à `/coach`, onglet Bannières clubs, déposer 1 ou 2 photos pour AS Cannes (cahier des charges plus haut) ; (3) ouvrir le dashboard du club AS Cannes (ordinateur, puis téléphone, puis Safari) et vérifier la photo ; (4) retirer une photo et vérifier le retour à la photo Digital Football ; (5) le test « un compte club lit bien la liste de SON dossier » (voir ligne plus bas) se fait là, avec le vrai compte AS Cannes.
- Bloc 2 : l'outil admin ne distingue pas « liste illisible » de « aucune photo » (la bibliothèque renvoie un objet vide dans les deux cas) : en cas de panne réseau, toutes les rubriques s'affichent « Par défaut ». Sans danger (un envoi réussit ou échoue avec un message), à corriger seulement si gênant.
- Bloc 1 : pas encore commité (DashboardClub.jsx sans autre modification en cours au démarrage ; `git status` avant commit). Push = production, seulement sur le « push » de Kevin.
- Bloc 3 : vérifier en vrai, avec un compte club, que la liste du dossier `club/<id>` renvoie bien les photos (impossible sans photo déposée, ni sur la base jetable).
- Un club qui n'est plus `plan = 'club'` : l'admin ne peut plus déposer ni retirer ses photos par l'outil (retrait possible depuis le tableau de bord Supabase). Sans gêne : l'outil ne liste que les clubs payants.
