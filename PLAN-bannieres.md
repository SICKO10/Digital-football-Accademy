# PLAN : bannières photo des dashboards, départ par « Mon équipe »
Date : 2026-12-27 · Statut : validé le 2026-12-27 (décisions 1, 2, 3 = recommandations) ; bloc 0 FAIT, bloc 1 SQL EN PROD (12/12 vérifié 2026-12-27), bloc 2 FAIT (reste test écran réel par Kevin), bloc 3 FAIT (tests réels côté serveur OK ; reste test écran par Kevin avec son compte)

## Ce que j'ai lu
- Bannière Stages : `BandeauStages` dans `src/components/stages/StagesModule.jsx` (ligne ~145). Elle est écrite en dur dans ce fichier, pas réutilisable : hauteur 240 px, `border-radius` 12 px, image `/images/stages-bandeau.jpg`, voile `linear-gradient(90deg, rgba(42,7,7,0.92) 0%, rgba(42,7,7,0.82) 34%, transparent 58%)` rouge très foncé fixe, texte à gauche sur 42 % de largeur, titre `police.titre` en capitales (`clamp(24px, 4vw, 34px)`). Sur mobile (< 640 px) : photo de 180 px en haut, texte dessous, voile supprimé.
- Mon équipe : `src/pages/DashboardEducateur.jsx` ligne ~7454. Le titre actuel vient de `TitreEcran` (`src/components/identite/TitreEcran.jsx`) avec le titre, le sous-titre « 21 joueurs dans l'effectif · U18 A » et les boutons (Tutoriel, Template, Importer, Ajouter un joueur). Ces boutons et le sous-titre restent exactement comme aujourd'hui.
- Écusson : `clubAffiliation.club.avatar_url` (logo), `image_hero_url` (utilisé pour le menu). Couleurs : `couleur_principale` et `couleur_secondaire`, déjà appliquées par `useDonnerCouleurClub`. Fallback sans logo : `EcussonClub.jsx` (initiales).
- Équipe : une ligne de `club_categories` (id, nom, équipe, `educateur_id`, `club_id`). `equipeActive` = l'équipe sélectionnée dans le menu.
- Stockage : aucun bucket de photos d'équipe. Modèle privé déjà éprouvé dans le projet : `documents-medicaux` (bucket privé, règles dans `storage.objects`, URL signée courte générée à la demande). Je le reprends.
- Recadrage : aucun outil dans le projet (pas de bibliothèque installée). Je le fabrique avec un `<canvas>`, sans ajouter de dépendance.
- Ta photo générique (maillots blancs, « Digital Football ») fait 2172 x 724 : ratio 3:1. Je m'en sers comme image par défaut et comme ratio du recadrage.

## Architecture proposée
**`src/components/identite/BanniereEcran.jsx`**, pur affichage, sans requête :
props `titre`, `sousTitre`, `ecusson` (élément), `couleur` (hex du club), `photoUrl` (null = image générique), `peutPersonnaliser`, `onPersonnaliser`.
- Même gabarit que Stages : voile sombre à gauche, 220 px sur ordinateur, photo puis texte sur mobile (aucun texte sur la photo).
- Le voile est calculé depuis la couleur du club (fond très sombre teinté, via `paletteClub.js`), plus le rouge fixe de Stages. Sans couleur : sombre neutre.
- Bouton appareil photo discret en bas à droite (icône seule + `aria-label`, cible tactile 44 px).
- `BanniereStages` pourra l'utiliser plus tard (hors périmètre aujourd'hui).

**`src/components/identite/BanniereEquipeEditeur.jsx`** : fenêtre d'import, recadrage 3:1 avec double aperçu (ordinateur et téléphone), remplacer, supprimer.

**`src/lib/banniereEquipe.js`** : envoi, suppression, URL signée (valable 1 h, mise en cache mémoire). Le chemin est `{équipe}/banniere.webp`, donc une seule photo par équipe, remplacée à la place.

