# PLAN : Finance > Sponsors, affichage mobile simplifié
Date : 2026-12-26 · Statut : plan écrit, en attente du « ok » de Kevin (aucun code modifié)
Règles : mobile seulement (moins de 768 px, `useWindowWidth() < 768` déjà utilisé dans GestionSponsors), ordinateur identique, interface seulement : aucune migration, aucune donnée, aucune fonction SQL changée. Pas de commit, pas de push.

## Ce que j'ai lu
- `GestionSponsors.jsx` (2063 lignes) : tout l'écran. Sous-onglets `vue` : dashboard, prospects, sponsors, contreparties, niveaux, offres, valorisation, stats (8 boutons via `GroupeChoix`, ligne 1589).
- `StatsSponsors.jsx`, `OffreQrClub.jsx`, `CatalogueOffres.jsx` et `ValorisationClub.jsx` (ces deux derniers ne changent pas : formulaires, déjà dans « Plus »).
- Montée par `DashboardClub.jsx` ligne 5117 (`<GestionSponsors clubId saison readOnly accentColor />`).

## Boutons en double repérés (à supprimer sur mobile)
« + Ajouter un sponsor » (en-tête), « + Nouveau sponsor » (onglet Sponsors), action rapide « Ajouter un sponsor » (tableau de bord). Sur mobile : un seul bouton rond « + » flottant.
Le bloc « Objectif saison » double déjà les 4 cartes du haut (sponsors actifs, budget, encaissé, restant).

## Réponses aux points « À vérifier »
1. **Paiements** : oui, chaque paiement (`sponsors.paiements`, tableau JSON) a montant, date, mode (Virement, Chèque, Espèces, Autre) et référence (`ModalPaiement`). La fiche affichera date, mode et montant.
2. **Potentiel pondéré** : oui, calculable avec les données actuelles (`prospects_sponsors.montant_potentiel` × `probabilite` en %). Non demandé dans les écrans listés : je ne l'affiche pas, sauf si tu le veux sur l'écran Prospects (une ligne en tête).
3. **Étapes et couleurs des prospects** (`STATUTS_PROSPECT`) : Nouveau #6b7280, Contacté #60a5fa, Proposition envoyée #a78bfa, Négociation #f59e0b, Gagné #22c55e, Perdu #ef4444. Réutilisées telles quelles.

