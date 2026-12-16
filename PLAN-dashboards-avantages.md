# PLAN : dashboard sponsor refait et rubrique « Avantages » du joueur
Date : 2026-12-16 · Brief : BRIEF-dashboards-avantages.md · Suite de : PLAN-espace-sponsor-etape2.md
Objectif : le commerçant scanne un adhérent en 2 secondes depuis une app qui s'ouvre sur la caisse, et voit sur un tableau de bord clair ce que le partenariat lui rapporte.
Le joueur a une rubrique « Avantages » : carte prête à montrer, offres de son club présentées comme des cartes de fidélité.

## Vérifications faites à l'écriture du plan (2026-12-16)
- **Chiffres de l'accueil sponsor : aucun SQL nouveau.** `stats_comparaison_clubs(periode, debut, fin)` donne CA, remises, achats et panier par club sur des dates choisies : appelée pour le mois en cours et le mois précédent, on additionne les clubs. `stats_partenariat(sponsor_id, '12m')` renvoie `par_mois` par club : on additionne mois par mois pour le graphique 12 mois. `mes_passages_recents()` donne les derniers achats, sans nom d'adhérent. Si ces appels multiples se révèlent lents (beaucoup de clubs), le noter au bloc 2 et prévoir un petit bloc SQL plus tard, pas maintenant.
- **Idée 4 « Ce que j'ai économisé » : un SQL nouveau est nécessaire.** La remise est bien stockée par achat (`sponsor_passages.remise_appliquee`, `adherent_id`), mais aucune fonction ne la lit côté joueur. D'où les blocs 9 (SQL, Opus) et 10 (écran), optionnels, en fin de chantier. La purge garde le lien achat-adhérent sur la saison en cours et la précédente : « cette saison » fonctionne.
- **Ouverture directe sur la caisse :** l'app installée démarre toujours sur `/` (`vite.config.js`, `start_url`). Décision : quand l'app est ouverte en mode installé (`display-mode: standalone`) par un gérant sponsor ou un vendeur, elle bascule sur `/caisse`. Joueurs, éducateurs et clubs : rien ne change. En plus, un raccourci « Caisse » dans le manifeste (appui long sur l'icône, Android seulement ; iPhone l'ignore).
- **Graphiques :** un graphique SVG fait main existe déjà (`GraphiqueMensuel` dans `espaceSponsor/Chiffres.jsx`). On en fait un composant partagé, réutilisable plus tard pour la vue club (Finance).

## Ce que je dois fournir
| Élément | Pourquoi | Où le trouver | Nécessaire avant |
|---|---|---|---|
| Accès aux comptes de test sponsor (kenza.harroudsilva@gmail.com) et joueur (kenza.harroudsilva+joueur@gmail.com) | Tester les écrans avec de vrais achats | Tes mots de passe | Bloc 2 |
| Un logo fictif (nom inventé, aucune vraie marque) téléversé par le club sur la fiche sponsor de test | Voir le rendu avec logo ; une autre fiche sans logo pour voir les initiales | Espace club, Sponsors (GestionSponsors) | Bloc 5 |
| Un téléphone (iPhone ou Android) | Tester la caisse et l'installation en vrai | Ta poche | Bloc 4 |
| Quelques achats de test récents sur le compte sponsor | Que les chiffres et le graphique ne soient pas vides | Faire 2 ou 3 passages en caisse avec le joueur test | Bloc 2 |

## Manipulations à faire moi-même
1. Avant le bloc 1 : rien, la maquette utilise des données fictives.
2. Avant le bloc 2 : faire 2 ou 3 achats de test (caisse sponsor + carte du joueur test), si le compte n'en a pas déjà ce mois-ci.
3. Avant le bloc 5 : téléverser le logo fictif sur une fiche sponsor de test, côté club.
4. Au bloc 6 : installer l'app sur ton téléphone avec le compte sponsor, suivre le guide, vérifier que l'icône ouvre la caisse.
5. Avant le bloc 9 (optionnel) : lancer la sauvegarde `~/Sauvegardes-DigitalFootball/sauvegarder.sh`, puis exécuter le fichier SQL nommé dans le compte rendu du bloc 9.
6. Après le bloc 11 : donner ton « ok » pour le commit et le push (push sur `main` = production).

