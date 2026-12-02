# PLAN : Affiche de composition (causerie)
Date : 2026-12-02 · Brief : BRIEF-affiche-compo.md
Depuis la causerie d'avant-match, l'éducateur télécharge une affiche PNG verticale (1080 x 1920) de sa composition, aux couleurs du club.
Même composition qu'aujourd'hui, nouveau visuel ; l'écran, la présentation et le PDF existants ne changent pas.

## Décisions prises au plan (2026-12-02)
- Logo de compétition rangé **par équipe** : un logo « championnat » et un logo « coupe » facultatif, envoyés une fois. L'affiche prend celui du championnat pour un match de championnat, celui de la coupe pour une coupe ; amical et tournoi : pas de logo, zone omise.
- Format : **story seule** d'abord. Le carré 1080 x 1080 est le bloc 7, optionnel.
- Infos en plus du titre et de l'adversaire : **date et heure** du match, **capitaine marqué** d'un « C » sur son cadre. Pas de mention domicile / extérieur.
- Repères code : la causerie est dans la table `causeries` (champs `date_match`, `heure_match`, `type_match`, `formation`, `titulaires`, `remplacants`, `capitaine` dans chaque joueur). Positions des joueurs : `FORMATIONS` exporté par [CompositionTerrain.jsx](src/components/CompositionTerrain.jsx). Couleurs lisibles : `texteSur` dans `src/lib/identite`. Export image : html2canvas, déjà utilisé avec `useCORS: true` dans la présentation.

## Ce que je dois fournir
| Élément | Pourquoi | Où le trouver | Nécessaire avant |
|---|---|---|---|
| Le modèle d'affiche (image) déjà montré | Guider le visuel du bloc 1 | Le poser à la racine du projet sous le nom `modele-affiche.png` (ou dire où il est) | Bloc 1 |
| Un vrai logo de championnat et un de coupe (PNG) | Tester le bloc 5 | Site du district ou de la ligue | Bloc 5 |
| Ton « ok » sur le SQL | La base de production change | Après lecture du bloc 4 | Bloc 4 |

## Manipulations à faire moi-même
1. Avant le bloc 1 : déposer `modele-affiche.png` à la racine de `~/digital-football`.
2. Bloc 4, avant le SQL : lancer la sauvegarde `~/Sauvegardes-DigitalFootball/sauvegarder.sh`.
3. Bloc 4 : coller le fichier SQL indiqué dans Supabase (SQL Editor) et l'exécuter, seulement après avoir lu l'explication.
4. Blocs 2, 3, 5 et 6 : tester en local avec le compte éducateur de test `testfinal@gmail.com` (équipe U13 C), sur une causerie qui a une composition remplie.
5. Bloc 6 : donner ton « ok » avant le push (un push sur main part en production sur Vercel).

