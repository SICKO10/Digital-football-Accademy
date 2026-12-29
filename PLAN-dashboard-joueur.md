# PLAN : dashboard joueur, cadre commun et lisibilité (6 lots)
Date : 2026-12-29 · Écrit par Claude (Sonnet 5.5) après lecture du code et lecture seule de la production.
Statut : PLAN ÉCRIT et décisions de Kevin reçues (2026-12-29). Rien n'est modifié dans le code. J'attends « ok lot 1 ».

## Règles de travail (reprises de ta consigne)
- Aucun commit, aucun push, aucun déploiement, aucune migration exécutée par moi. Si une donnée doit être lue ou corrigée : fichier SQL de lecture d'abord, correctif séparé que tu lances toi-même, avec fichier d'annulation, conventions des `supabase_*.sql`.
- Avant de toucher un fichier : copie dans `backups/dashboard-joueur-20261229/`.
- Aucune fonction ne disparaît. Les ids d'onglet ne changent pas (`dashboard`, `equipe`, `annonces`, `competition`, `entrainement`, `preparation_tactique`, `prep_physique`, `nutrition`, `analyses`, `coach`, `mes_stats`, `profil`, `certif`, `equipement`, `avantages`, `sante`, `messages`, `clubs`) : liens profonds, notifications et guide d'accueil (OnboardingGuide) continuent de marcher.
- Tokens de design (`tokens.js`, `useColors`), clair et sombre, tutoiement, ordinateur et téléphone 375 px, pas d'emoji dans les nouveaux boutons ou libellés.
- Branche `navItems` / `isPro` uniquement. La branche « affilié » (environ lignes 2276 à 3600 de `DashboardJoueur.jsx`) est abandonnée : on n'y touche pas.
- Fin de chaque lot : `npm run build`, résumé, liste de tests pour `npm run dev`, puis j'attends ton « ok ». Je n'ai pas de navigateur : le contrôle visuel est à toi.
- Textes visibles : français simple, pas de tiret long ni moyen. Les textes neufs passent par `t()` avec les 6 langues (fr, en, pt, es, it, de) quand la page le fait déjà. Beaucoup de libellés existants de ce dashboard sont écrits en français en dur (ex. « Avantages », « Entraînement », les sur-titres) : je ne les convertis pas, sauf ceux que je réécris.

## Ce que j'ai trouvé, et les écarts avec ton texte
1. **L'Accueil n'a déjà plus de grand titre.** Les grands titres de 72 px (48 px sur téléphone) viennent du composant `EnTetePage` et sont sur 13 autres pages (Mon équipe, Compétition, Mon profil, Avantages, Nutrition, Analyses, Certification, Préparation physique, Entraînement, Préparation tactique, Équipement, Actualités, Mes statistiques). L'Accueil a la bannière du club puis la carte joueur. Donc le lot 1 supprime le grand titre partout, et l'Accueil n'a rien à perdre.
2. **L'Accueil a déjà « l'affiche du prochain match » en premier** (chantier v3, `AfficheMatch`), mais seulement pour un match. La séance du jour (`SeanceAccueil`) est plus bas. Le lot 2 les réunit sous « Ton prochain rendez-vous ».
3. **Le bandeau partenaire ne s'affiche que sur l'Accueil** (`SponsorsBar`, fixe en bas, 68 px de haut sur ordinateur, 56 px sur téléphone). Il est partagé avec les dashboards club et éducateur : toute retouche doit rester sans effet chez eux. Il disparaît tout seul quand le club n'a aucun sponsor, donc la place réservée doit disparaître aussi.
4. **Le bouton d'aide flottant (`FloatingHelper`) tient compte de la barre basse du téléphone, mais pas du bandeau partenaire.** Sur l'Accueil, il peut donc se superposer au bandeau. Je ne peux pas le confirmer sans écran : c'est à vérifier au lot 1.
5. **Aucun joueur n'a de date de naissance sur son profil** (0 sur 87 comptes joueur, lecture faite en production le 2026-12-29). Le lot 6 tel que tu l'as écrit ne peut pas fonctionner : voir le lot 6.
6. **Le poste vient de plusieurs sources** : voir le lot 4.
7. **Les offres de la page Avantages : une offre est au nom du sponsor « Digital Football » (10 %, publiée)**, une autre « test sponsor » (5 %), une troisième « loc to loc » (10 %). « Digital Football » et « test sponsor » ressemblent à des données de test. Je n'y touche pas : à toi de dire si elles restent.
8. **`CarteAvantage` vouvoie** (« Vos avantages », « Montez la luminosité », « Votre carte ») alors que ta règle est le tutoiement. Ce composant est aussi utilisé dans le dashboard éducateur : à traiter au lot 3, avec un contrôle chez l'éducateur.