## Données (bloc SQL, à exécuter par toi)
- `club_categories.banniere_path text` (nullable, aucune donnée modifiée) + `GRANT UPDATE (banniere_path)` dans le même fichier.
- Bucket privé `bannieres-equipes` : 2 Mo maximum, images seulement (jpeg, png, webp).
- Règles `storage.objects` : écriture et suppression pour l'éducateur de l'équipe et pour le club propriétaire ; lecture pour ces deux-là plus les dirigeants délégués du club. Rien n'est ouvert au rôle public.
- Fichiers : `supabase_bannieres_equipes.sql`, `..._verification.sql`, `..._ANNULATION_NE_PAS_EXECUTER.sql`. Sauvegarde Supabase manuelle avant exécution.

## Blocs
| Bloc | Contenu | Modèle |
|---|---|---|
| 0 | Sauvegarde. `BanniereEcran` + image générique `public/images/banniere-equipe.jpg` (copie de ta photo, taille réduite avec `sips`). Branché sur Mon équipe, sans bouton photo. Le titre « Mon équipe » ne se répète plus sous la bannière. Contrôle ordinateur, 375 px, clair et sombre. | Sonnet |
| 1 | SQL ci-dessus (3 fichiers). Tu l'exécutes, je vérifie en lecture. | Opus |
| 2 | Éditeur : import, recadrage avec aperçu, remplacer, supprimer, retour automatique à la photo générique. Droits : bouton visible seulement si `canEdit('effectif')`. | Sonnet |
| 3 | Tests réels (autre club : accès refusé ; dirigeant lecture seule : pas de bouton ; URL publique devinée : refusée), `PLAN` à jour, note « comment l'utiliser ailleurs ». | Sonnet |

Aucune modification de la logique de Mon équipe : seul le bloc `TitreEcran` du haut de page est touché (titre retiré, sous-titre et boutons gardés).

## Décisions pour toi
1. **Éducateur non affilié** : il n'a pas de ligne `club_categories`. Je te recommande de lui laisser la personnalisation aussi (photo rangée sous son propre identifiant, même bucket, une colonne en plus sur son profil), cohérent avec ta règle « outils ouverts aux non affiliés ». Sinon, il garde la photo générique sans bouton.
2. **Qui voit la photo** : éducateur de l'équipe, club, dirigeants délégués. Les joueurs et parents n'ont pas de bannière aujourd'hui, donc rien à ouvrir pour eux. D'accord ?
3. **Couleur du club** : une seule photo générique ne peut pas être « recolorée » (ton exemple avec maillots rouges). La couleur du club passe par le voile, l'écusson et les accents. Si tu veux des maillots à la couleur de chaque club, il faudrait générer une photo par couleur : à discuter à part.