## Répartition suggérée
Je ne vois pas ta barre « 5h » d'ici : regarde-la avant chaque bloc et ne commence pas un bloc au-dessus de 70 %.
- Jour 1 : blocs 0 et 1 (le visuel apparaît déjà à l'écran).
- Jour 2 : blocs 2 et 3 (téléchargement + cas difficiles). À ce stade l'outil est utilisable sans logo de compétition.
- Jour 3 : blocs 4 et 5 (logos de compétition, avec SQL).
- Jour 4 : bloc 6 (vérification finale et mise en ligne), bloc 7 si tu veux le carré.
Rappel : `/clear` et une session neuve par bloc.

## Blocs

### Bloc 0 : Mise en place et vérifications
- Statut : fait
- Objectif : partir d'un état propre et lever les inconnues techniques avant de dessiner.
- Résultat testable : un court compte rendu dans le journal de ce bloc, avec les réponses aux 4 points ci-dessous.
- Modèle : sonnet · Effort : medium · Coût estimé : faible
- Pourquoi ce modèle : lecture ciblée du code et petites vérifications, pas de logique délicate.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 0 PLAN-affiche-compo.md`
- Dépend de : rien
- Prérequis : aucun
- Étapes :
  - Commit de sécurité de l'état actuel si des fichiers suivis ont changé (ne pas ajouter `backups/`).
  - Confirmer à quoi correspond `equipeActiveId` dans la causerie (quelle table, quel identifiant) : c'est la clé qui servira à ranger les logos de compétition au bloc 4.
  - Vérifier que les photos des joueurs (`avatar_url`) et le logo du club passent dans html2canvas sans bloquer l'export (en-têtes CORS du stockage Supabase), sur un petit essai jetable non commité.
  - Repérer où se trouvent la couleur principale, la couleur secondaire et le logo du club dans les props déjà reçues par `CauserieAvantMatch`.
  - Noter les réponses dans le journal ci-dessous.
- Ce que je teste pour valider : je lis le journal du bloc 0, rien à tester à l'écran.
- Reste à finir :
- Journal :
  - 2026-12-02, Sonnet 5.5. Aucun code touché.
  - Commit de sécurité : non fait volontairement. Les 7 fichiers modifiés (supabase/functions/scan-*) viennent d'un autre travail (changement de version du modèle Gemini 3.7 vers 3.6), non vérifié ; je ne le mélange pas à ce chantier. `backups/` laissé de côté.
  - `equipeActiveId` = `club_categories.id` (une ligne par équipe du club : colonnes id, club_id, nom, equipe, educateur_id, couleur, categorie_id). Dans DashboardEducateur c'est `equipeActive?.id`, choisi parmi `mesEquipes` (lignes dont educateur_id = l'éducateur). Clé retenue pour les logos du bloc 4 (colonnes sur `club_categories`, ou petite table liée à `club_categories.id`).
  - CORS du stockage Supabase : en-tête `access-control-allow-origin: *` confirmé par requête. Le PDF existant capture déjà avatars et logos avec `useCORS: true`, donc aucun blocage attendu pour l'export PNG. Pas d'essai jetable nécessaire ; à revérifier en conditions réelles au bloc 2.
  - Props déjà reçues par `CauserieAvantMatch` : `equipeNom` (club + catégorie), `nomClub`, `logoClub` (club.avatar_url), `couleurClub` (club.couleur_principale, peut être null), `photoClub`, `joueurs`, `equipeActiveId`. Photos joueurs : `avatarsParJoueurId` (profiles_public.avatar_url) déjà résolu dans le composant. Pas de couleur secondaire passée : à décider au bloc 1 (déduire de la principale, ou ne pas en utiliser).

### Bloc 1 : Le visuel de l'affiche, à l'écran
- Statut : fait
- Objectif : créer le composant de l'affiche et l'ouvrir en aperçu depuis la composition de la causerie.
- Résultat testable : un bouton « Aperçu de l'affiche » dans la composition ouvre l'affiche à l'écran, avec les vrais joueurs.
- Modèle : sonnet · Effort : high · Coût estimé : moyen
- Pourquoi ce modèle : travail visuel exigeant, mais sans données sensibles.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort high`, puis `/bloc 1 PLAN-affiche-compo.md`
- Dépend de : bloc 0
- Prérequis : `modele-affiche.png` à la racine
- Étapes :
  - Nouveau fichier `src/components/AfficheCompo.jsx`, dessiné en 1080 x 1920 réels et réduit à l'écran par une mise à l'échelle.
  - Fond sombre teinté aux couleurs du club, lignes du terrain en fond (SVG), gardien en bas.
  - En haut : logo du club à gauche, « LA COMPO DE [équipe] », adversaire en sous-titre, date et heure du match.
  - Chaque titulaire : cadre photo avec halo, bandeau blanc avec le nom (affichage prénom ou nom comme la composition), numéro, « C » sur le capitaine ; initiales dans un cercle de couleur sans photo.
  - Positions tirées de `FORMATIONS` (pas de nouveau calcul), rangée des remplaçants en bas avec leur numéro.
  - Emplacement du logo de compétition en bas à droite, vide pour l'instant (rempli au bloc 5). Pas d'emoji, pas de tiret long.
- Ce que je teste pour valider : ouvrir une causerie avec composition, cliquer « Aperçu de l'affiche », comparer au modèle ; vérifier que la composition à l'écran, la présentation et le PDF n'ont pas changé.
- Reste à finir :
  - Nom très long : la réduction actuelle devient minuscule (ex. « Lacazette-Dupont-Martin » sur un remplaçant) ; coupure propre au bloc 3.
  - Positions déplacées à la main dans l'éditeur : reprises telles quelles (rotation d'un quart de tour), à contrôler au bloc 3 si deux cadres se touchent.
  - Le modèle est rangé sous `modele-affiche.jpg` (pas .png) ; ne pas le commiter au bloc 6.