## Lot 1 : cadre commun (toutes les pages)
Statut : FAIT, commité (b89340c, pas poussé), validé par Kevin (« ok lot 1 »). Journal en bas du plan.
Modèle conseillé : Sonnet 5.5, effort medium. Le plus gros lot, à faire en 2 sessions si la barre « 5h » dépasse 30 %.
- **Largeur unique** : aujourd'hui 980 px presque partout, mais 960 (Préparation physique, Recruteurs), 820 (Certification), 1100 (Clubs), et AUCUNE limite sur Mon équipe, Compétition, Entraînement, Préparation tactique, Mes statistiques, Équipement, Actualités. Je pose un seul conteneur (`max 1200 px`, centré) autour de toutes les pages dans `<main>`, et les onglets de rubrique (lignes 3930 à 3945) prennent la même largeur. Les enveloppes propres à chaque page sont retirées.
- **En-tête compact** : `EnTetePage` garde ses propriétés (kicker, titre, sousTitre, accentMot, droite, style) mais passe en mode compact par défaut : sur-titre petit, titre environ 32 px, une ligne de description, plus de grand cadre ni de fond dégradé. Les 13 appels sont automatiquement mis à jour. L'option « accentMot » (dernier mot en couleur) est gardée.
- **Bandeau partenaire et aide flottante** (décision n°1) : le bandeau reste fixe, visible, et défile ; il est rendu plus agréable (transition douce, lisibilité sur téléphone). La place sous le contenu est réservée uniquement quand un sponsor existe (`SponsorsBar` gagne une propriété facultative qui signale « je suis affiché », sans effet pour club et éducateur), et le bouton d'aide est remonté au-dessus du bandeau. Comptage des affichages et des clics inchangé.
- **Libellé du compte** : le menu affiche `profil?.plan` brut (ligne 3868 : `JOUEUR_PRO` via les majuscules du style). Je crée une petite fonction `libelleCompte(plan)` : « Joueur · Pro », « Joueur · Starter » (joueur_starter, décidé), et un libellé propre pour les autres plans (éducateur, club, recruteur, fan).
- **Boutons principaux** : `st.btnSolid` est déjà dans la couleur du club. Les écarts : 8 boutons à fond `accent.blue`, `accent.amber` ou `accent.info` dans `DashboardJoueur.jsx`, 1 dans `EquipementJoueur.jsx`, 1 dans `NutritionAccueil.jsx`, et le bouton de `EmptyState` (couleurs figées du fichier `tokens`, donc il ne suit ni le thème clair ni la couleur du club). Je les passe sur `accent.brand` avec `accent.onBrand` pour le texte. Les boutons désactivés (ex. « Rejoindre » sans code, « Mes stats » sans fiche) restent lisibles (opacité moins forte) et affichent une phrase qui dit pourquoi, au lieu d'être seulement grisés.
- **États vides** : `EmptyState` existe déjà (`src/components/EmptyState.jsx`, utilisé pour les matchs et notifications). Je le complète : icône lucide au lieu d'emoji, couleurs du thème, phrase « ce que tu trouveras ici », action facultative. Je l'applique à Entraînement, Préparation physique (dont Tests physiques), Analyses, Équipement, Actualités et aux autres pages vides que je trouverai à la lecture de leurs composants (pas encore lus en détail : `SeanceDuJourJoueur`, `PrepPhysiqueJoueur`, `AnalysesJoueur`).
- Fichiers : `src/pages/DashboardJoueur.jsx`, `src/components/joueur/EnTetePage.jsx`, `src/components/EmptyState.jsx`, `src/components/SponsorsBar.jsx` (propriété facultative), `src/components/FloatingHelper.jsx` (décalage), nouveau `src/lib/libelleCompte.js`, `src/components/joueur/EquipementJoueur.jsx`, `src/components/joueur/NutritionAccueil.jsx`, `src/lib/translations.js` (nouveaux textes).

