# BRIEF : refonte du dashboard sponsor et rubrique « Avantages » du joueur
Date : 2026-12-16 · Statut : prêt pour /plan
Suite de : `PLAN-espace-sponsor-etape2.md` (QR en caisse, testé en réel le 2026-12-16 : tout fonctionne).

## Vision en 3 lignes
Le commerçant ouvre l'app au comptoir, déjà connecté, et scanne un adhérent en 2 secondes ; le reste du temps, un tableau de bord lisible lui montre ce que le partenariat lui rapporte.
Le joueur trouve dans son menu une rubrique « Avantages » : sa carte prête à montrer et les offres de son club, belles comme des cartes de fidélité.
Rien de nouveau côté base a priori : on habille et on réorganise ce qui marche déjà.

## Pour qui, et ce qui change pour eux
- **Commerçant sponsor** (gérant, souvent seul en boutique). Aujourd'hui : une longue page en liste, le bouton caisse noyé, reconnexion vécue comme une corvée. Demain : un gros bouton « Scanner un client », 4 chiffres clés, un graphique, ses clubs en cartes ; l'app installée sur le téléphone du comptoir s'ouvre directement sur la caisse.
- **Vendeur** (compte vendeur déjà existant) : ne voit que la caisse, comme aujourd'hui, mais plus jolie et en plein écran.
- **Joueur adhérent (15 ans et plus)** : aujourd'hui une carte sur l'accueil, offres en liste. Demain : une rubrique dédiée, la carte en plein écran en une touche, les offres lisibles d'un coup d'œil.
- **Kevin / le club** : un argument de vente concret au renouvellement (« vos adhérents ont fait N achats chez vous »).

## Promesse et différenciation
« Votre partenariat avec le club, mesuré en vrai, scanné en 2 secondes. » Aucune plateforme de club amateur ne relie le sponsoring à des achats réels mesurés : c'est l'argument central, le design doit le mettre en scène (chiffres en grand, évolution mois par mois).

