# PLAN-entrainements : clarifier « Création entraînement »

Réorganisation de l'interface uniquement. Aucun commit, push, déploiement, SQL ni donnée touchée.
Sauvegarde avant chaque fichier modifié : `backups/entrainements-20261227/`.

## A. État actuel (repéré)

Tout vit dans `src/pages/DashboardEducateur.jsx` (14 302 lignes), pas dans des composants séparés.

| Ce que voit l'éducateur | Où dans le code |
|---|---|
| Menu « Création entraînement » | ligne 6495 (menu) et `src/lib/menuEducateur.js:16` (copie pour « Voir comme un éducateur » côté club) |
| Barre de grandes cartes « Planning / Séances » | `SousOngletsBar`, l. 10173, clés `entrainements` et `mes_seances` |
| Écran Planning : titre + boutons « Planifier la saison », « + Séance » | l. 10184 à 10200 |
| Onglets « Prochaine séance / Mes séances » | l. 10204, état `sousOngletEnt` ('prochaine' ou 'liste') |
| Sondage de présence (toujours affiché au-dessus) | `src/components/SondageSemaine.jsx` (577 l.), l. 10216 |
| « Prochaine séance » (en-tête, taux de réponse, réponses par statut, clôture du sondage) | l. 10220 à 10447 |
| Formulaire « Nouvelle séance » et « Planifier la saison » | l. 10456 et 10504 (fonctions `ajouterEntrainement`, `genererSaison`) |
| Liste par mois + ligne de séance + appel (cycle présent/absent/blessé, étoile points séance, RPE, publier) | l. 10560 à 10870 (`cyclerPresence`, `togglePointSeance`, `importerReponsesSondage`) |
| Modale « Modifier la séance » | l. 10871 |
| Écran « Séances » (fiches : rédiger, enregistrer, scanner, IA, archives, imprimer) | l. 11022 et suivantes, `activeSection === 'mes_seances'` |
| Modale « Attacher une fiche » | l. 12771 (`modalImportFicheEntrainement`), renvoie vers `mes_seances` l. 12788 |
| Taux de présence par joueur | `tauxPresence(joueurId)` l. 6386 (utilise les règles de `src/lib/presence.js`) |

### Points d'entrée à préserver

1. Accueil, carte « Prochaine séance » : `setActiveSection('entrainements'); setSousOngletEnt('prochaine')` (l. 1544).
2. Accueil, « Voir tout » et clic sur une séance : `setActiveSection('entrainements')` (l. 1585, 1587).
3. Calendrier de l'Accueil, clic sur un événement séance (l. 7438) : même chose que le 1.
4. Bouton « nouvelle séance » ailleurs (l. 7274) : ouvre le formulaire séance.
5. Modale « Attacher une fiche » : après choix, bascule sur `mes_seances` (l. 12788).
6. Import d'un procédé et clôtures : passent par `mes_seances` (l. 3843, 3601).
7. Menu club « Voir comme un éducateur » : clés `entrainements` et `mes_seances` (`menuEducateur.js`).
8. Droits : `canView` / `canEdit('entrainements')` et `canView('mes_seances')` ; l'outil payant `seances` ouvre uniquement `mes_seances` (`catalogueOutils.js:81`).
9. Tutoriels : `TutorielsEducateur.jsx` (l. 299 à 312, 440) et textes l. 191, 270, 1003 à 1004 de DashboardEducateur.

## B. Choix technique (le plus sûr)

On garde les deux clés internes `entrainements` et `mes_seances` : tous les liens profonds, droits et menus continuent de marcher sans rien casser. Elles deviennent simplement deux faces d'une même page.

- `entrainements` + `sousOngletEnt = 'calendrier'` → onglet Calendrier
- `entrainements` + `sousOngletEnt = 'presences'` → onglet Présences
- `mes_seances` → onglet Fiches

Un seul en-tête et une seule barre d'onglets (Calendrier · Présences · Fiches) sont affichés dans les deux cas. Clic sur Fiches = `setActiveSection('mes_seances')`, clic sur les deux autres = `setActiveSection('entrainements')`. L'onglet Fiches n'apparaît que si `canView('mes_seances')` (outil payant respecté).

Anciennes valeurs `'liste'` et `'prochaine'` : `'liste'` devient Calendrier, `'prochaine'` devient Présences (les liens 1 et 3 y mènent, c'est là qu'est le sondage de la prochaine séance).