## Répartition suggérée
Je ne vois pas ta barre « 5h » d'ici : regarde-la avant chaque bloc (lancer sous 70 %).
- Jour 1 : blocs 0 et 1 (maquette témoin, puis ta validation : c'est le point clé du chantier).
- Jour 2 : blocs 2 et 3 (accueil et navigation sponsor).
- Jour 3 : bloc 4 (caisse, coût élevé, seul dans sa fenêtre).
- Jour 4 : blocs 5 et 6 (fiche club, installation).
- Jour 5 : blocs 7 et 8 (joueur).
- Jour 6 : blocs 9 et 10 si tu veux l'idée 4, puis bloc 11.
Rappel : `/clear` et une session neuve par bloc.

## Règles valables pour tous les blocs
- Aucun nom d'adhérent montré au sponsor ; « moins de 5 » sous le seuil ; interrupteur des avantages laissé éteint (testeurs seulement).
- Aucune vraie marque dans les maquettes, textes et captures : noms fictifs.
- Pas d'emoji décoratif, pas de tiret long ni moyen dans les textes visibles.
- Design : skill `ui-ux-pro-max`, `PLAN-design-identite.md` (anti look IA, thème couleurs club conservé) et `~/KIT-CLAUDE-CODE/guide/CONSEILS-BEAUX-SITES.md`. Le style validé au bloc 1 fait référence pour tous les écrans suivants.
- Téléphone et ordinateur à égalité : chaque écran sponsor a deux mises en page soignées, testées aux deux largeurs (375 px et 1280 px).
- Graphiques en SVG fait main, aucune bibliothèque ajoutée.
- Dashboard joueur : seule la branche `navItems`/`isPro` de `DashboardJoueur.jsx` est vivante ; la branche `estAffilie` est morte, ne pas y toucher.
- Pas de commit, push ni déploiement sans ton « ok ».

## Blocs

### Bloc 0 : mise en place et sauvegarde
- Statut : fait
- Objectif : sauvegarder l'existant et faire l'inventaire de ce que chaque écran appelle.
- Résultat testable : un dossier de sauvegarde daté dans `backups/` et une section « Inventaire » ajoutée en bas de ce plan.
- Modèle : sonnet · Effort : low · Coût estimé : faible
- Pourquoi ce modèle : lecture ciblée et rangement, mais il faut comprendre le code pour l'inventaire.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort low`, puis `/bloc 0 PLAN-dashboards-avantages.md`
- Dépend de : rien
- Prérequis : aucun
- Étapes :
  - Copier dans `backups/dashboards-avantages-AAAA-MM-JJ/` : `DashboardSponsor.jsx`, `Caisse.jsx`, `caisse/`, `espaceSponsor/`, `avantages/`, `DashboardJoueur.jsx`, `vite.config.js`, `App.jsx`.
  - Lister, pour chaque fichier sponsor et joueur concerné, les fonctions Supabase appelées et les routes (`/sponsor`, `/caisse`, vendeur).
  - Repérer où se construit le menu de gauche du joueur et où la carte est posée sur l'accueil.
  - Vérifier que `npm run build` passe avant de toucher quoi que ce soit.
- Ce que je teste pour valider : le dossier de sauvegarde existe ; l'inventaire est lisible.
- Reste à finir : rien
- Journal : 2026-12-16, Sonnet 5.5. Sauvegarde dans backups/dashboards-avantages-2026-12-16/. Build OK avant toute modification. Aucun code touché.

### Bloc 1 : maquette témoin de l'accueil sponsor
- Statut : fait (maquette à valider par Kevin)
- Objectif : un seul écran, l'accueil sponsor, en version téléphone et ordinateur, avec des données fictives, à valider avant de construire le reste.
- Résultat testable : une page de maquette visible en local (route réservée au développement, invisible en production) avec les deux mises en page côte à côte ou par bascule.
- Modèle : sonnet · Effort : high · Coût estimé : moyen
- Pourquoi ce modèle : travail de design soigné, le choix visuel engage tout le chantier.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort high`, puis `/bloc 1 PLAN-dashboards-avantages.md`
- Dépend de : bloc 0
- Prérequis : aucun
- Étapes :
  - Charger `ui-ux-pro-max`, relire `PLAN-design-identite.md` et le guide du kit.
  - Dessiner : gros bouton « Scanner un client », 4 chiffres (CA du mois, achats, panier moyen, remises) avec l'écart au mois précédent, graphique 12 mois, clubs en cartes, derniers achats sans nom.
  - Dessiner la navigation : barre du bas sur téléphone (Accueil, Caisse, Clubs, Vendeurs, Compte), colonne sur ordinateur.
  - Montrer les états : sans achat ce mois, un seul club, plusieurs clubs.
  - Noms d'entreprises et de clubs fictifs.
- Ce que je teste pour valider : ouvrir l'adresse locale donnée au compte rendu, sur ordinateur et téléphone (ou fenêtre réduite) ; dire « validé » ou lister les changements.
- Reste à finir : validation de Kevin (ou liste de changements) avant le bloc 2. Maquette non vue à l'écran par Claude (pas d'outil de capture).
- Journal : 2026-12-16, Sonnet 5.5. Page src/pages/DevAccueilSponsor.jsx, route /dev/accueil-sponsor (DEV seulement, App.jsx). Réutilise le kit identité (Barlow, cartes, liseré, craie). 3 situations (plusieurs clubs, un club, sans achat) x 3 vues. Lint et build OK. Données fictives (Maison Lenoir, FC Les Tilleuls, US Val Rouge, AS Pont Neuf).

### Bloc 2 : accueil sponsor branché sur les vraies données
- Statut : fait (contrôle sur le compte réel à faire par Kevin)
- Objectif : construire l'accueil validé avec les vrais chiffres.
- Résultat testable : `/sponsor` affiche les 4 chiffres, l'écart au mois précédent, le graphique 12 mois, les clubs et les derniers achats du compte de test.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : écran et branchement de fonctions existantes, sans logique sensible nouvelle.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 2 PLAN-dashboards-avantages.md`
- Dépend de : bloc 1 validé
- Prérequis : achats de test faits ce mois-ci
- Étapes :
  - Sortir le graphique SVG de `Chiffres.jsx` en composant partagé (ex. `src/components/graphiques/`), et l'utiliser aux deux endroits.
  - Écrire dans `src/lib/chiffresSponsor.js` l'addition des clubs (mois en cours, mois précédent, 12 mois) à partir de `stats_comparaison_clubs` et `stats_partenariat(..., '12m').par_mois`.
  - Construire l'accueil selon la maquette ; derniers achats via `mes_passages_recents()`.
  - Gérer chargement, erreur avec bouton Réessayer, et aucun achat.
  - Comparer les totaux affichés avec une requête de lecture sur la prod (`supabase db query --linked`).
- Ce que je teste pour valider : se connecter en sponsor test, vérifier que les chiffres correspondent aux achats faits ; affichage téléphone et ordinateur.
- Reste à finir : (1) Kevin : ouvrir `/sponsor` en gérant test et comparer aux chiffres attendus ci-dessous. (2) ComparaisonClubs et Vendeurs sont gardés provisoirement sous l'accueil, le bloc 3 les déplace. (3) Si beaucoup de clubs rendent le graphique lent (un appel `stats_partenariat` par club), prévoir un petit SQL plus tard.
- Journal : 2026-12-17, Sonnet 5.5. Nouveaux fichiers : `espaceSponsor/AccueilSponsor.jsx`, `graphiques/GraphiqueMensuel.jsx` (partagé, utilisé aussi par `Chiffres.jsx`). Aides ajoutées dans `chiffresSponsor.js` (bornes de mois, totaux, série 12 mois, libellés). `DashboardSponsor.jsx` : accueil à la place de la liste « Mes clubs » ; sa page passe aux couleurs du thème. Écarts : (a) le mois en cours est comparé au mois dernier à la MÊME date (1er au 17 contre 1er au 17), sinon une comparaison avec le mois entier donnait toujours une baisse en milieu de mois ; une phrase l'explique sous le titre du mois ; (b) la part de remises se calcule sur le chiffre d'affaires avant remise (la maquette divisait autrement) ; (c) lettres de mois (J F M...) sur le graphique téléphone, valeur du mois en cours au-dessus de la barre, tableau mois par mois replié ; (d) cartes club = saison + chiffre du mois (la maquette montrait le texte de l'offre, qu'aucune fonction ne renvoie ; non ajouté, pas de SQL dans ce bloc) ; (e) derniers achats = 6 derniers sur 7 jours, annulés exclus (limite de `mes_passages_recents` pour un gérant). Vérifs : lint et build OK ; fonctions de calcul testées sous node ; rendu contrôlé en Chrome (375 px et 1280 px, 3 situations) avec des réponses simulées. Non fait : connexion au vrai compte (pas de mot de passe côté Claude).

### Bloc 3 : navigation sponsor et pages Clubs, Vendeurs, Compte
- Statut : fait (contrôle sur le compte réel à faire par Kevin)
- Objectif : remplacer la longue page en liste par une navigation claire.
- Résultat testable : barre du bas sur téléphone, colonne sur ordinateur ; chaque entrée ouvre sa page ; le vendeur ne voit toujours que la caisse.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : réorganisation d'écrans existants.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 3 PLAN-dashboards-avantages.md`
- Dépend de : bloc 2
- Prérequis : aucun
- Étapes :
  - Découper `DashboardSponsor.jsx` en sections : Accueil, Clubs (`MesClubs`, `ComparaisonClubs`), Vendeurs (`Vendeurs`), Compte (CGU, infos).
  - Navigation par adresse (ex. `/sponsor/clubs`) pour que le bouton retour du téléphone marche.
  - Clubs en cartes, comme sur l'accueil.
  - Vérifier que le compte vendeur reste limité à la caisse.
- Ce que je teste pour valider : parcourir les 5 entrées en sponsor, sur téléphone et ordinateur ; se connecter en vendeur et constater qu'il n'a que la caisse.
- Reste à finir : (1) Kevin : parcourir les 5 entrées avec le compte gérant test et vérifier que le compte vendeur n'arrive que sur la caisse. (2) `FicheClubSponsor`, `OffreQr` et `Chiffres` (hors sélecteur de période) gardent encore des couleurs sombres fixes : illisibles en thème clair, à passer au thème au bloc 5. (3) Le bouton « Ouvrir la caisse » de la fiche club est retiré, remplacé par l'entrée Caisse du menu.
- Journal : 2026-12-17, Sonnet 5.5. Nouveaux fichiers : `espaceSponsor/NavigationSponsor.jsx` (barre du bas sous 900 px, colonne au-dessus), `espaceSponsor/CompteSponsor.jsx`. `DashboardSponsor.jsx` : une page par adresse (`/sponsor`, `/sponsor/clubs`, `/sponsor/vendeurs`, `/sponsor/compte`, routes ajoutées dans `App.jsx`) ; Vendeurs visible du gérant seulement ; Caisse = lien vers `/caisse`. `MesClubs.jsx` refait en cartes thématiques ; `ComparaisonClubs`, `Vendeurs` et le sélecteur de période passés aux couleurs du thème (ils étaient illisibles en thème clair). Écart : comptes en attente ou refusés gardent une page simple sans menu. Vérifs : lint et build OK ; rendu contrôlé en Chrome (375 et 1280 px) avec réponses simulées : 4 pages sans erreur, 5 entrées pour le gérant, vendeur redirigé vers la caisse. Non fait : test sur le vrai compte.

### Bloc 4 : caisse refaite en plein écran
- Statut : fait (test réel sur téléphone à faire par Kevin)
- Objectif : scanner, saisir le montant, confirmer, revenir au scan, le plus vite possible.
- Résultat testable : `/caisse` en plein écran, gros viseur, montant saisi en grand, confirmation nette, retour automatique au scan après chaque achat.
- Modèle : sonnet · Effort : high · Coût estimé : élevé
- Pourquoi ce modèle : écran critique qui touche à des montants ; les fonctions SQL (`verifier_carte`, `valider_passage`, `annuler_passage`) ne changent pas, mais aucune régression permise.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort high`, puis `/bloc 4 PLAN-dashboards-avantages.md`
- Dépend de : bloc 3
- Prérequis : un téléphone pour le test réel
- Étapes :
  - Refaire la mise en page de `Caisse.jsx` et `caisse/Scanner.jsx` (plein écran, viseur, pavé du montant en grand).
  - Garder à l'identique les appels SQL, la double confirmation et l'annulation d'un achat.
  - Écran de confirmation lisible de loin (montant à payer, remise), puis retour au scan après quelques secondes, avec un bouton pour rester.
  - Code court tapé à la main toujours possible si la caméra échoue.
  - Version ordinateur (webcam ou saisie du code) soignée aussi.
- Ce que je teste pour valider : sur téléphone, scanner la carte du joueur test, saisir un montant, valider, vérifier le retour au scan ; annuler l'achat ; refaire avec le code court.
- Reste à finir : (1) Kevin : test réel sur téléphone (scan de la carte du joueur test, montant, validation, retour au scan, annulation, code court). Caméra et QR réels non testés par Claude (caméra simulée). (2) Le raccourci « Ma carte » et la carte plein écran côté joueur sont aux blocs 7 et 8.
- Journal : 2026-12-17, Sonnet 5.5. Sauvegarde dans `backups/bloc4-2026-12-17/`. `Caisse.jsx` refait : écran fixe plein écran (en-tête, zone centrale, volet « Achats » sur téléphone, colonne des achats à droite dès 900 px), couleurs du thème, viseur plein écran avec coins (`Scanner.jsx`, prop `plein`), pavé numérique géant (clavier physique accepté sur ordinateur), montant jusqu'à 7 chiffres et 2 décimales, confirmation lisible de loin, retour automatique au scan après 8 secondes avec « Rester sur cet écran », annulation proposée directement sur l'écran de confirmation, écran gardé allumé (wake lock), bouton Réessayer sur l'erreur d'accès. Appels SQL, seuil de 500 € et règles d'annulation inchangés (`verifier_carte`, `valider_passage`, `annuler_passage`, `mes_passages_recents`). Écart : « 12, » est accepté (virgule finale ignorée). Vérifs : lint et build OK ; parcours complet joué dans Chrome (375 et 1280 px, gérant puis vendeur) avec réponses simulées : scan, code court, montant, validation, retour auto, aucune erreur console.

### Bloc 5 : fiche club en onglets et bilan de partenariat
- Statut : fait (contrôle sur le compte réel à faire par Kevin)
- Objectif : rendre la fiche club lisible sans rien perdre, et ajouter le bilan partageable (idée 3).
- Résultat testable : fiche club en onglets ou sections repliables (termes, contrat, versements, contreparties, documents, Offre QR, chiffres) ; encadré « Depuis le début : N achats, X € apportés par les adhérents ».
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : réorganisation d'écran ; le bilan vient de `stats_partenariat(..., 'contrat')` déjà en prod.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 5 PLAN-dashboards-avantages.md`
- Dépend de : bloc 3
- Prérequis : logo fictif téléversé sur une fiche sponsor de test
- Étapes :
  - Réorganiser `FicheClubSponsor.jsx`, `OffreQr.jsx`, `Chiffres.jsx` en onglets (ordinateur) et sections repliables (téléphone).
  - Ajouter l'encadré bilan en tête de fiche, chiffres en grand ; « moins de 5 » respecté.
  - Afficher le logo du sponsor, ou les initiales sur couleur s'il n'y en a pas.
  - Vérifier que l'export CSV et la confirmation de contrat marchent toujours.
- Ce que je teste pour valider : ouvrir une fiche avec logo et une sans ; parcourir chaque onglet ; télécharger le CSV.
- Reste à finir : logo du sponsor lui-même sur sa fiche (la fonction `fiche_club_sponsor` ne le renvoie pas : petit SQL à prévoir, non fait ici) ; la fiche montre le logo du club ou ses initiales.
- Journal : 2026-12-17, Sonnet 5.5. `FicheClubSponsor.jsx` : onglets (large) ou sections repliables (téléphone) Contrat / Contreparties / Documents / Offre QR / Chiffres ; encadré bilan en tête via `stats_partenariat(..., 'contrat')` (masqué si lecture refusée) ; confirmation des termes visible en tête tant qu'elle n'est pas faite. Prop `large` passée depuis `DashboardSponsor.jsx`. Build et eslint OK. Test écran non fait (pas de connexion). Sauvegarde : backups/dashboards-avantages-2026-12-16/FicheClubSponsor.avant-bloc5.jsx.

### Bloc 6 : installation sur l'écran d'accueil et ouverture sur la caisse
- Statut : fait (test sur téléphone à faire par Kevin, sur la version de test Vercel)
- Objectif : le commerçant installe l'app et l'icône l'amène directement à la caisse (idée 1).
- Résultat testable : guide « Installer sur l'écran d'accueil » en 3 étapes (iPhone, Android, ordinateur) dans Compte et sur l'accueil tant que l'app n'est pas installée ; l'app installée s'ouvre sur `/caisse` pour un gérant sponsor ou un vendeur.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : réglage PWA et écran de guide, sans risque de données.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 6 PLAN-dashboards-avantages.md`
- Dépend de : bloc 4
- Prérequis : ton téléphone
- Étapes :
  - Guide en 3 étapes avec le système détecté automatiquement (iPhone, Android, ordinateur) ; bouton « Installer » natif quand le navigateur le propose.
  - Au démarrage en mode installé, si le compte est gérant sponsor ou vendeur : aller sur `/caisse`. Personne d'autre n'est concerné.
  - Ajouter un raccourci « Caisse » au manifeste dans `vite.config.js` (Android).
  - Cacher le guide une fois l'app installée.
- Ce que je teste pour valider : sur ton téléphone, en sponsor, suivre le guide, fermer, rouvrir par l'icône : la caisse s'affiche. En joueur, l'icône ouvre toujours l'accueil habituel. Le test complet du téléphone se fera sur la version de test Vercel au bloc 11 (l'installation ne marche pas en local).
- Reste à finir : test réel sur téléphone (bloc 11, l'installation ne marche pas en local).
- Journal : 2026-12-17, Sonnet 5.5. Le statut « fait » posé auparavant était faux (aucun code). Fait : GuideInstallation.jsx (3 étapes iPhone/Android/ordinateur, bouton natif, caché si installée) dans Compte et sur l'accueil ; App.jsx AccueilOuCaisse (app installée + compte sponsor/vendeur via mon_compte_sponsor => /caisse, sinon Home) ; raccourci Caisse dans vite.config.js. Build OK, manifeste contient le raccourci.

### Bloc 7 : rubrique « Avantages » du joueur
- Statut : fait (test écran à faire par Kevin)
- Objectif : une entrée « Avantages » dans le menu de gauche et une page dédiée.
- Résultat testable : la page montre la carte en haut (QR, code court, nom du club, bouton « Afficher ma carte ») et une carte par offre : logo ou initiales, nom, remise en très gros, conditions, date de fin, adresse.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : écran ; `mes_avantages()` et `jeton_carte()` renvoient déjà tout.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 7 PLAN-dashboards-avantages.md`
- Dépend de : bloc 1 (style validé) ; indépendant des blocs 2 à 6
- Prérequis : logo fictif (bloc 5)
- Étapes :
  - Ajouter l'entrée « Avantages » dans `navItems` de `DashboardJoueur.jsx`, visible seulement quand la fonction est ouverte pour ce joueur (pas pour `fonction_fermee` ni `moins_de_15_ans`).
  - Construire la page à partir de `CarteAvantage.jsx` (réutiliser activation, états, QR qui se renouvelle).
  - Offres en cartes de fidélité, adaptées téléphone et ordinateur.
  - Vérifier si l'adresse du sponsor est renvoyée par `mes_avantages()` ; sinon l'omettre proprement et le noter au journal (pas de SQL dans ce bloc).
- Ce que je teste pour valider : en joueur test, ouvrir Avantages depuis le menu ; voir la carte et les offres, avec et sans logo.
- Reste à finir : test écran en joueur test (pas de connexion ici) ; bouton « Afficher ma carte » en plein écran = bloc 8 (ici le QR est directement visible sur la page) ; adresse du sponsor non affichée (`mes_avantages()` ne la renvoie pas, petit SQL à prévoir plus tard).
- Journal : 2026-12-17, Sonnet 5.5. CarteAvantage.jsx : mode `page` (carte du club avec QR et code court, une carte de fidélité par offre : logo ou initiales, remise en gros, conditions, date de fin, grille adaptative). DashboardJoueur.jsx : entrée « Avantages » (icône cadeau) dans le menu de gauche et son tiroir téléphone, visible seulement si `mes_avantages()` n'est ni fonction_fermee, moins_de_15_ans, sans_club, ni vue parent/lecture seule ; onglet `avantages`. La barre basse téléphone garde ses 4 entrées. Accueil inchangé (la carte y reste jusqu'au bloc 8). Build OK.

### Bloc 8 : carte plein écran et raccourci sur l'accueil
- Statut : fait (test téléphone à faire par Kevin)
- Objectif : la carte façon carte d'embarquement (idée 2), et la grande carte quitte l'accueil.
- Résultat testable : « Afficher ma carte » ouvre la carte en plein écran (fond clair, QR énorme, code court lisible, conseil luminosité) ; l'accueil joueur montre un petit raccourci « Ma carte avantages ».
- Modèle : sonnet · Effort : medium · Coût estimé : faible
- Pourquoi ce modèle : écran simple.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 8 PLAN-dashboards-avantages.md`
- Dépend de : bloc 7
- Prérequis : aucun
- Étapes :
  - Vue plein écran de la carte, fermeture simple, QR qui se renouvelle comme aujourd'hui.
  - Garder l'écran allumé pendant l'affichage si le navigateur le permet.
  - Remplacer la carte de l'accueil par le raccourci, qui ouvre directement la carte en plein écran.
  - Test réel : scanner la carte plein écran avec la caisse du bloc 4.
- Ce que je teste pour valider : sur téléphone, accueil, raccourci, carte plein écran, scan réussi depuis le compte sponsor.
- Reste à finir : test réel sur téléphone (scan par la caisse du compte sponsor, écran qui reste allumé : dépend du navigateur, iPhone récent OK) ; luminosité de l'écran non modifiable par le site, conseil affiché seulement.
- Journal : 2026-12-17, Sonnet 5.5. CarteAvantage.jsx : modes `raccourci` (accueil) et plein écran (fond clair, QR jusqu'à 320 px, code court en 40 px, conseil luminosité, bouton Fermer et touche Échap, défilement du fond bloqué, Wake Lock si disponible). Le QR ne se renouvelle que page ouverte ou carte plein écran ouverte (plus de jeton créé inutilement depuis l'accueil). Bouton « Afficher ma carte » ajouté dans la rubrique Avantages. DashboardJoueur.jsx : accueil = raccourci « Ma carte avantages » (carte active), ou « Avantages partenaires » qui mène à la rubrique (avantages à activer), rien sinon. Build OK.

### Bloc 9 (optionnel) : SQL « Ce que j'ai économisé »
- Statut : fait côté Claude (SQL à exécuter par Kevin, puis vérification par Claude)
- Objectif : une fonction de lecture qui renvoie au joueur le total de ses remises de la saison (idée 4).
- Résultat testable : fichiers `supabase_dashboards_avantages_bloc9_economies.sql`, sa vérification et son annulation (`_ANNULATION_NE_PAS_EXECUTER`) ; après exécution par toi, la vérification passe.
- Modèle : opus · Effort : high · Coût estimé : moyen
- Pourquoi ce modèle : touche des données d'achat liées à un adhérent ; une erreur de droits exposerait les achats d'autrui.
- Lancement : `/clear`, puis `/model opus`, puis `/effort high`, puis `/bloc 9 PLAN-dashboards-avantages.md`
- Dépend de : rien de technique ; à faire après le bloc 8 pour l'ordre du chantier
- Prérequis : ton accord pour inclure l'idée 4 ; sauvegarde lancée avant exécution
- Étapes :
  - Fonction `mes_economies()` (security definer) : seulement `auth.uid()`, achats non annulés, saison en cours, total des remises et nombre d'achats, par club.
  - Même garde que `mes_avantages()` (fonction ouverte, 15 ans et plus).
  - Droits : exécution pour `authenticated` seulement ; marqueur de commentaire comme les autres fonctions de l'étape 2.
  - Fichier de vérification (fonction présente, droits, un joueur ne voit que ses achats) lancé par Claude en lecture.
  - Relire la politique de confidentialité : dire si une phrase est utile (la donnée existe déjà, elle est montrée à son propriétaire).
- Ce que je teste pour valider : exécuter le fichier SQL nommé au compte rendu ; Claude lance la vérification et annonce le résultat.
- Reste à finir : Kevin lance la sauvegarde puis exécute `supabase_dashboards_avantages_bloc9_economies.sql` ; Claude lance ensuite `supabase_dashboards_avantages_bloc9_verification.sql` (partie 1 : tout à true ; partie 2 : chaque ligne « conforme » à true). Le club de test n'a pas de nom de club rempli (`profiles.club` vide) : la carte affiche déjà « Club », l'encadré devra prévoir « ton club » (bloc 10). Politique de confidentialité : aucune phrase obligatoire ; phrase facultative à ajouter au bloc 10 si l'encadré est mis en ligne (« votre espace affiche le total de vos remises de la saison »).
- Journal : 2026-12-17, Opus 5.5. Fichiers : `supabase_dashboards_avantages_bloc9_economies.sql` (une transaction, contrôles d'entrée et de sortie), `_verification.sql` (lecture, se termine par ROLLBACK), `_ANNULATION_NE_PAS_EXECUTER.sql` (bloqué par une ligne d'arrêt). `mes_economies()` : sans paramètre, lit seulement `adherent_id = auth.uid()`, achats non annulés depuis le 1er juillet (heure de Paris, même calcul que la période « saison » des statistiques sponsor ; la colonne `saison` des achats n'est pas utilisée car c'est la saison de la fiche sponsor) ; une ligne par club : club_nom, club_avatar_url, total_remises, total_achats, nb_achats, depuis ; aucun identifiant ni nom de commerçant. Garde identique à `mes_avantages()` (fonction ouverte, date de naissance connue, 15 ans et plus) ; consentement actif non exigé (achats déjà rattachés, montrés à leur propriétaire, conforme à la politique). Droits : authenticated seulement, marqueur étape 2. Calcul testé à blanc en lecture sur la prod : 1 joueur testeur majeur, 2 achats, 8,75 € de remise sur 175 €.

### Bloc 10 (optionnel) : écran « Ce que j'ai économisé »
- Statut : fait (test écran à faire par Kevin)
- Objectif : afficher « Tu as économisé X € cette saison grâce aux partenaires de ton club ».
- Résultat testable : l'encadré apparaît sur la page Avantages ; caché tant qu'il n'y a aucun achat.
- Modèle : sonnet · Effort : medium · Coût estimé : faible
- Pourquoi ce modèle : petit écran branché sur une fonction prête.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 10 PLAN-dashboards-avantages.md`
- Dépend de : bloc 9 exécuté en prod
- Prérequis : aucun
- Étapes :
  - Appeler `mes_economies()` sur la page Avantages.
  - Encadré sobre, montant en grand ; rien si zéro achat.
  - Vérifier le montant contre les achats de test.
- Ce que je teste pour valider : en joueur test, le montant correspond aux remises des achats faits.
- Reste à finir : test écran en joueur test (pas de connexion ici) ; phrase facultative de la politique de confidentialité non ajoutée (pas obligatoire, à décider au bloc 11).
- Journal : 2026-12-17, Sonnet 5.5. CarteAvantage.jsx : appel de `mes_economies()` sur la rubrique seulement (carte active), encadré « Cette saison, grâce aux partenaires de ton club : X € économisés » avec nombre d'achats depuis le 1er juillet (détail par club si plusieurs clubs). Rien affiché s'il n'y a aucun achat ou si l'appel échoue. Montant contrôlé en base : 2 achats de test, 8,75 € de remise, ce que l'encadré doit afficher. Build OK.

### Bloc 11 : vérification finale, version de test et nettoyage
- Statut : fait côté Claude (parcours téléphone à faire par Kevin)
- Objectif : tout vérifier en vrai et préparer la mise en ligne.
- Résultat testable : build propre, version de test Vercel en ligne, parcours complets cochés, route de maquette retirée ou réservée au développement.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : contrôle et nettoyage, sans conception nouvelle.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 11 PLAN-dashboards-avantages.md`
- Dépend de : blocs 2 à 8 (et 10 si fait)
- Prérequis : ton téléphone
- Étapes :
  - `npm run build`, retrait des restes (maquette, journaux de console).
  - Contrôles : aucun nom d'adhérent côté sponsor, « moins de 5 » respecté, aucune vraie marque, aucun emoji décoratif, pas de tiret long ou moyen.
  - Version de test avec `vercel-deploy` ; test d'installation et d'ouverture sur la caisse sur ton téléphone.
  - Parcours sponsor, vendeur et joueur sur téléphone et ordinateur.
  - Proposer le message de commit ; commit et push seulement après ton « ok ».
  - Mettre à jour la mémoire du projet.
- Ce que je teste pour valider : les parcours listés au compte rendu, sur la version de test.
- Reste à finir : Kevin teste la version de test sur son téléphone (installation, icône qui ouvre la caisse, parcours sponsor, vendeur, joueur, encadré « économisé », test écran du bloc 10) ; phrase facultative de la politique de confidentialité à décider ; ton « ok » pour commit et push (push sur main = production) ; mémoire du projet à mettre à jour après ton « ok ». Version de test protégée par Vercel : se connecter avec le compte Vercel ou passer par un lien partageable.
- Journal : 2026-12-17, Sonnet 5.5. Build propre. Maquette déjà réservée au développement (import.meta.env.DEV). Contrôles : aucun emoji, aucun tiret long ou moyen dans les textes livrés, aucun nom d'adhérent côté sponsor, « Moins de 5 » en place (chiffresSponsor.js), aucun console.log. Vercel : compte sicko10, projet digital-football-accademy, simulation (850 fichiers, .env, backups et SQL exclus), version de test : https://digital-football-accademy-o5zp0jl7u-digital-football-s-projects.vercel.app (Ready, /, /caisse et /sponsor répondent). Pas de production.


## Inventaire (bloc 0, 2026-12-16)
Sauvegarde : `backups/dashboards-avantages-2026-12-16/` (pages, caisse/, espaceSponsor/, avantages/, vite.config.js, App.jsx, DashboardJoueur.jsx).

Routes (`src/App.jsx` l.136-141, 160) : `/sponsor` (DashboardSponsor), `/caisse` (Caisse), `/sponsor/invitation/:jeton`, `/sponsor/vendeur/:jeton` (InvitationVendeur), `/register-sponsor`, `/register-vendeur`, `/cgu-sponsor`.

Appels Supabase :
- DashboardSponsor.jsx : `mes_clubs_sponsor`, table `profiles`.
- Caisse.jsx : `mon_compte_sponsor`, `verifier_carte`, `valider_passage`, `annuler_passage`, `mes_passages_recents`. Scanner dans `caisse/Scanner.jsx` (aucun appel).
- espaceSponsor/Chiffres.jsx : `stats_partenariat`, `export_passages_partenariat` (graphique `GraphiqueMensuel` ici).
- ComparaisonClubs.jsx : `stats_comparaison_clubs` (p_periode, p_debut, p_fin).
- FicheClubSponsor.jsx : `fiche_club_sponsor`, `confirmer_contrat_sponsor`. OffreQr.jsx : `offre_qr_de_fiche`.
- Vendeurs.jsx : `lister_vendeurs`, `inviter_vendeur`, `annuler_invitation_vendeur`, `retirer_vendeur`.
- AcceptationCgu.jsx : `accepter_cgu_sponsor`.
- avantages/CarteAvantage.jsx : `mes_avantages`, `jeton_carte`, `activer_avantages`, `desactiver_avantages`.

DashboardJoueur.jsx (branche vivante `isPro`/navItems) :
- Menu de gauche : tableau d'items vers l.2402 (`id: 'accueil'`...), groupes l.3405, sous-onglets rendus vers l.3883.
- Carte posée sur l'accueil : `<CarteAvantage style={marge} />` l.4006 (import l.52).

PWA : `vite.config.js` l.18 `display: 'standalone'`, l.21 `start_url: '/'`, pas de `shortcuts` pour l'instant.