## Avancement
- **Bloc 0 fait (2026-12-27)** : `src/components/identite/BanniereEcran.jsx` (exporté par `components/identite`), photo `public/images/banniere-equipe.jpg` (1800x600, 250 Ko), branché en haut de Mon équipe ; `TitreEcran` n'affiche plus de titre quand `titre` est vide (sous-titre et boutons inchangés). Sauvegarde : `backups/bannieres-20261227/DashboardEducateur.jsx`. Build OK ; rendu vérifié par capture (ordinateur 1360 px et mobile 375 px). Pas de bouton photo tant que `onPersonnaliser` n'est pas fourni (bloc 2). Reste à vérifier par Kevin : écran réel, clair et sombre. Pas de commit.
- **Bloc 1 SQL prêt (2026-12-27, Opus 5.5, effort bas)** : `supabase_bannieres_equipes.sql`, `supabase_bannieres_equipes_verification.sql` (12 contrôles + 1 info), `supabase_bannieres_equipes_ANNULATION_NE_PAS_EXECUTER.sql`. Testé sur une base Postgres 17 jetable (copie des règles de stockage réelles et des fonctions de droits) : 46 scénarios conformes, fichier rejouable, annulation puis réapplication OK. **Reste : sauvegarde + exécution par Kevin, puis vérification en lecture par Claude (attendu 12/12 au vert) et essais simulés sur de vrais comptes.**
  - Écarts au plan, décidés pendant le bloc :
    - **Aucune colonne ajoutée** (ni `club_categories.banniere_path`, ni colonne sur `profiles`) : le fichier dans le stockage fait foi (présent = photo affichée, absent = photo générique). Moins de choses à garder synchronisées, aucune table existante touchée.
    - **Chemins** : `equipe/<id équipe>/banniere.webp` et `educateur/<id éducateur>/banniere.webp` (éducateur sans club, décision 1). Tout autre nom ou dossier est refusé.
    - **Droits** (fonction `secu_banniere_equipe(chemin, ecriture)`) : modifier = éducateur de l'équipe, compte club, président (`secu_club_ou_president`) ; éducateur sans club = lui-même, seulement si son compte est un compte éducateur. Voir = les mêmes + dirigeants délégués acceptés (`dirigeant_acces`, via `est_dirigeant_accepte_de`). Secrétaire ou autre staff du club : non.
    - **Garde-fou restrictif** sur ce stockage seulement : 4 règles « restrictives » qui ferment le stockage à tout ce qui n'est pas listé, même si une autre règle de stockage était trop large. Nécessaire (constaté en lecture sur la prod).
    - Le stockage privé « documents-medicaux » cité plus haut n'existe pas en production : le modèle suivi est celui de `logos-sponsors` et `logos_competition`.
  - Pour le bloc 2 : lister le dossier (`list('equipe/<id>')`) pour savoir si une photo existe, puis URL signée 1 h ; envoi avec `upsert: true` et `contentType: 'image/webp'`. Le bouton doit être caché aux dirigeants délégués même s'ils ont `canEdit('effectif')` (le serveur les refuse de toute façon).
- **Bloc 2 fait (2026-12-27, Sonnet 5.5)** :
  - Fichiers : `src/lib/banniereEquipe.js` (chemin, URL signée 1 h en cache mémoire, envoi `upsert`, retrait), `src/components/identite/BanniereEquipeEditeur.jsx` (import, recadrage 3:1 au glisser + zoom + flèches clavier, double aperçu ordinateur/téléphone, enregistrer, remplacer, « Revenir à la photo par défaut » avec confirmation), `BanniereEcran.jsx` (prop `apercuMobile`, bouton photo déjà prévu), branchement dans `DashboardEducateur.jsx` (chargé en lazy).
  - Règles : bouton photo visible seulement si pas de compte délégué (`permissions`) ET `canEdit('effectif')` ET un chemin existe ; chemin = `equipe/<équipe active>` ; sans équipe et sans club accepté = `educateur/<id>` ; affilié sans équipe = pas de bouton. Un dirigeant délégué voit la photo mais ne peut pas la changer.
  - Recadrage sur l'appareil (canvas), sortie 1800 x 600 en webp (qualité 0,85, puis 0,7 et 0,55 si besoin pour tenir sous 2 Mo). Photo d'origine refusée si format autre que JPEG/PNG/WebP, > 25 Mo ou < 600 x 200.
  - Vérifié : page d'essai jetable dans Chrome (supprimée ensuite), envoi réel d'une photo portrait 2000x3000 et d'une photo 3:1 (requête POST webp ~33 et ~79 Ko vers le bon chemin), retrait (DELETE), aperçus ordinateur et téléphone à 1360 px et 375 px, aucune erreur console. Le stockage était simulé dans cet essai : l'envoi sur de vrais comptes se teste au bloc 3.
  - Écart : sur écran étroit (< 640 px) l'aperçu « ordinateur » est masqué (il afficherait la disposition téléphone) ; boutons d'action collés en bas de la fenêtre.
