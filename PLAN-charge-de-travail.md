# PLAN : RPE après un match + outil « Charge de travail »

Écrit le 2026-12-27. Statut : **validé par Kevin le 2026-12-27** (décisions en section G). Bloc 0 : **fait et appliqué en production, vérifié 15/15** (2026-12-27). Bloc 1 : **fait** (calculs + 16 tests). Bloc 2 : **fait côté code** (2026-12-27), parcours en ligne à tester par Kevin. Bloc 3 : **fait côté code** (2026-12-27), à tester par Kevin avec de vraies réponses. Bloc 4 : **fait côté code** (2026-12-27), à tester par Kevin avec de vraies réponses. Bloc 5 : **fait** (2026-12-27), clôture côté Claude ; reste les tests de Kevin (liste en section H) puis commit.

Lancer un bloc : `/bloc N PLAN-charge-de-travail.md` (session neuve par bloc).

---

## A. Constat (lu en production, lecture seule, le 2026-12-27)

### Tables du RPE de séance

| Table | Colonnes utiles | Remarque |
|---|---|---|
| `seances_notes_demandes` | `id`, `entrainement_id` (obligatoire), `educateur_id`, `equipe_id`, `club_categorie_id`, `titre`, `date_seance`, `statut` (ouverte/fermee), `joueurs_cibles` (uuid[] = profils des présents) | **Pas de clé étrangère** vers `entrainements`, **pas d'unicité** sur `entrainement_id` en prod (le fichier d'origine la prévoyait, elle n'existe pas). 5 demandes, 2 éducateurs, du 18/09 au 08/12/2026. |
| `seances_notes_joueurs` | `demande_id`, `joueur_id` (= profil), `rpe` 0 à 10, `charge_travail` 1 à 5 (anciennes réponses, converties ×2 par `rpeDeReponse`), `notion_plaisir`, `mots_cles`, `created_at` | 60 réponses dont 39 avec un vrai RPE. |
| `seances_notes_absences` | `demande_id`, `joueur_id` | « Je n'étais pas à cette séance ». |

