# PLAN : onglet « Tournois » au niveau de l'onglet « Stages » (interface seulement)
Date : 2026-12-29 · Statut : codé et build OK (2026-12-29), reste tes tests sur `npm run dev` ; aucun commit

## Ce que j'ai lu
- `src/components/club/TournoiClub.jsx` : l'onglet Tournois. Il contient aujourd'hui deux boutons « Nos tournois » / « On organise ». « Nos tournois » = table `tournois_participation` (le club participe, détail Aperçu / Matchs / Groupe / Logistique / Bilan). « On organise » = `TournoiOrganise`.
- `src/components/club/TournoiOrganise.jsx` (1804 lignes) : liste des tournois organisés (table `tournois_organises`), création, duplication, détail (Équipes, Planning, Résultats, Classement, Buteurs, Inscriptions, Palmarès, Sponsors, Réglages), lien public et lien d'inscription.
- `TournoiSponsors.jsx`, `src/pages/TournoiPublic.jsx`, `TournoiInscription.jsx`, `TournoiVote.jsx`, `src/pages/LierTournoi.jsx`.
- `src/components/stages/StagesModule.jsx` (bandeau, tuiles, cartes) et la façon dont `DashboardClub.jsx` affiche les sous-onglets.

## Constats qui changent le brief
1. **Éducateur : rien à faire.** `DashboardEducateur.jsx` n'a pas d'onglet Tournois (seulement le mot « Tournoi » comme nature d'un déplacement). Le périmètre est l'espace club uniquement.
2. **« Lier un tournoi externe » n'existe pas côté club.** `LierTournoi.jsx` est la page où un joueur relie son compte à un tournoi (pour recevoir ses badges), ouverte par un lien. Je ne crée donc pas ce bouton. Le deuxième bouton du bandeau sera « Ajouter une participation » (fonction qui existe : `ouvrirNouveau` dans `TournoiClub`).
3. **Deux « nouveau tournoi » différents.** Créer un tournoi qu'on organise (`ouvrirCreation`, planning automatique) et ajouter un tournoi auquel on participe (`ouvrirNouveau`). Le bandeau aura donc : « + Créer un tournoi » (principal, blanc) et « Ajouter une participation » (secondaire).
4. **Statuts : ceux du brief n'existent pas tous.**
   - Tournois organisés : Préparation, En cours, Terminé. Pas de « Brouillon », pas de « Inscriptions ouvertes », pas de « Complet » (l'inscription publique est ouverte dès que le tournoi existe, rien ne la ferme).
   - Participations : Inscrit, Confirmé, En cours, Terminé, Annulé.
   - Je garde ces statuts tels quels et je n'en invente pas.
5. **Jauge « Équipes inscrites X / Y ».** Y = `nb_equipes_prevues` (existe). X = inscriptions reçues (table `tournois_inscriptions`, statuts En attente / Validée / Refusée). Elles ne sont pas chargées dans la liste : il faut **une requête de lecture de plus** sur une table existante (pas de migration). Affichage : « X validées / Y prévues » + « n en attente » s'il y en a.
6. **Classement final des participations.** La colonne `classement_final` existe (texte libre saisi dans l'onglet Bilan, ex. « 1er », « Vainqueur », « 3ème »). Aucune donnée dans la liste à ajouter (`select('*')`). Je l'affiche tel que saisi, dans un badge, seulement s'il est rempli. Pour les tournois organisés, aucun classement final du club n'est stocké : rien à afficher.
7. **Tuiles : tout existe, donc aucun « Bientôt ».**

| Tuile | Existe ? | Où |
|---|---|---|
| Formats : poules, élimination directe, mini-championnat | Oui | Réglages du tournoi (4 formats : poules, poules + élimination, poules + mini-championnat, élimination directe) |
| Planning : horaires et terrains | Oui | Onglet Planning |
| Résultats et classements | Oui | Onglets Résultats et Classement |
| Palmarès et votes (meilleur joueur, meilleur gardien) | Oui | Onglet Palmarès + page de vote publique (fair-play, meilleur joueur, meilleur gardien) |
| Inscriptions : les équipes s'inscrivent en ligne | Oui | Onglet Inscriptions + page `/tournoi/:code/inscription` |
| Partenaires : sponsors mis en avant | Oui | Onglet Sponsors |

Vérification en cours de code : « résultats en direct » est vrai pour la page publique, je la relirai avant d'écrire la phrase du bandeau.

## Structure
- **Onglets en haut.** Aujourd'hui le bandeau Stages est au-dessus des onglets (`sousBandeau`), et pour Tournois les onglets s'affichent via `DashboardClub.jsx` ligne 4165. Après : `DashboardClub` affiche toujours les onglets « Stages · Tournois » en premier, puis le bandeau propre à chaque onglet. La prop `sousBandeau` de `StagesModule` disparaît.
- Comme pour Stages aujourd'hui, les onglets sont visibles sur la liste seulement, pas dans un tournoi ouvert, une création ou un détail. Aujourd'hui, Tournois les montre aussi dans le détail : ce sera aligné sur Stages (à me dire si tu préfères les garder partout).

## Composants factorisés (nouveaux, dans `src/components/club/`)
1. `BandeauPhoto.jsx` : le bandeau actuel de Stages (voile rouge foncé à gauche, photo à droite, texte sous la photo sous 640 px), avec en paramètres : image, petite ligne, titre, phrase, boutons. Si l'image est absente ou ne charge pas, le fond rouge foncé de la marque reste, sans erreur ni cadre cassé.
2. `BlocApport.jsx` : les tuiles repliables, avec en paramètres : titre, liste de tuiles (icône, titre, texte, `bientot`), clé `localStorage` (`df-stages-apport` conservée pour Stages, `df-tournois-apport` pour Tournois), déplié par défaut tant que la liste est vide.
3. `StagesModule.jsx` les utilise : même rendu qu'aujourd'hui (classes CSS conservées à l'identique).

## Fichiers touchés
| Fichier | Changement |
|---|---|
| `src/components/club/BandeauPhoto.jsx` | nouveau |
| `src/components/club/BlocApport.jsx` | nouveau |
| `src/components/stages/StagesModule.jsx` | utilise les 2 composants, perd `sousBandeau` |
| `src/components/club/TournoiClub.jsx` | bandeau, tuiles, deux sections empilées « On organise » puis « Nos participations », retrait des boutons de bascule et du `TitreSection` |
| `src/components/club/TournoiOrganise.jsx` | la liste devient une section réutilisable (cartes enrichies, jauge, raccourcis) ; le détail ne change pas |
| `src/pages/DashboardClub.jsx` | onglets en haut pour Stages et Tournois |
| `public/images/tournois-bandeau.webp` | à placer par toi |

Sauvegardes avant modification : `backups/page-tournois-20261229/` (les 5 fichiers modifiés).
**Attention** : `DashboardClub.jsx` contient déjà des modifications non commitées d'un autre chantier (Stat équipe). Je ne touche qu'aux lignes des onglets, et je sauvegarde l'état actuel tel quel.

## Ce qui sera construit
- **Bandeau** : petite ligne « Tournois du club », titre « Organise tes tournois, des poules à la finale », phrase « Inscriptions des équipes, planning, résultats et page publique pour les familles. », boutons « + Créer un tournoi » et « Ajouter une participation » (masqués en lecture seule, comme aujourd'hui).
- **6 tuiles** « Ce que la page Tournois apporte » (tableau ci-dessus).
- **« On organise · n »** : à venir et en cours d'abord, puis passés (repliés au-delà de 3, « Voir les n passés »). Carte : bandeau de couleur du statut, nom, statut, date · catégorie d'âge · format, jauge d'équipes, raccourcis « Page publique » (`/tournoi/:code`) et « Copier le lien d'inscription ». Les actions existantes Gérer, Dupliquer et Supprimer restent sur la carte.
- **« Nos participations · n »** : ligne avec date, nom, équipe · format, badge du classement final s'il est saisi, statut, flèche ; un clic ouvre le tournoi comme aujourd'hui.
- **États vides** : une phrase + « Créer ton premier tournoi » / « Ajouter une participation ».
- Aucune fonction retirée : création, duplication, suppression, planning, résultats, classement, buteurs, inscriptions, palmarès, sponsors, réglages, tutoriel interactif, page publique, vote, inscription en ligne. Je ne modifie pas `TournoiPublic`, `TournoiInscription` ni `TournoiVote`.
- Design : tokens et kit d'identité existants, clair et sombre, téléphone 375 px.

## Textes et ton
- Les textes de la page Stages sont en français en dur (pas de `t()`), le tutoiement est utilisé dans le titre du bandeau (« Organise… ») : j'écris Tournois pareil, en dur, sans clé de traduction.
- Les textes existants de `TournoiClub` disent parfois « Ajoutez / votre club » (vouvoiement) : je mets en « tu » ceux que je réécris.

## Décisions à prendre (toi)
1. Les deux boutons du bandeau (« + Créer un tournoi » principal, « Ajouter une participation » secondaire) : ok ?
2. Jauge d'équipes : j'ajoute la lecture des inscriptions (une requête de plus sur `tournois_inscriptions`, aucune migration). Ok, ou tu préfères ne pas ajouter de requête et afficher seulement « X équipes prévues » ?
3. Onglets visibles seulement sur la liste (comme Stages), ou aussi dans un tournoi ouvert (comme Tournois aujourd'hui) ?
4. L'image : `tournois-bandeau.webp` que tu places toi-même, comme prévu ?

## Étapes après ton « ok »
1. Sauvegardes.
2. Composants `BandeauPhoto` et `BlocApport`, puis `StagesModule` dessus (rendu Stages vérifié inchangé).
3. `DashboardClub` : onglets en haut.
4. `TournoiClub` + `TournoiOrganise`.
5. `npm run build`, puis ce que tu dois tester sur `npm run dev` : club sans tournoi, avec un tournoi organisé, avec une participation terminée, onglet Stages inchangé, téléphone 375 px, clair et sombre.

Aucun commit, push ni déploiement. Aucune migration, aucune table.

## Réalisé
- Image : ta photo convertie en `public/images/tournois-bandeau.jpg` (pas de WebP possible sur ce Mac, comme pour Stages).
- Composants : `BandeauPhoto.jsx`, `styleBoutonBandeau.js`, `BlocApport.jsx` ; Stages et Tournois les utilisent.
- Sauvegardes : `backups/page-tournois-20261229/`.
