# PLAN : accueil de Préparation physique, RPE regroupé, comptage des réponses

Écrit le 2026-12-27 (étape A et B faites, lecture seule). Statut : **validé par Kevin le 2026-12-27 (« ok » : décisions H prises comme recommandées)**. Étape 1 (accueil 3 blocs) : **faite**. Étape 2 (RPE déplacé) : **faite**. Étape 3 (résumé dans la séance) : **faite**. Étape 4 : **faite** (plan terminé côté code, reste les tests de Kevin et le « ok » pour commit et push) (le comptage de l'étape 4 est déjà en place, reste l'infobulle « ≈ »). Sauvegardes dans `backups/prepa-accueil-20261227/`.

Prérequis vérifié : l'outil « Charge de travail » (PLAN-charge-de-travail.md) est codé, commité et en production (1fcc9b5, blocs 0 à 5).

---

## A. Ce que j'ai lu

| Sujet | Où | Constat |
|---|---|---|
| Accueil actuel | [GestionPrepPhysique.jsx:588](src/components/prepphysique/GestionPrepPhysique.jsx#L588) (`vue === 'programmes'`) | Titre + 4 boutons (Tests physiques, Charge de travail, Scanner un programme, + Nouveau programme), onglets En cours / Archivées, puis la liste. Les autres vues : `charge` (745), `tests` (749), `detail` (895), `suivi`, `stats`, `classement`. Les tests physiques ne sont chargés qu'à l'ouverture de la vue Tests (`ouvrirTests`). |
| Écran « Ressenti RPE » | [DashboardEducateur.jsx:8968](src/pages/DashboardEducateur.jsx#L8968), `statsSubTab === 'notes'` dans Mon équipe → Stats équipe | Tout le code est écrit en dur dans ce fichier de 13 000 lignes (légende, cartes par séance, tableau joueur / thème / RPE / plaisir / ressenti, version téléphone). Libellé de l'onglet : clé `stats_tab_notes`. |
| Chargement des réponses | [DashboardEducateur.jsx:2545-2560](src/pages/DashboardEducateur.jsx#L2545) (dans `chargerEntrainements`) | Lit `seances_notes_demandes` (toutes les équipes de l'éducateur), puis `seances_notes_joueurs` et `seances_notes_absences`. Alimente `demandesNote`, `reponsesNote`, `absencesNote`. `demandesNote` sert aussi au menu « Demander le RPE » des séances. |
| Charge de travail | `ChargeTravailEquipe.jsx` (lit la fonction SQL `charge_travail_equipe`), `ChargeTravailJoueur.jsx`, `GraphiqueCharge.jsx`, `src/lib/chargeTravail.js` | La fonction SQL renvoie une ligne par joueur et par séance / match, avec RPE et durée, mais **pas le plaisir ni les absences déclarées** : elle ne remplace pas l'écran « Ressenti ». |
| Liens vers l'onglet Ressenti | Recherche dans tout `src/` | **Aucun lien ni notification n'ouvre `stats` → `notes`** (aucun `setStatsSubTab('notes')`). Le seul accès est le clic sur l'onglet. La redirection demandée sera donc une garde de sécurité (si l'état vaut `notes`, on ouvre Charge de travail → Par séance), pas un lien existant à réparer. |
| Textes à mettre à jour | `stats_tab_notes` (6 langues), tutoriel Séance ([TutorielsEducateur.jsx:350](src/components/tutoriels/TutorielsEducateur.jsx#L350) dit « Mon équipe → Stats équipe → Ressenti RPE »), tutoriel Charge de travail, commentaire de `lib/rpe.js` et de `ongletsStatsOk` | À corriger à l'étape 2. |
| Côté club | `RessentiCollectifEquipe.jsx` (DashboardClub) | Écran séparé (moyennes à partir de 3 réponses). **Non touché.** |
| Tests existants | `tests/outilsAcces.test.js` | Utilise la constante `ONGLETS_STATS` (qui contient `notes`) : les tests suivent la constante, ils restent cohérents si on retire `notes` de la constante. 10 échecs déjà présents avant ce chantier, non liés. |

---

## B. Anomalie « 23 réponses / 21 » : cause trouvée (lecture seule en production)

Séance du vendredi 18 septembre 2026, équipe U18 A.

**Ce n'est pas un doublon.**
- 23 réponses venant de 23 joueurs différents ; aucune réponse en double sur toute la base (0), aucun joueur à la fois « répondu » et « absent » (0).
- La base l'interdit déjà : index unique sur (demande, joueur) pour les réponses comme pour les absences.

**La vraie cause : le dénominateur.**
- L'écran écrit `réponses / (joueurs_cibles ou effectif d'aujourd'hui)` ([DashboardEducateur.jsx:9083](src/pages/DashboardEducateur.jsx#L9083)).
- Cette demande est une des 4 anciennes demandes **sans liste de joueurs visés** : l'écran bascule donc sur l'effectif **d'aujourd'hui** de l'équipe active, soit 21 joueurs.
- Sur les 23 joueurs qui ont répondu le 18/09, **21 sont dans l'effectif actuel et 2 sont aujourd'hui dans une autre équipe** (aucun n'a disparu de la base). Ils ont donc bien répondu, mais ils ne comptent plus dans « 21 ».
- Précision : l'effectif d'aujourd'hui compte 21 joueurs côté éducateur et 22 lignes côté équipe (une ligne rattachée à un autre éducateur) : autre source de décalage possible, à ne pas confondre avec l'anomalie.

**Correctif proposé (code, aucune écriture en base)**
1. Dénominateur = la liste `joueurs_cibles` figée au moment de la demande. S'il n'y en a pas (anciennes demandes), **on n'invente pas de total** : on affiche « 23 réponses » sans « / N ». On ne retombe plus jamais sur l'effectif du jour.
2. Garde-fou de lecture : au plus une réponse par joueur (la plus récente), au plus une absence par joueur ; une réponse prime sur une absence (même règle que la fonction SQL de la charge). Aujourd'hui sans effet (la base l'interdit déjà), mais l'écran ne dépend plus de cette garantie.
3. Si jamais les réponses dépassent le total connu, on n'affiche pas un total plus petit que le nombre de réponses (« 23 réponses »).
4. Ces règles vivent dans une fonction pure testée (voir D), utilisée par l'écran Par séance et par le résumé dans la séance.

**Fichier SQL : aucun nécessaire.** Tu demandais un SQL de lecture « si des doublons existent » : il n'y en a pas, donc je n'écris ni SQL de contrôle ni correctif de données. Rien ne sera supprimé ni modifié en base.

**Le symbole « ≈ »**
Il marque un RPE **converti** : avant le passage au RPE, les joueurs notaient la « charge de travail » de 1 à 5. Ces anciennes réponses sont multipliées par 2 pour être placées sur l'échelle de 0 à 10 : c'est donc une estimation, pas un vrai RPE. Sur une moyenne de séance, « ≈ » apparaît dès qu'**au moins une** des réponses est convertie. Aujourd'hui il n'est expliqué que dans une infobulle de la jauge d'un joueur (invisible sur téléphone) et dans la légende repliable.
Correctif : une infobulle accessible (touche ou clic, pas seulement le survol) sur chaque « ≈ », avec le texte : « Moyenne qui contient au moins une ancienne réponse (charge de travail sur 5), convertie sur 10 : valeur estimée. »

---

## C. Nouvelle organisation de Préparation physique

```
Préparation physique (accueil : 3 blocs)
├── Programmes physiques  → liste actuelle (En cours / Archivées) → détail, suivi, stats, classement (inchangés)
├── Tests physiques       → vue actuelle (inchangée)
└── Charge de travail     → barre segmentée
        ├── Par joueur    → vue actuelle (feux, fiche joueur, réglages)
        └── Par séance    → écran « Ressenti RPE » déplacé (séances ET matchs)
```

États de vue : `accueil` (nouveau, vue par défaut), `programmes`, `tests`, `charge`, `detail`, `suivi`, `stats`, `classement`. Un bouton « Retour » ramène toujours à `accueil` depuis `programmes`, `tests` et `charge`. Les vues `detail`, `suivi`, `stats`, `classement` gardent leur retour actuel (vers le programme, puis vers la liste).

**Les 3 blocs** (cliquables en entier, côte à côte à partir de 900 px, empilés en dessous ; tokens `useSt` / `useColors` du fichier, clair et sombre) :

| Bloc | Phrase | Chiffre clé (source) | Boutons |
|---|---|---|---|
| Programmes physiques | « Les programmes de préparation de tes joueurs. » | « N en cours · N archivés » : `programmes` déjà chargé au montage (aucune requête en plus) | « Créer un programme », lien « Scanner un programme » |
| Tests physiques | « Mesure et suis les qualités physiques de tes joueurs. » | « Dernier test le JJ/MM · N joueurs testés » ou « Aucun test pour l'instant » : **une** lecture légère de `tests_physiques` au montage (la même qu'aujourd'hui, déplacée plus tôt ; partagée avec la vue Tests, pas relue) | « Faire un test » |
| Charge de travail | « Repère les joueurs en surcharge ou en sous-charge. » | « X en rouge · Y à surveiller · réponses RPE Z % » sur la semaine en cours ; « Pas encore assez de réponses » sinon : **un seul appel** à `charge_travail_equipe`, partagé avec la vue Par joueur (chargement remonté dans un petit hook, pas de second appel à l'ouverture) | « Voir l'équipe » |

Les boutons « Créer un programme » / « Scanner un programme » à l'intérieur du bloc ne déclenchent pas aussi l'ouverture du bloc (arrêt de la propagation du clic).

**Mode lecture** (dirigeant délégué) : le bandeau « mode lecture » reste, « Créer » et « Scanner » restent masqués, comme aujourd'hui.
**Équipe sans accès Suivi des joueurs** : le bloc Charge de travail est affiché **grisé** avec « Inclus dans l'outil Suivi des joueurs » (aujourd'hui le bouton disparaît). À valider (décision 3).

## D. Un seul endroit pour le RPE

1. **Nouveau fichier `src/lib/ressentiRpe.js`** (le seul endroit qui lit et calcule le ressenti d'une séance) :
   - `chargerRessentiRpe(supabase, educateurId)` : lit demandes (séances seulement, `match_id` vide), réponses, absences ; une seule requête par table, avec la pagination existante.
   - `dedoublonnerReponses`, `resumeDemande(demande, reponses, absences)` → nombre de réponses, absents déclarés, total visé (ou `null`), RPE moyen avec « estimé » si une réponse est convertie, plaisir moyen, thèmes retenus (jusqu'à 3, les plus cités), répartition du ressenti.
   - Tests `tests/ressentiRpe.test.js` : 23 réponses / demande sans liste (pas de « / N »), liste de 21 visés, doublon (la plus récente gagne), réponse et absence du même joueur, moyenne avec ancienne réponse (≈), thèmes vides.
2. `DashboardEducateur.jsx` : le bloc de lecture inline (lignes 2545-2560) appelle `chargerRessentiRpe` ; `demandesNote` reste alimenté (menu « Demander le RPE » inchangé) ; les trois états `demandesNote`, `reponsesNote`, `absencesNote` sont passés en props à `GestionPrepPhysique` (pas de seconde lecture). Le bloc d'affichage (≈ 200 lignes) est **supprimé** de ce fichier.
3. **Nouveau composant `src/components/prepphysique/RessentiParSeance.jsx`** : le code d'affichage déplacé tel quel (légende, cartes par séance dépliables, tableau, version téléphone), recâblé sur `resumeDemande`. Seules différences voulues : total corrigé (B), infobulle « ≈ », filtre par équipe (décision 2), clés de traduction au lieu de textes en dur pour les libellés nouveaux.
4. **Barre segmentée** « Par joueur / Par séance » en haut de la vue Charge de travail, mémorisée pendant la session. Le titre de la vue reste « Charge de travail ».
5. **Retrait de l'onglet « Ressenti RPE »** de Stats équipe : sortie de la liste des onglets, retrait de `notes` de `ONGLETS_STATS` ([outilsAcces.js:12](src/lib/outilsAcces.js#L12)), commentaire du « Discipline » corrigé. **Garde de redirection** : si l'état d'onglet vaut `notes`, le tableau de bord ouvre Préparation physique → Charge de travail → Par séance.
6. **Lien profond** : `GestionPrepPhysique` reçoit une prop `ouverture` (`{ vue: 'charge', mode: 'seance', demandeId }`) lue au montage et à chaque changement ; elle sert à la redirection (5) et au lien « Voir le détail » (7). Le dashboard sait déjà changer de section (`setActiveSection('prep_physique')`).
7. **Résumé dans la séance ouverte** ([DashboardEducateur.jsx:11000](src/pages/DashboardEducateur.jsx#L11000), zone « Séance ouverte », sous la fiche et l'appel) : petite carte visible seulement si une demande existe pour cette séance : RPE moyen (avec ≈ si besoin), plaisir moyen, « 17 réponses / 21 présents » (ou « 17 réponses » si le total est inconnu), jusqu'à 3 thèmes retenus, lien « Voir le détail » qui ouvre Charge de travail → Par séance sur cette séance. Sans demande : rien (le bouton « Demander le RPE » du menu reste le point d'entrée).
8. **Textes** : nouvelles clés `prepa_*` et `charge_vue_*` en 6 langues (tutoiement) ; `stats_tab_notes` retirée si plus utilisée ; tutoriel Séance (ligne 350) et tutoriel Charge de travail mis à jour (« Préparation physique → Charge de travail → Par séance »).

**Par séance et les matchs** : le plan demande « séances et matchs » dans la liste. Aujourd'hui l'écran ne montre que les séances (les demandes de match sont écartées depuis le bloc 2 de la charge). Je propose de les afficher aussi dans Par séance, marquées « Match », avec le même tableau. À valider (décision 4).

## E. Fichiers touchés

| Fichier | Nature |
|---|---|
| `src/components/prepphysique/GestionPrepPhysique.jsx` | Vue `accueil`, retours, chargement des tests au montage, prop `ouverture`, branchement Par séance |
| `src/components/prepphysique/AccueilPrepPhysique.jsx` (nouveau) | Les 3 blocs |
| `src/components/prepphysique/ChargeTravailEquipe.jsx` | Barre segmentée, chargement remonté (hook partagé avec l'accueil), bouton retour vers l'accueil |
| `src/components/prepphysique/RessentiParSeance.jsx` (nouveau) | Écran déplacé |
| `src/lib/ressentiRpe.js` (nouveau) + `tests/ressentiRpe.test.js` | Lecture et calculs partagés |
| `src/lib/outilsAcces.js` | `notes` retiré de `ONGLETS_STATS` |
| `src/pages/DashboardEducateur.jsx` | Lecture via la fonction partagée, suppression de l'onglet et de son bloc, résumé dans la séance, garde de redirection, props vers Préparation physique |
| `src/lib/translations.js`, `src/components/tutoriels/TutorielsEducateur.jsx`, `src/lib/rpe.js` (commentaire) | Textes |

Aucun SQL. Aucune migration. Aucun commit, push ni déploiement sans ton « ok ».

## F. Étapes d'exécution (après ton « ok ») et vérifications

1. Accueil à 3 blocs + retours. `npm run build`. À tester sur `npm run dev` : Préparation physique s'ouvre sur 3 blocs ; chaque bloc ouvre sa partie ; « Retour » ramène à l'accueil ; création et scan de programme toujours possibles ; téléphone 375 px ; clair et sombre.
2. `ressentiRpe.js` + tests, déplacement du RPE, barre segmentée, retrait de l'onglet, redirections. `npm run build` + `npm test`. À tester : Mon équipe → Stats équipe n'a plus « Ressenti RPE » ; Charge de travail → Par séance montre les mêmes séances, moyennes, absents et tableau qu'avant.
3. Résumé dans la séance et lien « Voir le détail ». À tester : ouvrir une séance avec demande, cliquer le lien.
4. Correctif de comptage et infobulle « ≈ ». À tester : séance du 18/09 → « 23 réponses » sans « / 21 » ; une séance récente avec liste de visés → « N réponses / total ».
Sauvegarde dans `backups/prepa-accueil-<AAAAMMJJ>/` avant chaque fichier modifié. Mise à jour de ce plan (journal) à chaque étape.

## G. Risques

1. **Deux outils payants différents.** « Préparation physique » et « Suivi des joueurs » sont deux outils distincts (catalogue). Un compte au nouveau modèle qui a Suivi sans Préparation physique perdrait l'accès à ses réponses RPE, qui étaient dans Stats équipe. Les comptes de l'ancien modèle ont tout ouvert : non concernés. De même, un dirigeant délégué qui a la permission « stats » sans « prep_physique ».
2. **Fichier de 13 000 lignes** : la suppression de l'onglet doit rester ciblée ; la sauvegarde et le build à chaque étape.
3. **Équipes multiples** : le filtre par équipe peut masquer d'anciennes demandes sans équipe renseignée ; je garde celles sans équipe visibles pour l'éducateur à équipe unique (même règle que les programmes).
4. **Chiffre Charge de l'accueil** : il appelle la fonction SQL au chargement de la page, même si l'éducateur n'ouvre pas le bloc (un seul appel, partagé).

## H. Décisions de Kevin (2026-12-27 : « ok » = toutes les recommandations retenues)

1. **Accès (le point le plus important).** Que faire pour un éducateur qui a « Suivi des joueurs » mais pas « Préparation physique » ? **Recommandation** : déplacer comme demandé, et pour ces comptes ajouter dans Mon équipe → Stats équipe un petit encart « Le ressenti RPE est maintenant dans Préparation physique » avec le bouton d'achat de l'outil, plutôt que de laisser un trou. Alternative : laisser Par séance accessible depuis le résumé dans la séance même sans l'outil Préparation physique (plus simple pour l'éducateur, mais l'écran vit alors dans un outil qu'il n'a pas).
2. **Équipe** : Par séance filtré sur l'équipe active (recommandé, cohérent avec Charge de travail) ou toutes les équipes de l'éducateur comme aujourd'hui ?
3. **Équipe sans Suivi des joueurs** : bloc Charge de travail grisé avec explication (recommandé) ou masqué comme aujourd'hui ?
4. **Matchs dans Par séance** : oui, marqués « Match » (recommandé) ou séances seulement ?
5. **Dénominateur des anciennes demandes** : pas de total plutôt qu'un total faux (recommandé), ou recalculer le total d'après l'appel de la séance (présents) : plus précis mais plus long et risqué pour 4 anciennes demandes seulement.

## I. Journal

- 2026-12-27 · Sonnet 5.5 · effort medium. Étapes A et B : lecture du code, lecture seule de la production (une demande, 23 réponses, 23 joueurs distincts, 0 doublon, 2 joueurs passés dans une autre équipe, 4 demandes sans liste de joueurs visés). Plan écrit. Aucun fichier de code modifié. En attente du « ok ».
- 2026-12-27 · Sonnet 5.5 · effort medium. « ok » de Kevin : les 5 décisions retenues comme recommandées (encart Stats équipe pour les comptes Suivi sans Préparation physique ; Par séance filtré sur l'équipe active ; bloc Charge grisé sans Suivi ; matchs affichés dans Par séance ; pas de total pour les anciennes demandes). Sauvegarde `backups/prepa-accueil-20261227/` (GestionPrepPhysique, ChargeTravailEquipe, DashboardEducateur, outilsAcces, translations, TutorielsEducateur).
  **Étape 1 faite.** Nouveaux : `AccueilPrepPhysique.jsx` (3 blocs, chiffres clés, bloc Charge grisé « Inclus dans l'outil Suivi des joueurs » sans l'outil), `useChargeEquipe.js` (lecture unique de `charge_travail_equipe`, partagée entre l'accueil et la vue Charge). `chargeTravail.js` : `analyserEquipe` (analyse d'équipe sortie de l'écran, +2 tests, 18 verts). `GestionPrepPhysique.jsx` : vue `accueil` par défaut, liste des programmes avec bouton Retour (Scanner et Créer gardés), retours Tests et Charge vers l'accueil, tests chargés au montage (chiffre clé), fenêtres de création et de scan communes à l'accueil et à la liste. `ChargeTravailEquipe.jsx` : reçoit les lignes par la prop `donnees` (plus d'appel propre ; recharge après un changement de durée habituelle). 18 textes `prepa_*` en 6 langues.
  Vérifié : `npm run build` passe ; `npm test` 686 verts, 10 échecs déjà présents (abonnements / outils / Stripe) ; rendu Chrome headless d'un banc d'essai jetable (supprimé) : ordinateur 1200 px, 500 px, cas « outil absent » ; thème sombre seulement. ESLint : motif `setState` dans un effet déjà présent dans ce fichier. Non vérifié : parcours réel dans l'application (création et scan de programme depuis l'accueil, lecture avec vraies données).
  **À tester par Kevin (`npm run dev`)** : Préparation physique s'ouvre sur 3 blocs ; clic sur chaque bloc ouvre sa partie ; « Retour » ramène à l'accueil depuis Programmes, Tests et Charge ; « Créer un programme » et « Scanner un programme » marchent depuis l'accueil et dans la liste ; chiffres clés plausibles (programmes, dernier test, charge) ; téléphone 375 px ; clair et sombre.
- 2026-12-27 · Sonnet 5.5 · effort medium. **Étape 2 faite.** Sauvegardes dans `backups/prepa-accueil-20261227/etape2/`.
  Nouveaux : `src/lib/ressentiRpe.js` (lecture `chargerRessentiRpe`, `dedoublonnerReponses`, `dedoublonnerAbsences`, `resumeDemande`, `themesRetenus`, `niveauRessenti`, `libelleReponses`) + `tests/ressentiRpe.test.js` (9 tests : 23 réponses sans liste = « 23 réponses », liste de 21, total jamais inférieur aux réponses, doublon, réponse + absence, ≈, thèmes, ressenti) ; `RessentiParSeance.jsx` (écran déplacé, séances ET matchs, étiquette « Match », filtre équipe active, une demande sans équipe reste visible à équipe unique).
  Modifiés : `ChargeTravailEquipe.jsx` (barre « Par joueur / Par séance » en haut, Par joueur inchangé) ; `GestionPrepPhysique.jsx` (props `ressenti` et `ouverture`, mode mémorisé en sessionStorage, lien profond `{ vue:'charge', mode:'seance', demandeId }` honoré seulement avec l'outil Suivi) ; `DashboardEducateur.jsx` (lecture via `chargerRessentiRpe`, onglet et bloc d'affichage supprimés : -221 lignes, garde de redirection `notes` vers Charge de travail > Par séance, `ouvrirRessentiSeance(demandeId)` prêt pour l'étape 3, ouverture oubliée en quittant la section, encart « Le ressenti RPE est maintenant dans Préparation physique » + bouton d'achat pour les comptes Suivi sans Préparation physique) ; `outilsAcces.js` (`notes` retiré de `ONGLETS_STATS`) ; textes : tutoriel Séance et tutoriel Charge mis à jour, 8 clés ajoutées en 6 langues, `stats_tab_notes` retirée.
  Écart au plan : la lecture des demandes reste dans le dashboard (elle sert aussi aux menus « Demander le RPE » et à la liste des matchs) ; `chargerRessentiRpe` lit les réponses et absences d'après ces demandes (une requête par table, paginée), et non les demandes elles-mêmes.
  Effet de bord voulu : le comptage corrigé (étape 4) est déjà actif dans Par séance, puisque l'écran utilise `resumeDemande`. Reste pour l'étape 4 : l'infobulle accessible sur « ≈ » (aujourd'hui seulement `title` sur la jauge d'un joueur et la légende).
  Vérifié : `npm run build` passe ; `npm test` 695 verts, 10 échecs identiques à avant (abonnements / outils / Stripe) ; ESLint : aucune variable inutilisée ajoutée ; rendu serveur de `RessentiParSeance` (ordinateur et téléphone) avec jeu d'essai : séance, match, autre équipe masquée, « 2 réponses / 3 », ≈, absents déclarés présents (banc d'essai jetable, hors du projet). Non vérifié : parcours réel dans l'application avec les vraies données.
  **Point d'attention** : un dirigeant délégué (permission « stats » sans accès Préparation physique) ou un compte Suivi sans Préparation physique ne voit plus le ressenti ; le second a l'encart d'explication, le premier non (risque 1 du plan).
  **À tester par Kevin (`npm run dev`)** : Mon équipe → Stats équipe n'a plus l'onglet « Ressenti RPE » (comptes Suivi + Préparation physique) ; Préparation physique → Charge de travail → « Par séance » montre les mêmes séances, moyennes, absents et tableau qu'avant, plus les matchs étiquetés ; « Par joueur » inchangé ; changement d'équipe active = liste filtrée ; la séance du 18/09 (U18 A) affiche « 23 réponses » sans « / 21 » ; téléphone 375 px ; clair et sombre.
- 2026-12-27 · Sonnet 5.5 · effort medium. **Étape 3 faite.** Dans la séance ouverte (Entraînements), sous la fiche et l'appel : carte « Ressenti des joueurs » visible seulement si une demande existe pour la séance : RPE moyen (≈ si une réponse convertie), plaisir moyen, « N réponses / total présents » (sans total si la demande n'a pas de liste), mention « demande fermée », jusqu'à 3 thèmes retenus, bouton « Voir le détail ». Le bouton n'apparaît qu'avec les outils Suivi des joueurs et Préparation physique (pas pour un dirigeant délégué) ; il ouvre Charge de travail > Par séance, dépliée et amenée à l'écran sur cette demande. Calculs via `resumeDemande`. 9 clés en 6 langues. Vérifié : build OK, 695 tests verts (mêmes 10 échecs qu'avant). Non vérifié : parcours réel à l'écran.
  **À tester par Kevin** : Entraînements, ouvrir une séance avec demande RPE, la carte s'affiche avec les bons chiffres ; « Voir le détail » ouvre la bonne séance dans Par séance ; une séance sans demande n'a pas de carte.
- 2026-12-27 · Sonnet 5.5 · effort medium. **Étape 4 faite** (le comptage était déjà corrigé à l'étape 2). Explication du « ≈ » : note visible dans la carte dépliée de Par séance (lisible au toucher et au lecteur d'écran), `title` sur le chiffre moyen, `aria-label` sur la jauge d'une réponse convertie, même note dans le résumé de la séance. Texte : « Moyenne qui contient au moins une ancienne réponse (charge de travail sur 5), convertie sur 10 : valeur estimée. » (6 langues). Build OK, 695 tests verts (mêmes 10 échecs). Aucun commit ni push.
  **À tester par Kevin** : une séance dont au moins une réponse est ancienne affiche « ≈ » et la note sous l'en-tête une fois dépliée ; une séance récente sans ancienne réponse n'a ni « ≈ » ni note ; séance du 18/09 : « 23 réponses » sans « / 21 ».