## Lot 2 : Accueil
Modèle conseillé : Sonnet 5.5, effort medium.
- **« Ton prochain rendez-vous »** : nouveau bloc en tête, sous la carte joueur, qui montre le plus proche entre le prochain match (`matchAffiche`, `widgetProchainEnt` pour l'entraînement) : date, heure, lieu, bouton vers le détail. La réponse à la convocation de `AfficheMatch` (présent / absent) doit rester accessible : je ne la supprime pas. Décision n°3 : le plus proche dans le temps.
- **Carte profil plus compacte** (`EnTeteJoueur`) : moins de hauteur, mêmes informations. Je lirai le composant au démarrage du lot.
- **Planning de la semaine** (`SondageSemaine`, mode joueur) : la grille est faite de 7 colonnes de 176 px minimum (1232 px au total), donc elle défile à l'horizontale même à 1200 px. Je réduis la largeur minimale pour que les 7 jours tiennent sur ordinateur, et sur téléphone je passe à une liste verticale. Ce composant sert aussi à l'éducateur : tout changement est limité au mode joueur ou testé chez l'éducateur.
- **Légende** : « P A B M C » veut dire Présent, Absent, Blessé, Malade, Convoqué (`OPTIONS_SONDAGE`). Aujourd'hui les mots sont cachés sur ordinateur (classe `legende-label`) et ne s'affichent qu'au survol ou sur téléphone. Je les affiche toujours en toutes lettres, et les petits boutons gardent un libellé accessible.
- Alertes (`ListeAlertes`) et carte Avantages : inchangées, et plus masquées par le bandeau grâce au lot 1.
- Fichiers : `DashboardJoueur.jsx` (bloc Accueil), `src/components/joueur/AfficheMatch.jsx`, nouveau `ProchainRendezVous.jsx`, `EnTeteJoueur.jsx`, `src/components/SondageSemaine.jsx`, `src/index.css` (si la classe de légende y est), `translations.js`.

## Lot 3 : Mon équipe et Avantages
Modèle conseillé : Sonnet 5.5, effort medium.
- **Mon équipe** (`DashboardJoueur.jsx`, vers les lignes 5237 à 5330) : la case « Rejoindre une équipe » est toujours en haut. Si le joueur a au moins une affiliation acceptée, elle devient un petit lien « Rejoindre une autre équipe » qui déplie la case (un joueur peut être dans 2 équipes, la fonction reste). Le bouton plein largeur « Mes stats » sous chaque éducateur passe en bouton secondaire discret.
- **Avantages** (`CarteAvantage`) : « Activer mes avantages » dans la couleur du club. Une fois activé, la carte en page montre un QR de 200 px dans une carte de 420 px : je l'agrandis (environ 280 px, texte du code court plus gros) et je garde le mode « Afficher ma carte » en plein écran, qui existe déjà (QR jusqu'à 320 px). Passage au tutoiement dans tout le composant, avec contrôle de la version éducateur. Les offres de test restent visibles (décision n°7).
- Fichiers : `DashboardJoueur.jsx`, `src/components/avantages/CarteAvantage.jsx`, `translations.js`.

## Lot 4 : Moi
Modèle conseillé : Sonnet 5.5, effort medium (Opus seulement si une fonction SQL devient nécessaire, voir ci-dessous).
- **Poste : les sources, aujourd'hui**
  1. `equipe_joueurs.poste` : la fiche d'effectif saisie par l'éducateur. Dans le dashboard, c'est `poste_equipe` de l'affiliation. C'est lui qui donne « Défenseur central » sur Mes statistiques et sur la carte.
  2. `profiles.poste` : le poste que le joueur a rempli lui-même. C'est lui que lit la carte d'identité de l'Accueil (`EnTeteJoueur` lit seulement `profil?.poste`), d'où « Milieu ».
  3. `nutrition_profil.poste` : le poste de la Nutrition, rempli à part, avec « milieu » par défaut.
  4. `demande.poste` sur chaque analyse vidéo : le poste tapé au moment de la demande (c'est un historique, normal qu'il diffère).
  5. Dans les statistiques, un poste vide retombe sur « Milieu » pour choisir les critères à afficher.