## Fichiers touchés
- **Modifié** `src/components/sponsors/GestionSponsors.jsx` : en mobile, la navigation et les écrans 1, 2, 4 sont rendus par les nouveaux composants ; tout le reste (état, appels Supabase, fonctions d'action, modales) est inchangé et passé en props. Le rendu ordinateur n'est pas touché.
- **Modifié** `src/components/sponsors/StatsSponsors.jsx` : variante mobile (écran 5), ordinateur identique.
- **Créés** (dossier `src/components/sponsors/mobile/`) :
  - `NavSponsorsMobile.jsx` : barre segmentée 4 entrées, liste « Plus », pastille de saison, bouton « + » flottant.
  - `AccueilSponsorsMobile.jsx` : objectif de la saison, alerte, « À faire ».
  - `ListeSponsorsMobile.jsx` : pastilles de filtre, lignes compactes.
  - `FicheSponsorMobile.jsx` : écran plein écran de la fiche.
  - `ListeProspectsMobile.jsx` : pastilles par étape, lignes.
- Sauvegardes avant modification : `backups/sponsors-mobile-20261226/` (GestionSponsors, StatsSponsors).
- Jamais touchés : `OffreQrClub.jsx` et `BlocEspaceSponsor` (réutilisés dans la fiche), `Chiffres` de l'espace sponsor, `ModalSponsor`, `ModalPaiement`, `ModalProspect`.

## Ce qui est réutilisé
- Actions : `supprimerSponsor` (avec sa confirmation), `copierLienPartenaire`, `toggleStatutContrepartie`, `majContrepartieSuivi`, `ajouterPaiement` via `modalPaiement`, `setModalSponsor` (Modifier), `ouvrirProspect` (étape, échange, conversion en sponsor), `proposerRenouvellement`.
- Composants : `BlocEspaceSponsor` (invitation, rattachement, termes, retrait) et `OffreQrClub` (Publier/Retirer) tels quels dans la fiche, `ChiffresClub` (« Voir les chiffres »), `Jauge`, `Barre`, `useSt`, `useColors`, tokens.
- Calculs existants : `getMontantRecu`, `getStatutPaiement`, `getAlerts`.
- `readOnly` respecté partout : sans droit d'édition, pas de « + », pas de ··· Modifier/Supprimer, pas de case à cocher.

## Écrans, dans l'ordre de livraison
0. **Navigation** : Accueil · Sponsors · Prospects · Plus. « Plus » = liste Niveaux, Offres, Valorisation, Statistiques, Contreparties (écrans existants rendus tels quels, un retour vers « Plus »). Pastille « 2026-27 ⌄ » à droite de l'en-tête (le même `<select>` de saison, `SAISONS` existant, affiché en forme courte). Bouton « + » flottant : sponsor sur Accueil et Sponsors, prospect sur Prospects ; absent en lecture seule et dans « Plus ».
1. **Accueil** : objectif (encaissé en grand, « sur budget », %, une jauge, « Reste à encaisser · N sponsors actifs »), un encadré d'alertes cliquable (`getAlerts`, une ligne par alerte, ouvre la fiche), « À faire » (3 lignes).
2. **Liste sponsors** : pastilles Tous / À encaisser / Payés avec comptes, lignes compactes (initiales ou `logo_url`, nom, reçu / contrat, niveau · fin de contrat, jauge). « Contrat à saisir » en rouge si contrat à 0 € avec paiements. Un toucher ouvre la fiche.
3. **Fiche sponsor** : plein écran, flèche retour, menu ··· (Modifier, Supprimer), trois cases Contrat / Reçu / Reste, boutons « + Paiement » et « Lien partenaire », sections Contreparties, Espace sponsor, Offre QR et achats, Paiements (3 derniers + « Tout voir »).
4. **Prospects** : liste verticale, pastilles par étape (seul défilement horizontal), ligne avec barre de couleur de l'étape, badge, « secteur · probabilité · relance » (en rouge si dépassée). Tout le contrôle des droits existant (`droitsProspects`, messages) est conservé.
5. **Statistiques** : barre 7 jours · 30 jours · 12 mois, une ligne clics · impressions · taux de clic, graphique à 6 étiquettes maximum (un `Math.ceil(n/6)` d'écart), message « Pas encore de clic sur cette période » si tout vaut 0 sur la période, détail par sponsor en liste.

## Points à trancher ou limites (tes décisions si tu veux autre chose)
- **« À faire »** : (a) paiement restant le plus élevé et (b) prospect à relancer (`date_relance` passée) viennent des données déjà chargées. (c) « Clics de l'année » demande une petite lecture en plus (`sponsor_clics_log`, la même que celle des Statistiques) ; je la fais en comptage seul, au premier affichage de l'Accueil. Sans clic ou si la table n'existe pas, cette ligne est omise.
- **Période « 12 mois » des stats** : remplace « 3 derniers mois » et « 24 h », comme demandé ; les chiffres par sponsor passent de 3 colonnes à la période choisie.
- **Titre de page** : le titre « Sponsors » n'est pas dans ce composant (c'est l'onglet de `DashboardClub`). La pastille de saison se met donc à droite de la barre segmentée, en haut, pas dans un titre ; si tu veux un vrai titre mobile, il faut aussi toucher `DashboardClub.jsx` (non prévu).
- **Fiche en plein écran** : rendue dans le flux de la page (remplace la liste, flèche retour), pas dans une nouvelle URL : le bouton retour du téléphone sort donc de la page et ne revient pas à la liste, comme les autres écrans de l'app qui n'ont pas de route.
- **Gauche/droite et casse** : libellés en casse normale ; tutoiement conservé comme dans l'écran actuel.
- **Contreparties** (dans Plus) : la table devient une liste de cartes (nom, engagement, échéance, case à cocher), mêmes actions qu'aujourd'hui, preuve photo conservée.
- **Niveaux, Offres, Valorisation** : rendus tels quels (déjà en une colonne), seul le retour change.

## Vérifications prévues après chaque écran
`npm run build`, puis à tester par toi sur `npm run dev` en 375 px, clair et sombre. Contrôle large écran (>768 px) : strictement identique à l'avant.

## Journal
- 2026-12-26 · Sonnet 5.5 · étapes A et B faites (lecture + plan). Rien modifié dans le code. Aucune sauvegarde faite encore.
- 2026-12-26 · Sonnet 5.5 · « ok » reçu. Sauvegarde : `backups/sponsors-mobile-20261226/` (GestionSponsors, StatsSponsors). **Écran 0 (navigation) fait** : `mobile/NavSponsorsMobile.jsx` (barre Accueil · Sponsors · Prospects · Plus, liste « Plus », retour, pastille de saison, bouton « + » flottant) et `mobile/rubriquesMobile.js`. `GestionSponsors.jsx` : en mobile, l'ancienne barre de 8 boutons, le sélecteur de saison et les boutons « + Ajouter un sponsor », « + Nouveau sponsor », « + Nouveau prospect » et l'action rapide « Ajouter un sponsor » ne s'affichent plus ; ordinateur inchangé. `npm run build` et eslint sans erreur. Non testé à l'écran. Reste : écrans 1 à 5.
- 2026-12-26 · Sonnet 5.5 · **Écran 1 (Accueil) fait** : `mobile/AccueilSponsorsMobile.jsx` branché dans `GestionSponsors.jsx` (ordinateur inchangé). Objectif de la saison (une jauge), encadré d'alertes (une ligne chacune), « À faire » (3 lignes max : plus gros paiement restant, prospect dont la relance est passée, clics des 12 derniers mois). Limite : les lignes d'alerte et le paiement restant en lecture seule mènent à l'onglet Sponsors tant que la fiche (écran 3) n'existe pas. Build et eslint sans erreur ; non testé à l'écran.
- 2026-12-26 · Sonnet 5.5 · **Écrans 2 à 5 faits** (enchaînés à ta demande). Écran 2 : `mobile/ListeSponsorsMobile.jsx` (pastilles Tous / À encaisser / Payés, ligne compacte, « Contrat à saisir » en rouge si contrat 0 € avec paiements) + `mobile/AvatarSponsor.jsx`. Écran 3 : `mobile/FicheSponsorMobile.jsx` (en-tête, menu ···, Contrat / Reçu / Reste, + Paiement, Lien partenaire, contreparties cochables, espace sponsor et offre QR et chiffres via les composants existants, 3 derniers paiements + Tout voir) ; la fiche remplace la liste dans l'onglet Sponsors (`ficheId`), les alertes de l'Accueil l'ouvrent. Écran 4 : `mobile/ListeProspectsMobile.jsx` (pastilles par étape, barre de couleur, relance dépassée en rouge ; les messages de droits existants sont conservés). Écran 5 : variante mobile dans `StatsSponsors.jsx` (7 jours · 30 jours · 12 mois, clics · impressions · taux de clic, 6 dates maximum, message si aucun clic, détail par sponsor). Plus > Contreparties : cartes au lieu du tableau. Ajouts non demandés mais gardés pour ne rien perdre : « Proposer un renouvellement », bannière de demande de renouvellement, ajout de preuve photo. Build et eslint des fichiers neufs sans erreur ; rien testé à l'écran ; aucun commit.