Lien demande / séance : `entrainement_id` seulement, posé par `demanderNoteSeance` ([DashboardEducateur.jsx:2560](src/pages/DashboardEducateur.jsx#L2560)). Les cibles sont les joueurs **présents** (appel ou sondage), notifiés par `notifierJoueur` type `seance_note`. Le joueur voit ses demandes ouvertes dans `chargerNotesSeanceEnAttente` ([DashboardJoueur.jsx:654](src/pages/DashboardJoueur.jsx#L654)) et répond avec `NoteSeanceForm`.

### Durée d'un entraînement

- `entrainements.heure_debut` / `heure_fin` existent mais sont **vides sur les 1 059 séances**. `heure` (texte, « 20:00 ») est l'heure de début seulement.
- `plan_detaille.exercices[].duree` (minutes) existe quand la séance a été construite exercice par exercice : c'est la meilleure source.
- Aucune « durée par défaut de l'équipe » n'existe aujourd'hui.

Règle retenue : `heure_fin − heure_debut` si rempli, sinon somme des `duree` du plan, sinon durée par défaut de l'équipe (nouveau réglage), sinon 90 min. Les trois derniers cas sont marqués **estimée**.

### Matchs et minutes

- Table des matchs : `matchs_equipe` (aucune colonne de durée).
- `stats_match` : `match_id` → `matchs_equipe`, `joueur_id` → **`equipe_joueurs.id`** (pas le profil : passage par `equipe_joueurs.joueur_id`), `minutes` (renseigné partout, 0 possible), `a_participe`.
- Durée du match quand les minutes du joueur manquent : la plus grande valeur de `minutes` du match (même méthode que [noteCarteJoueur.js:67](src/lib/noteCarteJoueur.js#L67)), sinon 90 min, marquée **estimée**.

### Ce qui manque pour rattacher une demande à un match

1. Une colonne `match_id` sur `seances_notes_demandes`.
2. `entrainement_id` doit devenir facultatif, avec la règle « séance OU match, jamais les deux, jamais aucun ».
3. Une unicité « une seule demande par match ».
4. Côté code : le chargement éducateur range les demandes par `entrainement_id` ([DashboardEducateur.jsx:2535](src/pages/DashboardEducateur.jsx#L2535)) ; une demande de match (sans séance) s'y mélangerait. Il faudra filtrer.

### Droits de lecture resserrés (bloc 0, appliqué en production)

Les droits de lecture des tables de réponses RPE ont été resserrés avant d'y ajouter les données de match : l'éducateur lit ses propres demandes et réponses, le joueur lit ses demandes ciblées et sa propre réponse, aucun accès sans compte connecté. Détail volontairement retiré de ce fichier (dépôt GitHub public) ; le SQL appliqué fait foi.

Lecteurs existants vérifiés, qui gardent leur accès : l'éducateur (règles propriétaire), le joueur (ses demandes et sa réponse), le club via la fonction `ressenti_collectif_equipe` (moyennes à partir de 3 réponses, inchangée), `parcoursCoach.js` (données de l'éducateur connecté).

---

## B. Schéma SQL proposé (un seul fichier, le plus petit changement possible)

Fichiers du bloc 0 :
- `supabase_charge_travail.sql`
- `supabase_charge_travail_verification.sql`
- `supabase_charge_travail_ANNULATION_NE_PAS_EXECUTER.sql`

Contenu de `supabase_charge_travail.sql`, dans une transaction, précédé des contrôles « ARRÊT » (tables présentes, colonnes attendues, `match_id` pas déjà là, aucune demande en double sur un même entraînement qui casserait quoi que ce soit) :

**1. Resserrer les droits de lecture**
- Remplacer les anciennes règles de lecture trop larges par des règles propriétaire (éducateur) et par joueur concerné.
- Créer `joueur_lit_sa_reponse` (SELECT, `joueur_id = auth.uid()`) et `educateur_lit_reponses` (SELECT, la demande appartient à l'éducateur connecté). Rôle `authenticated` seulement.
- `REVOKE ALL` sur les trois tables pour `anon` ; `authenticated` garde SELECT, INSERT, UPDATE, DELETE (filtrés par les règles).

**2. Demande liée à un match**
- `ALTER TABLE seances_notes_demandes ADD COLUMN match_id uuid REFERENCES matchs_equipe(id) ON DELETE CASCADE`.
- `entrainement_id` : `DROP NOT NULL`.
- Contrainte `CHECK (num_nonnulls(entrainement_id, match_id) = 1)` (séance OU match).
- Index unique partiel sur `match_id` (une demande par match). Rien sur `entrainement_id` : on ne touche pas l'existant.
- Les règles d'écriture des réponses et absences ne changent pas : elles passent par `demande_id`, donc elles marchent pour un match.

**3. Réglages par équipe** : nouvelle table `charge_travail_reglages`
- `educateur_id`, `club_categorie_id` (facultatif), `actif` (vide = décision par la catégorie : actif à partir des U13), `envoi_auto_match` (oui par défaut), `duree_seance_defaut` (30 à 180 min, vide = 90).
- Unicité (éducateur, équipe). RLS : l'éducateur propriétaire seulement. `REVOKE` pour `anon`.

**4. Une fonction de lecture** (`SECURITY DEFINER`, `search_path = ''`, `REVOKE` pour `anon` et `PUBLIC`, `GRANT` à `authenticated`)
- `charge_travail_equipe(p_club_categorie_id uuid, p_depuis date)` : pour les demandes **de l'éducateur connecté** sur cette équipe, une ligne par joueur ciblé : date, type (séance / match), titre, durée, durée estimée oui/non, RPE (ou ancienne note ×2, marquée), mot, statut (répondu / absent / sans réponse). Ne renvoie rien si l'appelant n'est pas le propriétaire.
- Pas de fonction côté joueur (décision Kevin : le joueur ne voit pas sa charge).
- La fonction renvoie des données brutes ; tous les calculs sont faits dans `chargeTravail.js`.

Club : rien de nouveau. Il garde la moyenne collective existante, jamais de chiffres individuels de charge (cohérent avec la règle actuelle « à partir de 3 réponses »).

`supabase_charge_travail_verification.sql` : RLS active et nombre de règles par table, aucune règle `true` restante, droits `anon` à zéro, contrainte et index présents, fonctions en `SECURITY DEFINER` avec `search_path` vide, nombre de demandes et réponses identique avant / après (5 et 60).

---

## C. Calculs : `src/lib/chargeTravail.js` (fichier pur, aucun appel Supabase)

Constantes en haut : `SEUIL_BAS 0.8`, `SEUIL_HAUT 1.3`, `SEUIL_ROUGE 1.5`, `JOURS_AIGU 7`, `JOURS_CHRONIQUE 28`, `SEMAINES_MIN 3`, `TAUX_REPONSE_MIN 0.5`, `DUREE_DEFAUT 90`, `CATEGORIE_MIN_ACTIVATION 'U13'`.

- `chargeSeance(rpe, minutes)` = RPE × minutes (UA). RPE vide → pas de charge (null, pas 0).
- `chargesJournalieres(lignes, jusquAu, nbJours)` : jours sans activité = 0.
- `chargeSemaine` = somme des 7 derniers jours glissants.
- `ratioAiguChronique` = charge 7 jours ÷ (charge 28 jours ÷ 4). Chronique à 0 → null.
- `monotonie` = moyenne journalière ÷ écart-type ; écart-type 0 → null (affiché « – »), jamais de division par zéro. `contrainte` = charge semaine × monotonie.
- `tauxReponse(lignes, 28 jours)` : répondu ÷ demandé ; les absences déclarées sortent du calcul.
- `feu(ratio, historiqueJours, tauxReponse)` : gris « Pas assez de réponses » si moins de 21 jours d'historique ou moins de 50 % de réponses ; sinon bleu < 0,8 « Sous-charge », vert 0,8 à 1,3 « Rythme habituel », orange 1,3 à 1,5 « À surveiller », rouge > 1,5 « Montée trop rapide ».
- `semainesGraphique(lignes, 8)` : charge par semaine + moyenne 4 semaines.
- `trierParPreoccupation(joueurs)` : rouge, orange, gris, bleu, vert, puis ratio décroissant.
- `activeParDefaut(categorie)` : vrai à partir des U13 (garçons et filles), et pour Seniors.

Tests `tests/chargeTravail.test.js` : calcul de charge, semaine sans activité (0, pas d'erreur), ratio avec historique incomplet (gris), chaque couleur de feu y compris les bornes 0,8 / 1,3 / 1,5, monotonie avec écart-type nul, taux de réponse avec absences, tri, activation par catégorie.

---

## D. Écrans

**Emplacement** : dans « Préparation physique » ([GestionPrepPhysique.jsx](src/components/prepphysique/GestionPrepPhysique.jsx)), nouvelle vue `charge` accessible par un bouton en haut de la vue Programmes, à côté de « Tests physiques » (même schéma que l'existant `vue === 'tests'`). Le code va dans de nouveaux fichiers `src/components/prepphysique/ChargeTravailEquipe.jsx`, `ChargeTravailJoueur.jsx`, `GraphiqueCharge.jsx` pour ne pas grossir ce fichier de 1 122 lignes.

**Vue équipe** : semaine affichée et taux de réponse (« 17 / 21 ») ; pastilles « Montée brutale », « À surveiller », « Sans réponse au dernier match » ; tableau trié (feu, nom, charge semaine, ratio, lecture) ; légende des seuils et « Repères indicatifs, pas un avis médical. » À 375 px : une ligne par joueur (feu, nom, ratio, lecture en dessous), pas de tableau.

**Fiche joueur** : 4 chiffres (cette semaine, moyenne 4 semaines, ratio, monotonie) ; graphique 8 semaines en SVG maison (barres + ligne de moyenne, dernière barre à la couleur du feu, 5 dates au maximum) ; dernières réponses (date, séance ou match, durée avec « estimée », RPE, charge, mot).

**Côté joueur** : aucun écran de charge (décision Kevin du 2026-12-27). Le joueur continue seulement de répondre au formulaire RPE, pour une séance ou un match.

**Accès** : la Charge de travail et le RPE de match font partie de l'outil payant « Suivi des joueurs » (`outils.outilActif('suivi_joueurs')`), comme le RPE de séance.

**Partie 1, RPE après un match**
- Bouton « Demander le RPE » sur la fiche du match, cibles = joueurs avec `a_participe` et un compte affilié accepté. Même notification (`seance_note`, titre « Nouveau ressenti de match à donner »).
- `NoteSeanceForm` : si `demande.match_id`, texte « À quel point le match t'a semblé difficile ? » et « Je n'étais pas à ce match ». Rien ne change pour une séance.
- Envoi automatique quand le score est saisi (`score_nous` et `score_eux` remplis, match passé, pas de demande existante), si le réglage de l'équipe le permet.
- Stats Équipe → Séances et `demandesNote` : on écarte les demandes de match pour ne rien mélanger.

Tous les textes passent par `t(clé, lang)` (clés `charge_*`), tutoiement, tokens `useColors`, clair et sombre.

---

## E. Blocs

| Bloc | Contenu | Modèle / effort | Fin du bloc |
|---|---|---|---|
| 0 | 3 fichiers SQL (droits de lecture + `match_id` + réglages + 1 fonction). Test sur base locale si disponible. **Fait côté Claude, SQL à appliquer.** | Opus, `/effort high` | Kevin lance la sauvegarde puis le SQL ; Claude lance la vérification en lecture. |
| 1 | `chargeTravail.js` + tests. **Fait (2026-12-27).** | Sonnet, medium | `npm test` vert, `npm run build` |
| 2 | Partie 1 : bouton match, formulaire adapté, filtre séances, envoi auto. **Fait côté code (2026-12-27), parcours à tester par Kevin.** | Sonnet, high | Parcours test : match → demande → réponse joueur |
| 3 | Vue équipe + réglages par équipe (activé, envoi auto, durée par défaut). **Fait côté code (2026-12-27).** | Sonnet, high | Ordinateur + 375 px, clair + sombre |
| 4 | Fiche joueur + graphique 8 semaines. **Fait côté code (2026-12-27).** | Sonnet, medium | Idem |
| 5 | Traductions, tutoriel court, relecture des textes, clôture. **Fait (2026-12-27).** | Sonnet, medium | Liste de tests pour Kevin |

Avant chaque modification : copie dans `backups/charge-travail-<AAAAMMJJ>/`. Aucun commit, push ni déploiement.

---

## F. Risques

1. **Resserrement des droits** : si un écran que je n'ai pas trouvé lit ces tables sans être l'éducateur ou le joueur concerné, il n'affichera plus rien. J'ai cherché tous les usages dans `src/` (5 fichiers) ; le fichier d'annulation remet les anciennes règles si besoin.
2. **Peu d'historique** : 5 demandes en tout. Pendant les 3 premières semaines d'usage, presque tous les feux seront gris. C'est voulu, et le message l'explique.
3. **Charge sous-estimée** quand un joueur ne répond pas : une séance sans réponse ne compte pas. Le taux de réponse sert de garde-fou (gris sous 50 %).
4. **Durées estimées** : la plupart des séances n'ont pas de durée réelle. Elles seront marquées « estimée » ; le réglage « durée habituelle de séance » améliore le calcul.
5. **Envoi automatique** : une notification à chaque score saisi peut lasser. Réglable par équipe, et une seule demande par match (unicité en base).
6. **Co-éducateurs** : comme aujourd'hui, seul l'éducateur qui a envoyé la demande voit les réponses.

---

## G. Décisions de Kevin (2026-12-27)

1. **Droits de lecture** : resserrés dans le même SQL (bloc 0).
2. **Activation** : active par défaut à partir des U13, désactivée en dessous, modifiable par l'éducateur.
3. **Envoi automatique au score** : activé par défaut pour les équipes où l'outil est actif, désactivable.
4. **Accès payant** : dans l'outil « Suivi des joueurs ».
5. **Côté joueur** : le joueur ne voit rien de la charge, seul l'éducateur.


---

## H. Reste à finir

- Bloc 0 : **terminé** (SQL appliqué, 15 contrôles au vert le 2026-12-27).
- Bloc 2 : **parcours à tester par Kevin** (aucune écriture en production par Claude) : voir le compte rendu du bloc.
- Bloc 2 : le réglage `charge_travail_reglages` est déjà lu par l'envoi automatique (actif, envoi_auto_match) ; sans ligne, valeurs par défaut (actif dès U13, envoi oui). L'écran pour le modifier vient au bloc 3.
- Bloc 2 : le ressenti collectif du club (`ressenti_collectif_equipe`) liste aussi les demandes de match (titre « Match contre … »), avec la règle des 3 réponses. Voulu, rien à changer ; à revoir au bloc 5 si Kevin préfère les séparer.
- Bloc 2 : un renfort venu d'une autre équipe n'est pas sollicité pour le RPE de match (il n'est pas dans l'effectif de l'équipe).
- Bloc 3 : fait. Reste à tester par Kevin en ligne : bouton « Charge de travail » dans Préparation physique, tableau avec de vraies réponses, enregistrement des réglages (l'upsert a été testé avec une base simulée, pas encore contre la vraie table).
- Bloc 3 : lignes non cliquables pour l'instant ; la fiche joueur (4 chiffres + graphique) vient au bloc 4.
- Bloc 3 : un joueur qui rate la réponse du dernier match voit son ratio baisser (charge sous-estimée, risque 3 du plan) ; le garde-fou est le feu gris sous 50 % de réponses.
- Bloc 3 : ESLint signale `setState` dans un effet sur `ChargeTravailEquipe.jsx` (même motif que le reste de `GestionPrepPhysique.jsx`, déjà signalé avant ; le build passe).
- Bloc 4 : fait. Clic sur un joueur (nom du tableau ou carte à 375 px) ouvre sa fiche : 4 chiffres, graphique 8 semaines, 15 dernières réponses. Reste à tester par Kevin avec de vraies réponses (aucune écriture ni lecture réelle faite par Claude).
- Bloc 4 : le ratio et la monotonie s'affichent « – » tant que le feu est gris (même règle que la vue équipe) ; « cette semaine » et « moyenne 4 semaines » restent affichées.
- Bloc 4 : le graphique ne lit que les 60 derniers jours déjà chargés par la vue équipe (8 semaines = 56 jours) ; une semaine sans réponse compte 0, donc une semaine où le joueur n'a pas répondu paraît vide.

- Bloc 5 : fait. Textes `charge_*` : 79 clés, complètes en 6 langues, aucun tiret long, mêmes variables dans toutes les langues, toutes utilisées. Tutoriel `TutorielCharge` (4 étapes) en français seulement, comme tous les tutoriels du kit (aucun n'est traduit). Il s'ouvre seul à la première visite de la vue puis par le bouton « Tutoriel ».
- Avant tout commit : les fichiers `supabase_charge_travail*.sql` portent encore les noms des anciennes règles (surtout `..._ANNULATION_NE_PAS_EXECUTER.sql`, qui les recrée en commentaire). Le dépôt GitHub est public : ne pas committer le fichier d'annulation, et relire les commentaires des deux autres.
- Commit et push : à faire seulement sur ton « ok » (le push sur main déploie en production). L'arbre contient aussi d'autres chantiers non liés (scan-*, PLAN-page-stages, etc.) : ne committer que les fichiers de ce chantier.
- Piste hors périmètre : séparer le ressenti collectif du club entre séances et matchs si tu le souhaites (voir bloc 2).

### Liste de tests pour Kevin (Claude n'a rien écrit en production)

1. Éducateur avec Suivi des joueurs actif : Préparation physique, bouton « Charge de travail ». Le tutoriel s'ouvre seul la première fois, le bouton « Tutoriel » le rouvre.
2. Vue vide ou presque : message « Aucune réponse pour l'instant », feux gris.
3. Match joué avec feuille remplie : menu du match, « Demander le RPE du match ». Un joueur test affilié reçoit la notification « Nouveau ressenti de match à donner ».
4. Compte joueur test : le formulaire dit « match » (question et « Je n'étais pas à ce match »), répondre avec un RPE.
5. Retour éducateur : la réponse apparaît dans la vue Charge de travail (semaine, taux de réponse). Clic sur le joueur : 4 chiffres, graphique 8 semaines, dernière réponse avec « estimée » si la durée l'est.
6. Réglages en bas de la vue : décocher l'équipe, enregistrer, recharger ; régler la durée habituelle (essayer 10, refusé).
7. Saisie d'un score sur un match récent avec l'envoi automatique actif : une seule demande part, pas de doublon.
8. Compte joueur : vérifier qu'il ne voit aucun écran de charge.
9. Téléphone (375 px) : tableau en cartes, fiche joueur lisible, thème clair et sombre.

## I. Journal

- 2026-12-27 · Opus 5.5 · effort high. Bloc 0. Structure relue en production (lecture seule) : 5 demandes, 60 réponses, 5 absences, aucune demande en double, 4 anciennes demandes sans liste de joueurs visés. Écrit `supabase_charge_travail.sql`, `supabase_charge_travail_verification.sql`, `supabase_charge_travail_ANNULATION_NE_PAS_EXECUTER.sql` (bloqué par une première ligne, partie « droits de lecture » laissée en commentaire, refuse de s'appliquer si des demandes de match existent). Testé sur une base Postgres 17 jetable (copie des tables, règles et droits de production) : fichier passé deux fois sans erreur, 14 contrôles sur 15 au vert (le 15e compte les lignes de production, faux en local comme prévu), 51 scénarios conformes (accès sans compte refusé ; joueur non visé sans accès à la demande ; joueur ne lit que sa réponse ; éducateur lit ses réponses, pas celles d'un autre ; une demande par match ; séance OU match ; demande refusée sur le match d'un autre éducateur, à la création comme à la modification ; suppression d'un match qui emporte sa demande ; réglages : doublon refusé, durée hors 30 à 180 refusée, upsert ; durées de la fonction : heures réelles, somme du plan, réglage, 90 par défaut, minutes du joueur, plus grand temps du match, ancienne note ×2 marquée), annulation puis réapplication propres.
  Écarts au plan : une seule fonction (la ligne « 2 fonctions » du tableau était une erreur) ; ajout de deux règles « restrictives » pour que le match visé appartienne à l'éducateur (sinon un autre compte pourrait occuper la place unique d'un match) ; `TRUNCATE`, `REFERENCES`, `TRIGGER` retirés aussi aux comptes connectés ; `minutes = 0` traité comme « non renseigné » (joueur visé = a participé) ; la fonction renvoie aussi prénom et nom ; une réponse prime sur une absence si les deux existent.
- 2026-12-27 · Sonnet 5.5 · effort medium. Bloc 1. Écrit `src/lib/chargeTravail.js` (calculs purs, constantes du plan, plus `historiqueJours` et `syntheseJoueur` pour les écrans) et `tests/chargeTravail.test.js` (16 tests verts : charge, semaine vide, ratio, bornes 0,8 / 1,3 / 1,5, monotonie à écart-type nul, taux avec absences, tri, activation par catégorie). `npm run build` passe. `npm test` : 684 verts, 10 en échec, tous dans les tests d'abonnements / outils / Stripe (déjà en échec avant ce bloc, non touchés ; l'échec persiste avec mes changements retirés). Choix : une ligne `absent` ou `sans_reponse` ne compte pas dans la charge ; durée absente = 90 min ; le RPE converti (ancienne note ×2) arrive déjà converti de la fonction SQL.
- 2026-12-27 · Sonnet 5.5 · effort high. Bloc 2. Prérequis relus en lecture seule : colonne `match_id`, fonction, 15 contrôles de `supabase_charge_travail_verification.sql` tous au vert en production. Sauvegarde `backups/charge-travail-20261227-bloc2/` (DashboardEducateur, DashboardJoueur, NoteSeanceForm).
  Fait : (1) menu « ... » d'un match joué (Résultats) : « Demander le RPE du match » / « Annuler » / « Rouvrir », même passage par l'outil Suivi des joueurs que la séance, masqué si un dirigeant consulte le tableau de bord ; (2) `demanderNoteMatch` : cibles = joueurs affiliés acceptés ayant participé (lus dans `stats_match`), notification `seance_note` « Nouveau ressenti de match à donner », code 23505 repris comme « déjà demandé » sans nouvelle notification ; (3) `NoteSeanceForm` : si `match_id`, question et bouton d'absence adaptés au match, bandeau « Ressenti de match » dans le dashboard joueur ; (4) chargement éducateur : demandes de séance et de match rangées à part (`demandesNote` / `demandesMatch`), `parcoursCoach.js` ne lit que les séances ; (5) envoi automatique `envoyerRpeMatchAuto`, appelé après l'enregistrement du score, après la sauvegarde seule de la feuille de match, et après un match scanné. 12 textes traduits en 6 langues (clés `charge_rpe_match_*`, `charge_form_*`).
  Décision à valider : l'envoi automatique ne part que pour un match des 7 derniers jours (pour qu'une correction sur un vieux match ne relance pas les joueurs). Il se déclenche aussi quand la feuille est remplie après le score (sinon un score saisi avant la feuille n'enverrait jamais rien). Toute erreur de l'envoi automatique est avalée.
  Vérifié : `npm run build` passe ; `npm test` 684 verts et 10 échecs déjà présents (abonnements / outils / Stripe, non touchés) ; colonnes de l'insertion confirmées en production (lecture). Non vérifié : le parcours réel match → demande → réponse joueur (écritures en production réservées à Kevin).
- 2026-12-27 · Sonnet 5.5 · effort high. Bloc 3. Sauvegarde `backups/charge-travail-20261227-bloc3/` (GestionPrepPhysique, DashboardEducateur, translations). Fait : `src/components/prepphysique/ChargeTravailEquipe.jsx` (vue équipe : semaine, réponses sur 28 jours « 86 / 90 », pastilles Montée brutale / À surveiller / Sans réponse au dernier match, tableau trié par préoccupation, version cartes à 375 px, légende des seuils, mention « Repères indicatifs, pas un avis médical », réglages : activer, envoi auto du RPE de match, durée habituelle de séance 30 à 180) ; bouton « Charge de travail » à côté de « Tests physiques » (visible seulement si l'outil Suivi des joueurs est actif, hors consultation d'un dirigeant) ; 41 textes `charge_*` en 6 langues. Lecture par `rpc('charge_travail_equipe')` sur 60 jours ; réglages par upsert `(educateur_id, club_categorie_id)`. Choix : le ratio d'un joueur au feu gris s'affiche « – » (un ratio sur trop peu de réponses induirait en erreur) ; « actif » est enregistré vide quand il égale la règle par défaut de la catégorie ; la couleur n'est jamais seule (libellé + marqueur).
  Vérifié : banc d'essai jetable (fausses données, aucune écriture en production) rendu dans Chrome headless : ordinateur 1100 px et téléphone 375 px, thèmes sombre et clair, cas vide, cas équipe désactivée, allemand ; enregistrement (équipe U17 décochée donne actif faux, U11 cochée donne actif vrai, durée 10 refusée avec message) ; `npm run build` passe ; `npm test` 684 verts, 10 échecs déjà présents (abonnements / outils / Stripe). Non vérifié : lecture réelle avec les vraies tables (5 demandes seulement en production, aucune écriture par Claude).
- 2026-12-27 · Sonnet 5.5 · effort medium. Bloc 4. Sauvegarde `backups/charge-travail-20261227-bloc4/` (ChargeTravailEquipe, translations). Fait : `GraphiqueCharge.jsx` (SVG maison : 8 barres, ligne de moyenne 4 semaines, dernière barre à la couleur du feu avec sa valeur écrite, 4 dates, légende, texte alternatif), `ChargeTravailJoueur.jsx` (feu + taux de réponse, 4 chiffres avec les cartes de chiffre du kit, graphique, 15 dernières réponses : date, séance ou match, durée avec « estimée », RPE avec « ancienne note × 2 », charge, mots ; absent et sans réponse écrits en toutes lettres ; tableau sur ordinateur, cartes à 375 px) ; `ChargeTravailEquipe.jsx` : nom cliquable (bouton) dans le tableau, carte entière cliquable sur téléphone, retour à l'équipe. 26 textes `charge_fiche_*` et voisins en 6 langues.
  Vérifié : banc d'essai jetable (fausses données, aucune écriture en production) rendu dans Chrome headless : ordinateur 1100 px et téléphone 375 px (cadre de 375 px exactement, la fenêtre headless ne descend pas sous 500), thèmes sombre et clair, joueur au feu rouge et joueur au feu gris avec « sans réponse » ; premier rendu mobile débordait (colonnes de la grille), corrigé par `minmax(0, 1fr)`. `npm run build` passe ; `npm test` 684 verts, 10 échecs déjà présents (abonnements / outils / Stripe) ; `chargeTravail.test.js` 16 verts ; ESLint : la seule alerte est le `setState` dans un effet déjà signalé au bloc 3. Non vérifié : lecture réelle avec les vraies tables.
- 2026-12-27 · Sonnet 5.5 · effort medium. Bloc 5. Sauvegarde `backups/charge-travail-20261227-bloc5/` (ChargeTravailEquipe, TutorielsEducateur, translations, plan). Relecture des 79 textes `charge_*` par script : 6 langues complètes, variables identiques, pas de tiret long, pas de clé orpheline ni manquante (les « charge_ » vus ailleurs sont des champs sans rapport : planification annuelle, prise en charge). Ajout de `TutorielCharge` (4 étapes avec maquettes, mêmes libellés que l'écran), bouton « Tutoriel » et ouverture à la première visite dans `ChargeTravailEquipe` (prop `educateurId` passée par `GestionPrepPhysique`). Section A du plan nettoyée du détail des anciennes règles (dépôt public). Banc d'essai jetable (supprimé) : rendu du tutoriel en Chrome headless à 700 px et 500 px, sombre. Non rendu : thème clair du tutoriel (composants du kit déjà utilisés par les autres tutoriels). `npm run build` passe ; `npm test` 684 verts, 10 échecs déjà présents (abonnements / outils / Stripe) ; `chargeTravail.test.js` 16 verts ; ESLint : seule alerte, le `setState` dans un effet déjà signalé. Écart au plan : tutoriel non traduit (convention des tutoriels existants). Aucun commit, push ni déploiement.