- Journal :
  - 2026-12-02, Sonnet 5.5. Nouveau `src/components/AfficheCompo.jsx` (affiche 1080 x 1920 + aperçu réduit à l'écran). `nomAffiche` exporté de CompositionTerrain.jsx (seul changement hors nouveau fichier, avec le bouton dans CauserieAvantMatch.jsx).
  - Terrain horizontal pivoté d'un quart de tour : gardien en bas, attaque en haut, mêmes positions (`pos` ou défaut) que la composition. Taille des cadres selon la formation (130 / 136 / 168 / 190 px).
  - Couleur secondaire : non utilisée. Sans couleur club : repli sur COULEUR_DEFAUT (vert) ; couleur d'accent éclaircie si trop sombre sur le fond.
  - Bouton « Aperçu de l'affiche » grisé tant qu'aucun titulaire n'est choisi. Emplacement du logo de compétition prévu (prop `logoCompetition`), vide.
  - Testé : build sans erreur ; rendu réel en Chrome headless (essai jetable, supprimé) sur 3-5-2, 4-3-3 et 4-2-3-1, violet et jaune, avec et sans photo, capitaine, remplaçants ; aperçu en fenêtre 1280 x 800. Pas testé : clic réel sur le bouton avec une vraie causerie (à faire par Kevin).

### Bloc 2 : Télécharger l'affiche en PNG
- Statut : fait
- Objectif : transformer l'aperçu en fichier PNG 1080 x 1920 téléchargé sur l'appareil.
- Résultat testable : le bouton « Télécharger l'affiche » enregistre un PNG net, nommé avec l'équipe, l'adversaire et la date.
- Modèle : sonnet · Effort : medium · Coût estimé : faible
- Pourquoi ce modèle : branchement d'un export déjà maîtrisé ailleurs dans le fichier.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 2 PLAN-affiche-compo.md`
- Dépend de : bloc 1
- Prérequis : aucun
- Étapes :
  - Capture de l'affiche en taille réelle avec html2canvas (`useCORS: true`), hors écran pour ne pas dépendre de la taille de la fenêtre.
  - Attendre le chargement des photos et des polices avant la capture ; bouton désactivé avec « Préparation... » pendant ce temps.
  - Nom du fichier : `compo-[equipe]-[adversaire]-[date].png` sans accents ni espaces.
  - Message clair si l'export échoue (au lieu d'un fichier vide).
  - Courte mention sous le bouton : « La publication sur les réseaux reste sous la responsabilité du club (droit à l'image des joueurs mineurs). »
  - Vérifier sur téléphone (Safari iOS) que le fichier s'enregistre ou s'ouvre pour être sauvé.
- Ce que je teste pour valider : télécharger l'affiche sur ordinateur et sur téléphone, l'ouvrir, vérifier netteté, photos et textes.
- Reste à finir :
  - Test réel sur iPhone (Safari) par Kevin : sur téléphone, le bouton ouvre la feuille de partage (« Enregistrer l'image »), non vérifié sur un vrai appareil.
  - Test avec de vraies photos de joueurs (Supabase) par Kevin : en essai il n'y avait que des initiales ; CORS confirmé au bloc 0 mais pas revu en conditions réelles.
- Journal :
  - 2026-12-02, Sonnet 5.5. Seul fichier touché : `AfficheCompo.jsx`. Le bouton « Télécharger l'affiche » est dans l'aperçu, à côté de « Fermer ».
  - Méthode : une copie hors écran en 1080 x 1920 est montée seulement pendant l'export (indépendante de la taille de la fenêtre), on attend polices Barlow et images, puis html2canvas (scale 1, useCORS). Contrôles : taille exacte 1080 x 1920 et fichier non vide, sinon message d'erreur rouge dans l'aperçu. Bouton « Préparation... » pendant l'export.
  - Livraison : feuille de partage sur Android/iPhone/iPad, téléchargement direct sur ordinateur. Nom : `compo-[equipe]-[adversaire]-[date].png` sans accents.
  - Mention du droit à l'image sous les boutons.
  - Bug trouvé et corrigé pendant le test : le dessin du terrain (SVG) sortait décalé dans le PNG ; il est maintenant dans un conteneur positionné.
  - Testé : build sans erreur ; export réel dans Chrome headless (4-3-3, violet, nom long, capitaine, remplaçants), PNG 1080 x 1920 de 1,1 Mo relu et conforme. Essai jetable supprimé. Pas testé : iPhone, vraies photos.

### Bloc 3 : Cas difficiles
- Statut : fait
- Objectif : rendre l'affiche propre dans tous les cas réels.
- Résultat testable : une série d'affiches correctes pour chaque cas ci-dessous.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : corrections visuelles et réglages, cas par cas.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 3 PLAN-affiche-compo.md`
- Dépend de : bloc 2
- Prérequis : aucun
- Étapes :
  - Toutes les formations de `FORMATIONS` : aucun cadre qui se chevauche ou sort de l'affiche.
  - Nom très long (réduction de taille puis coupure propre), joueur sans photo, joueur sans numéro.
  - Composition incomplète (moins de 11) et beaucoup de remplaçants (rangée sur deux lignes si besoin) ; aucun remplaçant : rangée omise.
  - Couleurs de club très claires, très sombres ou absentes : textes lisibles grâce à `texteSur`, couleur de repli si le club n'en a pas.
  - Équipe sans logo : nom seul ; match sans heure : date seule.
- Ce que je teste pour valider : changer la formation et la composition de ma causerie de test, télécharger 3 ou 4 affiches et les regarder.
- Reste à finir :
  - Positions glissées à la main : bornées pour ne pas sortir de l'affiche, mais deux joueurs placés au même endroit se chevaucheront (non géré).
  - Équipe sans logo de club : un rond aux initiales sur la couleur du club remplace le logo (choix gardé, plus joli qu'un trou).
  - Test avec de vraies données (Supabase) par Kevin : changer formation et composition de la causerie de test, regarder 3 ou 4 affiches.
- Journal :
  - 2026-12-02, Sonnet 5.5. Seul fichier touché : `AfficheCompo.jsx` (sauvegarde avant : ~/Sauvegardes-DigitalFootball/AfficheCompo.avant-bloc3.*).
  - Noms longs : coupe sur espace ou tiret en deux lignes ; taille réduite pour tenir dans l'écart entre deux joueurs (jamais sous 60 %), puis points de suspension. Étiquette limitée à l'écart de la rangée (avant, les noms se touchaient sur 4 et 5 joueurs).
  - Cadre vide (composition incomplète) : omis au lieu d'un « ? ». Numéro à 3 chiffres : chiffres réduits. Sans numéro : pas de pastille.
  - Remplaçants : une rangée jusqu'à 7 (largeur ajustée), deux rangées plus petites au-delà ; aucun remplaçant : zone omise (déjà le cas).
  - Positions manuelles : bornées dans l'affiche.
  - Testé : build sans erreur ; rendus réels Chrome headless (essai jetable supprimé) : 3-5-2 + 7 remplaçants + noms et adversaire très longs, 4-2-3-1 incomplet (8 titulaires) + club blanc + sans heure + sans numéro, 4-1-4-1 sans couleur de club + 9 remplaçants + position hors terrain, 5-3-2 club noir. Pas de chevauchement, textes lisibles. 3-4-3, 4-4-2, 5-3-2 : mêmes règles de calcul, non rendus un par un.

### Bloc 4 : SQL des logos de compétition
- Statut : fait
- Objectif : permettre de ranger, par équipe, un logo de championnat et un logo de coupe.
- Résultat testable : le fichier `supabase_affiche_logos.sql` est appliqué en production, et une requête de lecture confirme la nouvelle structure et ses règles d'accès.
- Modèle : opus · Effort : high · Coût estimé : moyen
- Pourquoi ce modèle : changement de la base de production avec règles d'accès (RLS) ; une erreur exposerait ou bloquerait des données.
- Lancement : `/clear`, puis `/model opus`, puis `/effort high`, puis `/bloc 4 PLAN-affiche-compo.md`
- Dépend de : bloc 0 (identifiant d'équipe confirmé)
- Prérequis : sauvegarde lancée par Kevin juste avant d'appliquer
- Étapes :
  - Choisir la forme la plus simple (colonnes sur la table des équipes ou petite table dédiée) selon ce que le bloc 0 a trouvé, et l'expliquer en deux phrases.
  - Règles d'accès : seul l'éducateur de l'équipe (et le club de l'équipe s'il y a lieu) peut écrire ; lecture limitée aux mêmes personnes. Si colonnes sur une table à droits par colonne : `GRANT update` de ces colonnes dans le même fichier.
  - Fichiers image rangés dans le stockage déjà utilisé (`documents`), avec un chemin propre à l'équipe ; vérifier que la règle de stockage couvre ce chemin.
  - Écrire `supabase_affiche_logos.sql` à la racine, idempotent, sans bloc de retour arrière prêt à lancer.
  - Après exécution par Kevin : vérifier par une requête de lecture (`supabase db query --linked`).
- Ce que je teste pour valider : lancer la sauvegarde, exécuter le fichier dans Supabase, lire le compte rendu de la vérification.
- Reste à finir :
  - Pour le bloc 5 : fichiers dans `documents/logos-competition/<club_categorie_id ou id éducateur>/<championnat|coupe>-<horodatage>.<ext>` (nom unique à chaque envoi, ce qui évite aussi l'ancienne image en cache). Adresse publique obligatoire (contrainte en base). Enregistrer par upsert sur `club_categorie_id` (ou `educateur_id` sans équipe). « Supprimer » = vider la colonne : aucune règle ne permet d'effacer un fichier du stockage, l'ancien fichier reste (petit, sans gravité).
  - Hors bloc, à signaler au chantier sécurité : les règles du stockage `documents` laissent tout compte connecté remplacer n'importe quel fichier de ce stockage (`update_own_docs`), et `allow uploads 1livt5k_0` permet l'envoi dans tous les stockages. Préexistant, non modifié ici.
- Journal :
  - 2026-12-02, Opus 5.5. Fichiers : `supabase_affiche_logos.sql` (à appliquer) et `supabase_affiche_logos_verification.sql` (lecture seule). Aucun code de l'appli touché.
  - Forme choisie : petite table `logos_competition` plutôt que des colonnes sur `club_categories`. Raison : l'éducateur n'a pas le droit de modifier `club_categories` (seul le club le peut, droit de modification global sur la table) ; lui ouvrir aurait permis de changer aussi le nom ou le club de l'équipe.
  - Écart au plan : en plus de la clé équipe (`club_categorie_id`), une ligne peut être rangée par éducateur (`educateur_id`) pour l'éducateur sans club, qui n'a pas d'équipe (`equipeActiveId` vide). Une seule des deux clés par ligne, chacune unique.
  - Accès : éducateur de l'équipe, compte club et président (fonction existante `secu_club_ou_president`) ; éducateur sans club pour sa propre ligne. Les autres éducateurs et le staff non président ne voient rien. Visiteurs non connectés : aucun droit. Colonnes modifiables limitées (droits par colonne) ; un déclencheur empêche une ligne de changer d'équipe ou d'éducateur ; adresses d'image limitées au dossier `documents/logos-competition/` du stockage Supabase.
  - Stockage : règles existantes du stockage `documents` suffisantes pour envoyer et remplacer ; aucune règle de stockage modifiée.
  - Testé : vérification lancée sur la prod avant application (1/12, attendu). Base PostgreSQL jetable locale avec copies réduites des tables : fichier appliqué deux fois sans erreur (relançable), vérification 12/12, 13 essais d'accès conformes (éducateur, autre éducateur, club, président, staff, éducateur sans club, visiteur, adresse extérieure refusée, déplacement de ligne bloqué, enregistrement en une fois accepté). 
  - 2026-12-02, Sonnet 5.5 : SQL appliqué par Kevin ; vérification sur la prod 12/12.

### Bloc 5 : Envoyer les logos et les voir sur l'affiche
- Statut : fait côté code, test par Kevin à faire
- Objectif : l'éducateur envoie ses deux logos une fois, l'affiche affiche le bon selon le type de match.
- Résultat testable : après envoi, un match de championnat montre le logo championnat en bas à droite, une coupe le logo coupe, un amical aucun.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : écran d'envoi et branchement, la base est déjà prête.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 5 PLAN-affiche-compo.md`
- Dépend de : blocs 3 et 4
- Prérequis : SQL du bloc 4 appliqué, deux logos PNG de test
- Étapes :
  - Dans l'aperçu de l'affiche : zone « Logos de compétition » avec deux emplacements (championnat, coupe facultatif), envoi, remplacement, suppression.
  - Contrôle du fichier (image seulement, taille raisonnable), message clair en cas d'échec.
  - Choix automatique du logo selon `type_match` ; amical et tournoi : zone omise proprement.
  - Vérifier que le logo passe dans l'export PNG (CORS).
- Ce que je teste pour valider : envoyer mes deux logos, télécharger une affiche de championnat, puis passer le match en coupe et en amical et retélécharger.
- Reste à finir :
  - Test réel par Kevin (je n'ai pas de compte connecté d'ici) : envoyer les deux logos, télécharger l'affiche en championnat, en coupe, en amical ; vérifier que le logo apparaît dans le PNG (CORS en conditions réelles).
  - Les anciens fichiers restent dans le stockage après remplacement ou suppression (aucune règle ne permet de les effacer, voir bloc 4) : petit, sans gravité.
  - SVG refusé volontairement (rendu incertain dans l'export).
- Journal :
  - 2026-12-02, Sonnet 5.5. SQL du bloc 4 appliqué par Kevin, vérifié 12/12 sur la prod avant de commencer. Sauvegarde avant : ~/Sauvegardes-DigitalFootball/AfficheCompo.avant-bloc5.jsx.
  - Fichiers touchés : `AfficheCompo.jsx` (lecture et écriture de `logos_competition`, bouton « Logos de compétition » dans l'aperçu avec panneau à deux emplacements : envoyer, remplacer, supprimer) et `CauserieAvantMatch.jsx` (trois props passées : userId, equipeActiveId, typeMatch).
  - Clé : équipe active (`club_categorie_id`), sinon l'éducateur lui-même. Fichiers dans `documents/logos-competition/<clé>/<type>-<horodatage>.<ext>`. Contrôles : PNG, JPG ou WebP, 2 Mo maximum, messages d'erreur clairs.
  - Choix du logo : championnat pour championnat, coupe pour coupe, rien pour amical et tournoi (zone omise).
  - Testé : build sans erreur. Pas testé en réel (écriture en base et stockage demandent un compte connecté).

### Bloc 6 : Vérification finale, nettoyage et mise en ligne
- Statut : fait côté vérifications ; commit et push en attente du « ok » de Kevin
- Objectif : s'assurer que tout fonctionne et que rien d'existant n'est cassé, puis publier.
- Résultat testable : build sans erreur, parcours complet vérifié, commit et push après ton « ok ».
- Modèle : sonnet · Effort : medium · Coût estimé : faible
- Pourquoi ce modèle : contrôles et petit rangement, avec un jugement sur ce qui est vu.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 6 PLAN-affiche-compo.md`
- Dépend de : blocs 0 à 5
- Prérequis : aucun
- Étapes :
  - `npm run build` sans erreur ; retirer les essais jetables, `console.log` et code mort ajoutés pendant le chantier.
  - Revérifier : composition à l'écran, présentation et export PDF de la causerie inchangés.
  - Parcours complet avec le compte de test, sur ordinateur et téléphone.
  - Mettre à jour ce plan et la mémoire du projet ; te montrer le récapitulatif.
  - Commit en français, puis push seulement après ton « ok » (le push part en production sur Vercel).
- Ce que je teste pour valider : le parcours complet en production après le push.
- Reste à finir :
  - Tests réels par Kevin (compte connecté, iPhone, vraies photos, logos de compétition), voir blocs 2, 3 et 5.
  - Commit et push : attendent le « ok » (push = production Vercel).
- Journal :
  - 2026-12-02, Sonnet 5.5. `npm run build` sans erreur. Aucun console.log, TODO ni code mort dans `AfficheCompo.jsx`. Seuls changements dans les fichiers existants : `CauserieAvantMatch.jsx` (bouton + aperçu, le bouton « Visible par les joueurs » et la composition, présentation et PDF sont intacts) et `nomAffiche` exporté dans `CompositionTerrain.jsx`.
  - À NE PAS commiter avec ce chantier : `DashboardEducateur.jsx` (ajout de `club_categorie_id`, module Compétition), les 7 `supabase/functions/scan-*` (changement de version Gemini), `backups/`, `modele-affiche.jpg`.
  - Fichiers à commiter : `AfficheCompo.jsx`, `CauserieAvantMatch.jsx`, `CompositionTerrain.jsx`, `supabase_affiche_logos.sql`, `supabase_affiche_logos_verification.sql`, `BRIEF-affiche-compo.md`, `PLAN-affiche-compo.md`.

### Bloc 7 (optionnel) : Format carré
- Statut : à faire
- Objectif : proposer aussi une affiche 1080 x 1080 pour les publications carrées.
- Résultat testable : un choix « Story / Carré » avant le téléchargement, les deux PNG propres.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : déclinaison visuelle d'un composant existant.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 7 PLAN-affiche-compo.md`
- Dépend de : bloc 6
- Prérequis : ta décision de le faire
- Étapes :
  - Variante carrée du même composant : remplaçants sur le côté ou réduits, terrain resserré.
  - Revérifier les cas difficiles du bloc 3 dans ce format.
  - Commit et push après ton « ok ».
- Ce que je teste pour valider : télécharger les deux formats pour un même match.
- Reste à finir :
  - Test réel par Kevin : télécharger les deux formats pour un même match (ordinateur et iPhone), vérifier le nom du fichier (`-carre` ajouté).
  - Commit et push : attendent le « ok » (push = production Vercel). Fichier touché : `AfficheCompo.jsx` seul.
- Journal :
  - 2026-12-02, Sonnet 5.5. Choix « Story / Carré » dans l'aperçu (`format` dans `AfficheCompo`). Carré : terrain resserré à gauche (776 x 780), colonne à droite avec logo de compétition puis remplaçants (cadres jusqu'à 8, liste numéro + nom au-delà), terrain centré s'il n'y a ni remplaçant ni logo. Story inchangée (vérifiée).
  - Cas vérifiés en image avec la vraie police : 4-4-2 + 7 remplaçants + logo, 4-2-3-1 + 12 remplaçants (cadres réduits à 90 pour éviter le chevauchement avec le gardien), 3-5-2 sans remplaçant ni logo, 4-3-3 avec nom d'équipe et d'adversaire très longs, nom composé long. `npm run build` sans erreur. Export PNG carré non essayé dans le navigateur connecté (même chemin html2canvas, hauteur 1080).

### Complément (2026-12-02) : l'affiche remplace le terrain dans la causerie
- Décision de Kevin : l'affiche n'est pas faite pour les réseaux sociaux, elle remplace la capture du terrain dans la causerie.
- Fait : la slide « Composition » de la présentation (et donc du PDF) affiche l'affiche au format carré (`AfficheSlide` dans `AfficheCompo.jsx`, branchée dans `CauserieAvantMatch.jsx`). Mention « réseaux sociaux / droit à l'image » retirée de l'aperçu. Données de l'affiche partagées (`propsAffiche`) entre le bouton Affiche et la slide.
- Inchangé : écran de composition (terrain vert pour modifier) et bouton « Affiche ».
- Vérifié : build sans erreur ; slide testée à l'écran (ordinateur et paysage téléphone) sur une page d'essai. Pas encore vu dans la vraie présentation ni dans le PDF (compte connecté nécessaire).
- Reste : test par Kevin de la présentation et du PDF ; commit et push après son « ok ».


### Complément 2 (2026-12-02) : retouches demandées par Kevin
- Affiche : plus de « LA COMPO DE » ni de nom d'équipe, le titre est le nom de l'adversaire (repli sur le nom de l'équipe s'il n'est pas renseigné) ; nom du club retiré du pied.
- Remplaçants : numéro de maillot saisissable à l'ajout (champ N° à côté de chaque joueur coché) et modifiable ensuite sous chaque remplaçant sur l'écran de composition. Le numéro apparaît sur l'affiche (cadres et liste).
- Vérifié : build sans erreur ; affiche story et carré contrôlées en image. Saisie des numéros non testée dans l'application connectée.
- Reste : test par Kevin ; commit et push après son « ok ».

### Complément 3 (2026-12-02) : titre « club VS adversaire »
- Titre de l'affiche : nom du club (`nomClub`, sans la catégorie) puis « VS adversaire » en couleur du club. Sans nom de club, repli sur le nom de l'équipe. Taille réduite automatiquement pour les noms longs (coupe par « … » au-delà d'environ 28 caractères pour le club).
- Vérifié : build sans erreur ; story et carré contrôlés en image. Reste : test par Kevin, commit et push après son « ok ».

### Complément 4 (2026-12-02) : logo de compétition dans la présentation
- Présentation de la causerie : plus de catégorie (« U18 ») dans le titre de la première page ni dans le libellé en haut à gauche, on affiche le nom du club. Le logo de la compétition du match (celui du championnat ou de la coupe envoyé dans « Logos de compétition ») apparaît en grand sur la première page et, à côté de l'écusson du club, en haut à gauche de chaque page. Amical, tournoi ou aucun logo envoyé : rien n'est affiché. Pour une Gambardella, envoyer son logo comme logo de coupe de l'équipe.
- Vérifié : build sans erreur. Pas vu à l'écran (compte connecté nécessaire).
- Reste : test par Kevin, commit et push après son « ok ».