## Parcours et éléments à produire
**Sponsor**
1. Accueil tableau de bord : bouton « Scanner un client » très visible ; 4 chiffres (chiffre d'affaires du mois, achats, panier moyen, remises accordées) avec l'écart au mois précédent ; graphique 12 mois ; clubs en cartes ; derniers achats (sans nom d'adhérent).
2. Navigation simple : Accueil, Caisse, Clubs, Vendeurs, Compte (barre du bas sur téléphone, colonne sur ordinateur).
3. Caisse refaite : plein écran, gros viseur, saisie du montant en grand, confirmation nette, retour automatique au scan après chaque achat.
4. Fiche club : mêmes contenus qu'aujourd'hui (termes, contrat, versements, contreparties, documents, Offre QR, chiffres), réorganisés en onglets ou sections repliables.
5. Guide « Installer sur l'écran d'accueil » en 3 étapes (iPhone, Android, ordinateur).

**Joueur**
1. Entrée « Avantages » dans le menu de gauche.
2. Page Avantages : carte en haut (QR + code court, nom du club), bouton « Afficher ma carte » ; dessous, une carte par offre : logo (sinon initiales sur couleur), nom, remise en très gros, conditions, date de fin, adresse.
3. Accueil : la grande carte quitte l'accueil, remplacée par un petit raccourci « Ma carte avantages » [HYPOTHÈSE].

**Méthode design** : une maquette témoin d'un seul écran (accueil sponsor) validée par Kevin avant le reste ; skill `ui-ux-pro-max` ; respect de `PLAN-design-identite.md` et `~/KIT-CLAUDE-CODE/guide/CONSEILS-BEAUX-SITES.md`.

## Idées signature [IDÉE]
1. **Raccourci « Caisse » sur l'écran d'accueil du téléphone** : l'icône ouvre directement `/caisse`. Le commerçant n'a plus jamais à « aller dans l'app » : c'est un terminal de paiement gratuit.
2. **Carte plein écran façon carte d'embarquement** : fond clair, QR énorme, code court lisible, conseil « montez la luminosité ». Scan réussi du premier coup, même avec un vieux lecteur.
3. **Bilan de partenariat partageable** : sur la fiche club, un encadré « Depuis le début : N achats, X € de chiffre d'affaires apporté par les adhérents » que le sponsor peut montrer ou que le club cite au renouvellement. Le contrat se renouvelle sur une preuve, pas sur une impression.
4. **Ce que j'ai économisé** (joueur) : « Tu as économisé X € cette saison grâce aux partenaires de ton club ». Valorise l'adhésion et le club auprès des parents. [HYPOTHÈSE : la donnée existe par achat ; à vérifier au plan si une fonction SQL de lecture côté joueur est nécessaire.]

## Contraintes (plateforme, existant, budget, délai)
- Existant : `/sponsor` (`DashboardSponsor.jsx`, `src/components/espaceSponsor/`), `/caisse` (`Caisse.jsx`, `caisse/Scanner.jsx`), `avantages/CarteAvantage.jsx` dans l'accueil de `DashboardJoueur.jsx`.
- Chiffres : fonctions SQL du bloc 5 en production. A priori aucun SQL nouveau (sauf idée 4, à confirmer au plan).
- Logos : la colonne `logo_url` existe déjà sur la fiche sponsor, **le club la téléverse** dans `GestionSponsors.jsx`, et la fonction des offres joueur la renvoie déjà. Repli : initiales sur fond de couleur.
- Connexion : la session Supabase est déjà gardée dans le navigateur ; les reconnexions du test venaient de la navigation privée. App déjà installable (PWA).
- Règles étape 2 inchangées : interrupteur éteint, testeurs, aucun nom d'adhérent montré au sponsor, « Moins de 5 » sous le seuil.
- Marques : aucune marque réelle dans maquettes, textes ou captures. Noms fictifs.
- Graphiques : SVG fait main, aucune bibliothèque ajoutée (décision, voir plus bas).
- Pas de commit, push ni déploiement sans « ok » de Kevin ; push sur `main` = production.

## Décisions prises
- Nom de la rubrique joueur : **« Avantages »** (parle au joueur de ce qu'il gagne ; « Partenaires » parle du club).
- Rubrique dans le **menu de gauche** ; sur téléphone, accès par le menu et par le raccourci de l'accueil, pas de place prise dans la barre du bas [HYPOTHÈSE à valider en maquette].
- **Une seule carte QR** pour tous les partenaires du club (comme aujourd'hui).
- Logos : ceux que **le club** téléverse déjà ; pas de téléversement par le sponsor dans ce chantier.
- Graphiques en **SVG fait main** (cohérent avec le bloc 13, zéro dépendance, rendu maîtrisé).
- **Témoin d'abord** : maquette de l'accueil sponsor validée avant de construire.

- **Appareil sponsor : téléphone et ordinateur à égalité.** Chaque écran sponsor (accueil, caisse, fiche club) a deux mises en page soignées ; la maquette témoin montre les deux.
- **Rester connecté : session gardée + guide d'installation en 3 étapes + icône qui ouvre directement `/caisse`.** Pas de mode comptoir verrouillé, aucun changement de sécurité.
- **Ordre : sponsor d'abord** (témoin accueil sponsor, accueil, navigation, caisse, fiche club, installation), **puis joueur** (rubrique Avantages, carte plein écran, raccourci accueil).
- **Vue club des chiffres (Finance) : plus tard**, en réutilisant les composants graphiques de ce chantier.
- Idée 4 « Ce que j'ai économisé » : incluse si le plan confirme qu'aucun SQL nouveau n'est nécessaire ; sinon, bloc SQL séparé en fin de chantier (Opus), à valider par Kevin.

## Questions ouvertes
Aucune.

## Hors périmètre
- Refonte de la vue club des chiffres (Finance) : chantier suivant.
- Mode comptoir verrouillé par code.
- Nouvelles règles de remise, nouveaux types d'offres, paiement dans l'app.
- Téléversement du logo par le sponsor.
- Allongement de la durée de session côté Supabase.
- Allumage de l'interrupteur et validation juriste (suivis dans `PLAN-espace-sponsor-etape2.md`).

## Ce que je dois fournir (accès, textes, photos, logos, comptes)
- Comptes de test existants : sponsor kenza.harroudsilva@gmail.com, joueur kenza.harroudsilva+joueur@gmail.com.
- Un logo fictif de test téléversé par le club sur la fiche sponsor (pour voir le rendu avec et sans logo).
- Un téléphone pour tester l'installation sur l'écran d'accueil et la caisse en vrai.
