# PLAN : Préparation physique > Programmes physiques (page plus claire, utile quand elle est vide)

Écrit le 2026-12-29. Statut : **blocs 1, 2 et 3 faits (2026-12-29), reste le test de Kevin sur `npm run dev`. Pas de commit, pas de push.**
Règles de la demande : pas de commit, pas de push, pas de déploiement, aucune migration lancée par Claude. Sauvegarde des fichiers touchés dans `backups/programmes-physiques-20261229/` avant toute modification.

## Ce que j'ai trouvé (étape A)

### Où vit la page
- `src/components/prepphysique/GestionPrepPhysique.jsx` (1166 lignes) : vue `programmes` (lignes ~700 à 780), fenêtre `ModalCreerProgramme` (~25), `ModalClotureProgramme`, grille `detail`, `suivi`, `stats`, `classement`, scan (`handleScanProgramme`, `confirmerScanProgramme`).
- `AccueilPrepPhysique.jsx` : les 3 blocs de l'accueil (Programmes, Tests, Charge de travail). Son sous-titre utilise la même phrase « Programmes de vos joueurs ».
- Côté joueur : `PrepPhysiqueJoueur.jsx`. Appelé depuis `DashboardEducateur.jsx` (ligne ~12983) avec `educateurId`, `equipeActiveId`, `equipeActiveNom`, `readOnly`, `isMobile`.