- **Proposition : source unique** dans `src/lib/postes.js` : une fonction `posteAffiche(poste_equipe, profil.poste)` qui rend le poste de l'éducateur d'abord, puis celui du profil, puis rien (jamais « Milieu » inventé). Utilisée par la carte de l'Accueil, Mes statistiques, la carte joueur, les Analyses et le menu de la Nutrition (préremplissage). Les valeurs en base ne sont pas modifiées. Cela suit ta règle déjà posée : le poste de l'éducateur prime. Les postes déjà différents en base restent différents, seul l'affichage change.
- **Mes statistiques** (`src/pages/MesStats.jsx`) : les trois pastilles « Mon profil / Saisir un match / Historique » et le bouton « Saisir un match » du bloc vide font doublon avec l'entrée centrale « Saisir mon match » du menu et avec l'onglet Moi. Je retire « Mon profil » (c'est la vue par défaut) et « Saisir un match » des pastilles, et je garde « Historique » et « Classements et stats de l'équipe ». La vue de saisie reste atteignable depuis le menu et depuis l'Accueil. Je ne retire le bouton du bloc vide que s'il est vraiment redondant, à voir à l'écran.
- **Mon profil** : une hauteur commune (44 px) pour les champs texte et les listes déroulantes, par un seul style partagé (`inputStyle`, ligne 2003 et celui de la page profil).
- **Certification et Équipement** : seulement le cadre du lot 1.
- Fichiers : `src/lib/postes.js`, `src/components/joueur/EnTeteJoueur.jsx`, `src/pages/MesStats.jsx`, `DashboardJoueur.jsx`, `src/components/NutritionDashboard.jsx` (préremplissage seulement), `src/components/joueur/AnalysesJoueur.jsx`.

## Lot 5 : Progresser
Modèle conseillé : Sonnet 5.5, effort medium.
- **Préparation tactique** (`PreparationTactiqueJoueur.jsx`, ligne 167) : les pastilles utilisent `court` de `src/constants/phasesJeu.js` (« Constr. méd. », « Trans. OFF-DEF »). Le fichier contient déjà `long` : « Construction médiane », « Transition offensive vers défensive »... Je passe sur `long`, dans une rangée de pastilles qui défile sans barre visible (avec un léger fondu sur les bords), et une liste déroulante sur téléphone.
- **Analyses** : la vraie miniature existe déjà pour les liens YouTube et les vidéos Cloudinary (`miniatureDe`). Les autres liens (Google Drive, Veo...) n'ont pas d'image accessible, d'où l'icône. Je vérifierai sur ton compte quels liens affichent l'icône ; si tu as un exemple de lien sans miniature, dis-moi lequel, sinon je laisse l'icône pour ceux-là.
- **Entraînement et Préparation physique** : états vides du lot 1.
- Fichiers : `PreparationTactiqueJoueur.jsx`, `src/components/joueur/AnalysesJoueur.jsx`, `PrepPhysiqueJoueur.jsx`.

## Lot 6 : Nutrition et mineurs (sensible)
Modèle conseillé : **Opus 5.5**, effort high, pour la règle et les droits ; l'affichage ensuite en Sonnet. Aucune suppression de donnée.
- **Règle retenue (à confirmer, voir « Point 5 reformulé »)** : l'âge saisi par le joueur dans sa Nutrition ou la date de la fiche d'effectif, le plus jeune des deux si contradiction ; pas d'âge connu, pas de chiffres. La fonction SQL de lecture n'est nécessaire que pour la fiche d'effectif.
- **Problème de départ** : la date de naissance du profil est vide pour les 87 joueurs. Autres sources trouvées en lecture seule : `equipe_joueurs.date_naissance` (72 lignes sur 189, dont 27 liées à un compte joueur), `avantages_dates_naissance` (1 ligne), `nutrition_profil.age` (1 ligne). La seule source solide est la fiche d'effectif de l'éducateur, et un joueur ne la lit peut-être pas : il faudra probablement une petite fonction SQL en lecture, `joueur_est_mineur`, qui regarde ces sources dans l'ordre et rend oui, non ou inconnu (pas la date elle-même). Je l'écrirais en fichier SQL à part, à lancer par toi.
- **Joueur mineur** : masquer par défaut l'objectif chiffré de calories, le compteur de kcal (Plan, Journal, Recettes) et l'onglet « Poids ». La page met en avant les repères simples : repas la veille et le jour du match, récupération, hydratation, recettes, éducation (`NutritionDashboard.jsx`, onglets Plan, Journal, Recettes, Éducation, Rapport, Poids).
- **Joueur majeur** : fonctionnement actuel.
- **Réglage éducateur ou club (validé le 2026-12-29)** : une petite table `nutrition_reglages_joueur` (joueur, « chiffres autorisés » oui ou non, qui l'a décidé, date). L'éducateur du joueur ou son club peut réactiver les chiffres au cas par cas si un professionnel de santé le demande. Pas de champ libre pour un motif, afin de ne stocker aucune donnée de santé. Droits : lecture par le joueur concerné, écriture par son éducateur affilié ou son club. Rien n'est créé avant le lot 6.
- Les données existantes (profil nutrition, journal, poids) ne sont ni supprimées ni modifiées : seul l'affichage change.
- Fichiers : `NutritionDashboard.jsx`, `NutritionAccueil.jsx`, `NutritionIntro.jsx`, nouveaux fichiers `supabase_nutrition_mineurs.sql`, `..._verification.sql`, `..._ANNULATION_NE_PAS_EXECUTER.sql`.

## Décisions de Kevin (2026-12-29)
1. **Bandeau partenaire** : il reste fixe et visible en permanence, il défile (rotation des sponsors) et doit être plus agréable à l'oeil, car il génère des revenus. Place réservée sous le contenu seulement quand un sponsor existe, bouton d'aide remonté au-dessus. Lot 1 : soigner son rendu (transition douce entre sponsors, hauteur et lisibilité sur téléphone, bouton d'aide jamais dessus) sans toucher au comptage des affichages ni aux clics. Les dashboards club et éducateur gardent le bandeau tel qu'il est, sauf amélioration purement visuelle validée par toi.
2. **Largeur** : 1200 px, validé.
3. **Prochain rendez-vous** : le plus proche dans le temps entre match et entraînement, le match en relief s'il y a une convocation (au choix de Claude, validé).
4. **Libellé du plan gratuit** : « Joueur · Starter ». Donc « Joueur · Pro » et « Joueur · Starter ».
5. **Mineurs** : à confirmer, voir la proposition ci-dessous (l'âge saisi par le joueur dans sa Nutrition ou la date de l'éducateur, sans question de plus).
6. **Réglage éducateur ou club** : validé, table dédiée, aucune donnée de santé stockée (pas de motif, pas de champ libre). Le code reste à écrire au lot 6, avec fichier SQL lancé par Kevin.
7. **Offres de test** (« Digital Football », « test sponsor ») : elles restent visibles, rien à toucher.
8. **Tutoiement de `CarteAvantage`** : validé, y compris chez l'éducateur.

### Point 5 reformulé (mineurs)
Le sujet n'est pas une information importante qui manquerait : c'est une protection. Pour un joueur de moins de 18 ans, afficher « ton objectif : 2 600 kcal » et suivre son poids chaque semaine peut pousser à se restreindre ou à se comparer, ce que les professionnels de santé déconseillent. Le lot 6 cache donc ces chiffres aux mineurs. Le seul problème technique : l'app ne connaît pas l'âge de presque tous les joueurs. Proposition simple, sans question de plus : on prend l'âge que le joueur saisit lui-même dans sa Nutrition (la page le demande déjà, avant d'afficher le moindre chiffre), ou la date de naissance de la fiche d'effectif de l'éducateur ; si les deux existent et se contredisent, on retient le plus jeune. Tant que ni l'un ni l'autre n'existe, la page montre le formulaire de départ, donc aucun chiffre. Limite assumée : un joueur peut saisir un âge faux ; l'éducateur peut alors régler le cas par le réglage du lot 6.

## Ordre et marche à suivre
1. Lot 1, puis ton contrôle visuel, puis « ok ».
2. Lots 2, 3, 4 et 5 dans cet ordre.
3. Lot 6 en dernier, en Opus, après ta confirmation de la règle du point 5.
Pour chaque lot : `/clear`, `/model sonnet` (`/model opus` pour le lot 6), `/effort medium`, puis « lot N du PLAN-dashboard-joueur.md ». La commande `/bloc N PLAN-dashboard-joueur.md` marche aussi si tu veux la méthode habituelle.

## Avancement
- 2026-12-29 : plan écrit, aucun fichier du code touché, aucune sauvegarde faite (rien à sauvegarder). Lectures en production (SELECT seulement) : colonnes de `profiles_public`, dates de naissance, offres Avantages.

- 2026-12-29 : **lot 1 FAIT côté code (Sonnet 5.5, effort medium)**. Sauvegardes dans `backups/dashboard-joueur-20261229/` (8 fichiers).
  - **Cadre** : nouveau `src/lib/cadrePage.js` (1200 px, centré, marges 16 px téléphone / 24 40 px ordinateur). Appliqué à l'Accueil, aux onglets de rubrique, Mon équipe, Compétition, Entraînement, Préparation tactique, Préparation physique, Nutrition, Analyses, Mes statistiques, Équipement, Actualités, Avantages, Mon profil, Certification, Clubs, Recruteurs. Les largeurs 960, 820 et 1100 ont disparu.
  - **En-tête compact** : `EnTetePage` réécrit (sur-titre 12 px, titre 32 px, 28 px sur téléphone, une ligne de description, simple filet dessous, plus de cadre ni de fond). Les 13 appels en profitent sans modification.
  - **Libellé du compte** : nouveau `src/lib/libelleCompte.js`, utilisé dans le menu et dans « Plan actif » (« Joueur · Pro », « Joueur · Starter », « Éducateur », « Recruteur »...).
  - **Bandeau partenaire** : reste fixe et visible. `SponsorsBar` gagne `onPresence` (hauteur occupée, 0 sans sponsor) et `tutoiement` (« de ton club »). Il s'arrête quand la souris est dessus, affiche une fine ligne qui se remplit pendant les 5 secondes de chaque sponsor, un libellé « Partenaire » sur téléphone, et respecte la réduction de mouvement. Aucune modification du comptage des affichages ni des clics. Chez le joueur : place réservée sous le contenu seulement quand un sponsor existe, et le bouton d'aide est remonté de la hauteur du bandeau (avant, il le recouvrait). Club et éducateur : aucun changement (propriétés facultatives non passées).
  - **Boutons** : « Soumettre la demande » de Certification, « Voir ma fiche » (Mon équipe), « J'ai récupéré mon équipement » et le bouton des états vides passent en couleur du club (`accent.brand`, texte `accent.onBrand`). Bouton de Certification désactivé : plus lisible (opacité 0,55, curseur interdit) et une phrase dit pourquoi (niveau et saison à choisir, ou nombre de feuilles manquantes).
  - **États vides** : `EmptyState` accepte `Icone` (icône lucide, sans emoji) et suit le thème et la couleur du club. Appliqué à Préparation physique (« Aucun programme actif », « Aucun test physique enregistré ») ; Entraînement, Actualités et Équipement l'utilisaient déjà.
  - **Écarts avec le plan** : (1) `FloatingHelper.jsx` n'a pas eu besoin d'être modifié (sa propriété `decalageBas` suffisait). (2) Les nouveaux textes (raison du bouton, états vides, libellés) sont en français en dur, comme les textes voisins de ces fichiers : pas de clés `t()` ajoutées. (3) Reste en l'état volontairement : états vides d'Analyses (carte « Comment ça marche »), boutons « Rejoindre » et « Mes stats » de Mon équipe (lot 3), liens ambre de classement externe.
  - **Vérifié** : build OK ; 2 nouveaux tests (`tests/dashboardJoueurCadre.test.js`) ; `npm test` 779 réussis et 10 échecs, les mêmes que depuis le début (catalogue d'outils, Stripe), sans lien ; rendu serveur de l'en-tête (32 px et 28 px sur téléphone, plus de 72 px), de l'état vide avec icône et bouton, et des libellés ; ESLint : aucune variable inutilisée ni indéfinie.
  - **Pas testé** : aucun écran réel (pas de navigateur) : largeur et marges sur toutes les pages, bandeau partenaire avec 0, 1 et plusieurs sponsors (place réservée, bouton d'aide remonté, pause au survol, ligne de progression), clair et sombre, téléphone 375 px.

## Reste à finir
- Lot 1 : validé et commité (b89340c). Push = production, seulement sur le « push » de Kevin. Lots 2 à 6 : à faire, prochain = lot 2 (Accueil).
- (ancien) Tout. Réponses de Kevin reçues le 2026-12-29 (voir « Décisions »), sauf confirmation du point 5. Attente de son « ok lot 1 ».