- **Bloc 3 fait (2026-12-27, Sonnet 5.5)** : aucun fichier de code touché, uniquement des essais sur la vraie base (lecture, tout annulé par une erreur finale volontaire ; photos dans le stockage après essais : 0 ; vérification 12/12 toujours au vert).
  - Droits, sur les 17 équipes qui ont un éducateur : l'éducateur de l'équipe voit et modifie (17/17) ; le compte club voit et modifie (17/17) ; un éducateur d'un autre club est refusé (17/17) ; un compte club d'un autre club est refusé (17/17) ; un visiteur non connecté est refusé (17/17) ; les chemins tordus (autre nom, sous-dossier, autre dossier, `..`) sont refusés (17/17).
  - Dirigeants délégués acceptés : 13 cas sur les équipes, ils voient mais ne modifient pas (13/13). Éducateur sans club (20 comptes éducateur testés) : il voit et modifie son dossier (20/20), un tiers est refusé (20/20), ses dirigeants délégués voient sans modifier (7/7).
  - Vraies règles du stockage (envoi réel simulé puis annulé) : l'éducateur de l'équipe envoie sa photo et la revoit ; un éducateur d'un autre club est refusé par la règle (`new row violates row-level security policy`) ; un visiteur anonyme est refusé par la règle.
  - Adresse publique devinée (`/object/public/bannieres-equipes/...`) : refusée (400) ; adresse « authenticated » sans jeton : refusée (400) ; liste sans jeton : refusée (400).
  - Bouton photo caché au dirigeant délégué : vérifié dans le code (`!permissions && canEdit('effectif') && chemin`, DashboardEducateur.jsx ligne ~7482). Non testé avec un vrai écran de dirigeant : à voir par Kevin si un compte délégué est sous la main.
  - Non couvert : l'envoi d'une vraie photo depuis le navigateur sur un vrai compte (je n'ai pas de connexion à ces comptes) : c'est le test écran de Kevin ci-dessous.

## Comment l'utiliser ailleurs (autre dashboard)
1. Affichage : `import { BanniereEcran } from '../components/identite'` puis `<BanniereEcran titre sousTitre ecusson couleur photoUrl onPersonnaliser />`. Sans `photoUrl` : photo générique. Sans `onPersonnaliser` : pas de bouton appareil photo.
2. Photo personnalisée : réutiliser `src/lib/banniereEquipe.js` (`cheminBanniere`, `urlBanniere`, envoi, retrait) et `BanniereEquipeEditeur` (chargé en lazy), sur le même stockage `bannieres-equipes`.
3. Nouvel usage = nouveau type de dossier (ex. `club/<id>/banniere.webp`) : il faut une ligne de plus dans `secu_banniere_equipe` (nouveau fichier SQL, à faire valider par Kevin). Tout chemin non prévu est refusé par défaut : rien ne s'ouvre par accident.
4. `BanniereStages` (page Stages) garde son gabarit en dur ; elle pourra passer sur `BanniereEcran` plus tard.

## Test écran à faire par Kevin
1. Se connecter en éducateur, ouvrir Mon équipe : la bannière est là avec la photo générique et le petit appareil photo en bas à droite.
2. Cliquer l'appareil photo, choisir une photo, la recadrer, enregistrer : la bannière change. Recharger la page : la photo reste.
3. Rouvrir, « Revenir à la photo par défaut » : retour à la photo générique.
4. Changer d'équipe dans le menu (si plusieurs) : chaque équipe a sa propre photo.
5. Voir l'écran en 375 px (téléphone) et en thème sombre.
6. Optionnel : avec un compte dirigeant délégué, la photo s'affiche sans bouton appareil photo.

## Reste à finir (hors bloc)
- Une règle de stockage existante est trop large (déjà connue, cf. note interne sur le stockage). Le garde-fou du bloc 1 protège les bannières ; les autres stockages (dont `logos-sponsors`) restent à traiter dans leur propre chantier.
- La règle `educateur_quitte_sa_categorie` permet à l'éducateur de modifier toute sa ligne d'équipe (pas seulement se retirer) : à resserrer un jour, hors de ce chantier.