### Ce qui se déplace

| Avant | Après |
|---|---|
| Menu « Création entraînement » | « Entraînements » (menu + `menuEducateur.js`) |
| Barre de cartes Planning / Séances | supprimée |
| Onglets Prochaine séance / Mes séances | supprimés |
| Boutons « Planifier la saison » et « + Séance » | un bouton « Planifier » (menu : Une séance / Toute la saison). Les deux formulaires restent les mêmes, ouverts depuis ce bouton |
| Sondage toujours en haut | onglet Présences |
| « Prochaine séance » (page entière) | carte compacte en haut de Calendrier et Présences ; les réponses détaillées par statut et la clôture du sondage passent dans Présences |
| Ligne de séance chargée (barre de couleurs, icônes) | ligne simple + une pastille ; le reste dans le menu « ··· » |
| Appel dans la ligne dépliée | séance ouverte : fiche d'un côté, appel de l'autre |
| Écran « Séances » | onglet Fiches (contenu identique, vocabulaire mis à jour) |
| Taux de présence par joueur (ailleurs) | réaffiché dans Présences via `tauxPresence` existant, sans duplication |

### Étapes (une par message, `npm run build` à chaque fois)

1. En-tête, menu renommé, bouton « Planifier », barre à 3 onglets, carte « Prochaine séance ».
2. Calendrier (liste par mois, ligne simple, menu « ··· », séance ouverte en deux colonnes).
3. Présences (sondage semaine, appel prochaine séance, taux par joueur, clôture du sondage).
4. Fiches (vocabulaire, attacher une fiche à une séance).
5. Traductions (`translations.js`, 6 langues), tutoriels, textes d'aide.

## C. À te signaler (pas faisable ou à décider)

1. **Fichier énorme** : tout est dans `DashboardEducateur.jsx`. Je modifie ce bloc sur place, sans le découper (découper = risque inutile).
2. **« Présence moyenne X % » dans le sous-titre** : calculable avec `tauxPresence` ; si aucune séance passée avec appel, j'affiche « N séances cette saison » sans pourcentage (pas de chiffre inventé).
3. **« Cette saison »** : le filtre actuel de `entrainements` suit l'équipe et la saison chargées ; je compte ce qui est déjà chargé, sans nouvelle requête.
4. **Pastille « 17 / 21 présents »** : le « 21 » est l'effectif actuel de l'équipe, comme aujourd'hui. Si l'effectif a changé depuis, le total peut différer de l'époque (pas de donnée historique pour corriger).
5. **Menu « ··· » : « Détacher la fiche », « Publier »** : conservés (publier = séance à venir avec fiche, comme avant). L'étoile RPE reste soumise à l'outil `suivi_joueurs`.
6. **Éducateur sans l'outil « Séances »** : l'onglet Fiches est masqué ; « Attacher une fiche » dans la carte devient un lien vers l'achat de l'outil comme aujourd'hui, ou masqué si tu préfères (à confirmer).
7. **Tutoriels** : ils décrivent l'ancien parcours (« Planifier la saison », « Mes séances »). Je mets les textes à jour, mais les captures animées éventuelles ne changent pas.
8. **Traductions** : les nouveaux libellés iront dans `translations.js` en 6 langues. Beaucoup de textes actuels sont écrits en français direct dans le fichier ; je traduis seulement ce que je touche.

## D. Tests à faire sur `npm run dev` à chaque étape

Ordinateur, téléphone 375 px, clair et sombre, équipe avec et sans séance cette semaine, éducateur avec et sans l'outil Séances, lecture seule.

## État (2026-12-27)

- [x] Étape A faite (repérage), plan validé
- [x] 1 En-tête, menu « Entraînements », bouton Planifier, 3 onglets, carte Prochaine séance
- [x] 2 Calendrier (mois par mois, pastille, menu « ··· », séance ouverte)
- [x] 3 Présences (sondage, appel, taux par joueur)
- [x] 4 Fiches (vocabulaire, attacher une fiche à une séance)
- [x] 5 Traductions (49 clés ent2_*, 6 langues), tutoriels, anciens textes
- [ ] Tests par Kevin sur `npm run dev` (ordinateur, 375 px, clair et sombre, avec et sans séance cette semaine)
- Pas commité, pas déployé. Sauvegardes dans `backups/entrainements-20261227/`.