### Structure d'un programme (aucune nouvelle table nécessaire)
| Table | Colonnes utiles |
|---|---|
| `programmes_prep` | `titre`, `description`, `date_debut`, `date_fin`, `nb_semaines`, `saison`, `statut` (`actif` ou `cloture`), `club_categorie_id`, `educateur_id`, bilan de clôture (`ressenti_general`, `nb_blesses`, 3 notes, `cloture_le`) |
| `seances_prep` | `programme_id`, `semaine`, `jour` (1 = lundi à 7), `type_seance` (course, renforcement, fractionne, circuit, gainage, repos), `titre`, `description`, `duree_cible`, `distance_cible` |
| `soumissions_prep` | `seance_id`, `joueur_id`, `statut` (`valide` d'office), `date_realisation`, durée, distance, RPE, preuve… |

### Ce qui existe vraiment (et ce qui n'existe pas)
| Fonction de la demande | État réel |
|---|---|
| Créer, scanner, modifier la grille, supprimer | **Existe.** Je garde tout. |
| Liste En cours / Archivés | **Existe** (grands boutons-onglets). « Archivé » = programme **clôturé** (`statut` différent de `actif`). |
| Archiver | Seulement via **« Clôturer »** (avec un bilan). Pas d'archivage direct. |
| Désarchiver | **N'existe pas.** La clôture est à sens unique depuis l'écran. Je n'invente rien, je ne l'ajoute pas. |
| Suivi de réalisation | **Existe** : tableau joueur × séance (« fait » = une soumission), + vues Stats et Classement. Le joueur coche sa séance depuis son espace, sans validation du coach. |
| **Attribuer à toute l'équipe ou à quelques joueurs** | **N'existe pas.** Aucune table d'attribution. Un programme est rattaché à une équipe (`club_categorie_id`) et **tous** les joueurs affiliés acceptés de l'éducateur le voient. |

### Deux faits à connaître (côté joueur, hors périmètre, à ne pas corriger ici)
1. Le joueur ne voit **qu'un seul programme** : le programme actif le plus récent, tous ses éducateurs affiliés confondus. Si l'éducateur a deux programmes « en cours », seul le plus récent arrive chez les joueurs.
2. Cette lecture ne filtre pas par équipe : un éducateur qui a deux équipes enverrait le même programme actif à celles-ci.
→ Je le signale dans le texte de l'étape 2 (voir décision 1). Corriger tout ça = un chantier séparé (nouvelle table d'attribution + règles d'accès + écran joueur), je ne le mélange pas à celui-ci.

### Calculs possibles pour la carte « En cours » (sans SQL)
- Séances à faire = séances du programme hors « repos ». Joueurs = joueurs affiliés de l'équipe (déjà chargés par `loadJoueurs`).
- **Taux réalisé** = séances cochées ÷ (séances à faire × joueurs). Pas de séance ou pas de joueur : pas de jauge, un message clair à la place.
- **Date prévue d'une séance** = lundi de la semaine de `date_debut` + (semaine − 1) × 7 + (jour − 1). Une séance est « échue » si sa date est passée.
- **Joueur en retard** = au moins 1 séance échue non cochée (seuil à confirmer, décision 3).
- Chargement : 2 requêtes groupées pour tous les programmes en cours (séances, puis cochages, paginés avec `fetchToutesLignesIn`) + la liste des joueurs. Rien n'est chargé tant qu'on n'est pas sur cette page. Seuls les cochages des joueurs actuellement dans l'équipe comptent.

## Décisions à prendre (toutes d'un coup)
1. **« Attribue-le »** : (a, recommandé) l'étape 2 dit la vérité : « Il part chez tes joueurs : dès qu'il est en cours, les joueurs affiliés de ton équipe le voient dans leur espace » (et je note en limite qu'un joueur ne voit que le plus récent). (b) un vrai choix « toute l'équipe / quelques joueurs » : impossible sans SQL ni changement de l'écran joueur, à faire dans un chantier à part.
2. **Date de départ d'un modèle** : (a, recommandé) le lundi qui suit la date du jour, modifiable dans la fenêtre avant d'enregistrer. Durée et séances fixes (la durée n'est pas modifiable dans la fenêtre « modèle », sinon les séances ne tombent plus juste ; on ajuste ensuite dans la grille).
3. **« En retard »** : (a, recommandé) au moins 1 séance échue non cochée. (b) au moins 2.
4. **Âge conseillé des modèles** : (a, recommandé) simple étiquette (« Dès U15 ») + message d'avertissement non bloquant si l'équipe active est plus jeune (lue dans le nom de l'équipe, ex. « U13 A »). (b) étiquette seule.
5. **Séances « en séance » (modèle Vitesse et appuis)** : la base ne distingue pas « seul » et « en séance », et l'éducateur ne peut pas cocher à la place du joueur. (a, recommandé) le modèle est écrit « à faire pendant l'entraînement, avec l'éducateur » dans chaque consigne, et les joueurs cochent ensuite. (b) j'ajoute plus tard une colonne « lieu » avec SQL. Je pars sur (a).
6. **Tutoiement** : je corrige aussi « Programmes de vos joueurs » sur l'accueil de Préparation physique (même clé de traduction), et « Créez votre premier programme ». Hors de cette page, je ne touche à rien d'autre.

## Fichiers touchés
- `src/components/prepphysique/GestionPrepPhysique.jsx` : la vue `programmes` appelle le nouveau composant ; `ModalCreerProgramme` accepte un modèle (valeurs préremplies + insertion des séances après le programme) ; chargement des données de suivi pour les cartes ; ouverture directe du suivi depuis une carte.
- **Nouveau** `src/components/prepphysique/ListeProgrammesPhysiques.jsx` : en-tête, bandeau des 3 étapes, cartes « En cours », lien « Archivés (N) », page vide, grille de modèles.
- **Nouveau** `src/components/prepphysique/EtapesProgrammes.jsx` : bandeau des 3 étapes (toujours visible sous 2 programmes, repliable sinon, choix mémorisé sur l'appareil).
- **Nouveau** `src/components/prepphysique/GrilleModelesProgrammes.jsx` : les 4 cartes de modèles.
- **Nouveau** `src/lib/modelesProgrammes.js` : les 4 modèles (dans le code, pas de table) + dates de départ + âge conseillé.
- **Nouveau** `src/lib/suiviProgrammes.js` : calculs purs (taux, séances échues, joueurs en retard).
- `src/components/prepphysique/AccueilPrepPhysique.jsx` : aucun changement de code prévu (seule la clé de traduction du sous-titre change).
- `src/lib/translations.js` : nouvelles clés en 6 langues (convention `phys_*` / `prepa_*`), tutoiement.
- **Nouveaux tests** `tests/modelesProgrammes.test.js` et `tests/suiviProgrammes.test.js` (node:test).
- Sauvegardes avant modification : `GestionPrepPhysique.jsx`, `AccueilPrepPhysique.jsx`, `translations.js` dans `backups/programmes-physiques-20261229/`.
- **Pas de SQL**, donc ni fichier `supabase_*.sql` ni fichier d'annulation. Si tu choisis l'option (b) de la décision 1 ou 5, ce sera un chantier à part avec ses fichiers SQL.

## Maquette de la page (texte)
- **En-tête** : lien « ← Préparation physique » (retourne à l'accueil), titre « Programmes physiques », phrase « Le travail physique de tes joueurs, à faire seuls ou en séance ». Boutons « Scanner » (secondaire) et « Créer un programme » (principal). Téléphone : boutons pleine largeur, l'un sous l'autre. Mode lecture : pas de boutons ni de modèles ni de suppression (comme aujourd'hui).
- **Bandeau des 3 étapes** (sous l'en-tête) :
  1. « Choisis ou crée » : un modèle, ton programme, ou un scan de ta feuille papier.
  2. « Envoie-le » : (texte de la décision 1) les joueurs affiliés de ton équipe le voient dès qu'il est en cours.
  3. « Suis qui le fait » : chaque joueur coche ses séances dans son espace, tu vois le tableau de suivi.
  Icônes lucide (jamais d'emoji). Moins de 2 programmes (en cours + archivés) : toujours ouvert. Sinon : une ligne repliable « Comment ça marche ».
- **En cours** (titre) avec, à droite, le lien « Archivés (N) ». Une carte par programme :
  - icône haltère, nom du programme ;
  - ligne « U15 A · 18 joueurs · 4 semaines · 5 janv. → 1 févr. » ;
  - jauge + « 62 % des séances réalisées » ;
  - « 3 joueurs en retard » (seulement s'il y en a ; « Tout le monde est à jour » sinon, quand il y a des séances échues) ;
  - bouton « Voir le suivi » (ouvre le tableau de suivi). Clic sur la carte : la grille (comme aujourd'hui). « Supprimer » reste disponible, en bouton discret avec la confirmation actuelle.
  - Cas particuliers : aucune séance dans la grille = « Aucune séance prévue » + bouton « Remplir la grille » ; aucun joueur affilié = « Aucun joueur affilié à cette équipe », sans jauge.
- **Archivés (N)** : le lien affiche la liste des programmes clôturés (mêmes cartes simplifiées : nom, dates, « Terminé », Supprimer) avec « ← En cours » pour revenir. « Aucun programme archivé pour l'instant » si vide.
- **Page vide (aucun programme en cours)** : les 3 étapes (ouvertes) + la grille « Partir d'un modèle » remplacent « Aucun programme ». Si des programmes archivés existent, le lien « Archivés (N) » reste visible.
- **Partir d'un modèle** : grille de 4 cartes (nom, durée, rythme, âge, « Modèle à adapter par l'éducateur »). Aussi visible sous la liste quand il y a des programmes en cours (section repliée « Partir d'un modèle »). Un clic ouvre la fenêtre « Créer un programme » **préremplie** (titre, description, dates modifiables, durée affichée, aperçu des séances) ; « Créer » enregistre le programme **et** ses séances, puis ouvre la grille pour l'ajuster.
- Tokens de design et couleurs de la palette `useSt`, clair et sombre, cibles tactiles 44 px, aperçu à 375 px.

## Contenu proposé des 4 modèles (à relire, puis à faire valider par un préparateur physique avant mise en ligne)
Mention affichée sur chaque modèle, dans sa description et dans chaque programme créé : **« Modèle à adapter par l'éducateur. Chaque joueur s'arrête en cas de douleur. Ne pas faire ce programme avec une blessure en cours. »** Aucun chiffre médical, aucune promesse de résultat. Jours : 1 lundi … 7 dimanche. Les séances sont des brouillons modifiables dans la grille.

### 1. Reprise après vacances (3 semaines, 3 séances par semaine, tous âges)
Séances mardi (2), jeudi (4), samedi (6). Principe : monter doucement, rien d'intense.
| Semaine | Mardi | Jeudi | Samedi |
|---|---|---|---|
| 1 | Footing facile 20 min (course, 20 min) : allure à laquelle tu peux parler sans être essoufflé | Gainage et mobilité 15 min (gainage, 15 min) : planche 3 × 20 s, pont fessier 2 × 10, étirements doux | Footing facile 25 min (course, 25 min) |
| 2 | Footing facile 25 min | Circuit poids du corps 20 min (circuit, 20 min) : squats, fentes, pompes sur les genoux si besoin, planche ; 30 s d'effort, 30 s de récupération, 3 tours | Footing 30 min avec 4 accélérations de 30 s au milieu, marche entre chacune (course, 30 min) |
| 3 | Footing 30 min | Circuit poids du corps 25 min : mêmes exercices, 4 tours | Footing 30 min avec 5 accélérations de 30 s (course, 30 min) |

### 2. Prévention ischios (6 semaines, 2 séances par semaine, U15 et plus)
Séances mardi (2) et vendredi (5), environ 15 min (renforcement). À faire après un échauffement, jamais en cas de douleur à l'arrière de la cuisse.
| Semaines | Contenu des 2 séances |
|---|---|
| 1 à 2 | Pont fessier 2 × 10 ; bonjour (penché en avant, dos droit, jambes presque tendues, sans charge) 2 × 10 ; mobilité des hanches 5 min |
| 3 à 4 | Pont fessier sur une jambe 3 × 8 par jambe ; curl ischios en glissant les talons sur le sol (serviette ou chaussettes) 2 × 6 ; bonjour sur une jambe, appui léger de la main 2 × 8 |
| 5 à 6 | Curl en glissant 3 × 8 ; descente lente vers l'avant à genoux, partenaire qui tient les chevilles, on se retient avec les mains (version « nordique » assistée) 2 × 4 la semaine 5, 3 × 5 la semaine 6, descente sur 3 secondes ; pont fessier sur une jambe 3 × 10 |

### 3. Gainage (4 semaines, 15 min par séance, U13 et plus)
3 séances par semaine : lundi (1), mercredi (3), vendredi (5) (gainage, 15 min). 3 tours de 3 exercices, 30 s de récupération entre les tours.
| Semaine | Durée de chaque exercice |
|---|---|
| 1 | 20 s |
| 2 | 30 s |
| 3 | 40 s |
| 4 | 45 s, plus une variante (une jambe levée en planche) |
Exercices : planche sur les avant-bras ; planche sur le côté (chaque côté) ; « superman » allongé sur le ventre (bras et jambes levés, dos non cambré). Consigne : dos droit, respiration normale, on s'arrête quand le dos se creuse.

### 4. Vitesse et appuis (4 semaines, en séance, tous âges)
2 séances par semaine, mardi (2) et jeudi (4), 15 min intégrées à l'entraînement du club, « à faire pendant l'entraînement, avec l'éducateur » (type circuit ou fractionné). Toujours après l'échauffement, récupération complète entre les répétitions (marche de retour, 45 secondes au moins).
| Semaine | Contenu |
|---|---|
| 1 | Appuis sur une échelle de rythme ou des cerceaux : pas rapides, pieds joints, un pied sur deux (3 passages chacun) ; 3 courses de 10 m à 80 % |
| 2 | Appuis (2 passages chacun) ; 4 départs de 10 m (debout, puis de profil, puis face au sens inverse) |
| 3 | 4 départs de 10 m ; 4 courses avec changement de direction autour d'un cône (course de 10 m, virage à 90°, 5 m) |
| 4 | 3 courses de 15 m en duel un contre un, départs variés ; 3 changements de direction en conservant le ballon au pied |

## Blocs
Le travail tient en un chantier court. Je propose 3 blocs, à lancer **chacun dans une session neuve**, **Sonnet 5.5**, **effort medium** (sauf le bloc 2 en high). Mise à jour de ce plan à la fin de chaque bloc.

### Bloc 1 : logique, modèles, textes (Sonnet, effort medium)
- Sauvegardes dans `backups/programmes-physiques-20261229/`.
- `src/lib/suiviProgrammes.js` + test ; `src/lib/modelesProgrammes.js` + test (jours entre 1 et 7, semaines dans la durée, types de séance valides, mention « Modèle à adapter par l'éducateur » présente, contenu conforme à la section ci-dessus après ta relecture) ; clés de traduction (6 langues, tutoiement).
- `node --test tests/suiviProgrammes.test.js tests/modelesProgrammes.test.js`, `npm run build`. Commande : `/bloc 1 PLAN-programmes-physiques.md`

### Bloc 2 : la page (Sonnet, effort high)
- `ListeProgrammesPhysiques.jsx`, `EtapesProgrammes.jsx`, branchement dans `GestionPrepPhysique.jsx` (en-tête, bandeau, cartes avec jauge et retards, « Voir le suivi », lien « Archivés (N) », page vide sans les modèles). Tout garde son comportement actuel (créer, scanner, supprimer, ouvrir la grille, clôturer, suivi, stats, classement).
- `npm run build`. Commande : `/bloc 2 PLAN-programmes-physiques.md`

### Bloc 3 : les modèles (Sonnet, effort medium)
- `GrilleModelesProgrammes.jsx` ; fenêtre « Créer un programme » préremplie par un modèle (aperçu des séances, avertissement d'âge selon la décision 4) ; insertion du programme puis des séances ; ouverture de la grille ensuite ; section « Partir d'un modèle » sur la page vide et sous la liste.
- `npm run build`. Commande : `/bloc 3 PLAN-programmes-physiques.md`

## Ce que Kevin teste sur `npm run dev` (une fois les blocs faits)
Compte éducateur (équipe avec joueurs affiliés), puis aussi un compte en mode lecture si possible.
1. **Sans programme en cours** : les 3 étapes et les 4 modèles à la place de « Aucun programme ».
2. **Un modèle** : un clic, fenêtre préremplie, changement de la date, « Créer », la grille s'ouvre avec les séances, puis suppression d'une séance.
3. **Avec un programme en cours** : carte avec équipe, joueurs, durée, dates, jauge et retards ; « Voir le suivi » ouvre le tableau ; cocher une séance côté joueur fait bouger la jauge.
4. **Avec archives** : lien « Archivés (N) », liste, retour « ← En cours ». Clôturer un programme le fait passer en archives.
5. Scan d'un programme papier et suppression d'un programme (confirmation) : toujours là.
6. Téléphone 375 px, mode clair et sombre : rien qui dépasse, boutons de 44 px au moins, bandeau repliable.

## Suivi
- [x] Plan validé par Kevin (le lancement du bloc 1 vaut accord : décisions 1 à 6 prises en option « a », recommandée)
- [x] Bloc 1 (fait 2026-12-29)
- [x] Bloc 2 (fait 2026-12-29)
- [x] Bloc 3 (fait 2026-12-29)

## Journal
- 2026-12-29, Sonnet 5.5 : étape A (lecture de `GestionPrepPhysique.jsx`, `AccueilPrepPhysique.jsx`, `PrepPhysiqueJoueur.jsx`, scripts SQL `programmes_prep`) et plan écrit. Aucun fichier du site modifié, aucune sauvegarde, aucune migration, aucun commit.
- 2026-12-29, Sonnet 5.5 : **bloc 1 fait**. Décisions 1 à 6 prises en option « a » (le lancement du bloc vaut accord). Créés : `src/lib/suiviProgrammes.js` (taux, séances échues, joueurs en retard, seuil 1), `src/lib/modelesProgrammes.js` (4 modèles, `dateDepartModele`, `dateFinProgramme`, `ageEquipe`, `equipeTropJeune`, `construireProgramme`, `MENTION_MODELE`), `tests/suiviProgrammes.test.js` (18 tests) et `tests/modelesProgrammes.test.js` (26 tests), tous verts. `translations.js` : 36 clés `prepa_*` en 6 langues (étapes, cartes, archives, modèles) + tutoiement de `phys_programmes_joueurs` et `phys_creer_premier` (fr). Sauvegardes dans `backups/programmes-physiques-20261229/`. `npm run build` passe. `npm test` complet : 748 verts, 10 rouges déjà présents avant (tests outils et offres Stripe : `outilsAcces`, paliers, périodicité), sans lien avec ce chantier. Écart de contenu : semaine 2 de Vitesse, « face au sens inverse » (ambigu) devient « dos à la course ». Titres et textes des modèles restent en français (contenu enregistré en base, comme les programmes existants) ; seuls les libellés d'écran sont traduits. Vitesse et appuis : séances en `circuit` (semaines 1-2) puis `fractionne` (semaines 3-4).
- 2026-12-29, Sonnet 5.5 : **bloc 2 fait**. Créés : `src/components/prepphysique/EtapesProgrammes.jsx` (bandeau des 3 étapes, toujours ouvert sous 2 programmes, repliable ensuite, choix gardé dans `localStorage` clé `df_prog_etapes_replie`) et `ListeProgrammesPhysiques.jsx` (en-tête avec « ← Préparation physique », Scanner, Créer ; cartes En cours avec jauge, retards, « Voir le suivi », « Remplir la grille », « Supprimer » ; lien « Archivés (N) » et retour « ← En cours » ; page vide). `GestionPrepPhysique.jsx` : la vue `programmes` appelle le nouveau composant ; un effet charge les séances et cochages des programmes actifs en 2 requêtes groupées (`fetchToutesLignesIn`) seulement sur cette page ; `loadJoueurs` renvoie maintenant la liste ; nouvelle fonction `ouvrirSuiviDe` (ouvre le tableau de suivi directement depuis une carte). Comportement conservé : créer, scanner, supprimer (même confirmation), grille, clôture, suivi, stats, classement. Vérifié : `npm run build` passe, 44 tests verts, lint sans nouvelle erreur (les 3 erreurs restantes dans ce fichier existaient déjà), rendu serveur des 6 cas (en cours, archives, lecture seule, page vide, mobile, anglais) lu à l'écran en texte. Pas encore vu dans un vrai navigateur connecté : à faire par Kevin (liste ci-dessous). Écart : en page vide, le message « Aucun programme / Crée ton premier programme » reste sous les 3 étapes ; la grille des 4 modèles arrive au bloc 3. Décision : le bandeau d'étapes n'apparaît pas dans la liste des archivés.
- 2026-12-29, Sonnet 5.5 : **bloc 3 fait**. Créé `GrilleModelesProgrammes.jsx` (4 cartes : durée, rythme, âge, « en séance », mention, avertissement d'âge selon le nom de l'équipe, bouton « Utiliser ce modèle »). `GestionPrepPhysique.jsx` : `ModalCreerProgramme` accepte un modèle (titre, description, date de départ = lundi suivant, modifiable ; date de fin calculée et durée verrouillées ; aperçu repliable des séances par semaine ; avertissement d'âge ; message d'erreur). Insertion du programme puis des séances ; si les séances échouent, le programme tout juste créé est retiré (pas de programme vide). La grille s'ouvre ensuite. La section « Partir d'un modèle » est sous la liste (En cours, page vide incluse), cachée en archives et en lecture seule. Vérifié : `npm run build` passe, 44 tests verts, rendu texte de la grille lu (4 modèles, alerte U15 sur une équipe U13). Lint : seules les erreurs `set-state-in-effect` déjà présentes. Pas testé dans un navigateur connecté ni contre la vraie base : à faire par Kevin. Aucun commit, aucun push, aucun SQL.
