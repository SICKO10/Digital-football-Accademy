# BRIEF : Discipline
Date : 2026-11-27 · Statut : prêt pour /plan

## Vision en 3 lignes
Aujourd'hui, Digital Football compte les cartons jaunes et prévient quand un joueur risque une suspension, mais s'arrête là.
Le chantier boucle la chaîne : décision officielle saisie, matchs de suspension à purger, joueur bloqué dans les convocations tant qu'il n'a pas purgé, et un registre discipline pour le club.
Promesse : « plus jamais un joueur suspendu aligné par erreur, plus jamais un match perdu sur tapis vert ».

## Pour qui, et ce qui change pour eux
- **Éducateur** : aujourd'hui il suit les suspensions de tête ou sur Footclubs. Demain, il voit sur la fiche du joueur et dans la grille de convocations « suspendu, reste 1 match », et ne peut pas le convoquer par erreur.
- **Club (dirigeant, secrétaire)** : aujourd'hui les décisions de la commission arrivent par mail ou Footclubs, et personne n'a de vue d'ensemble. Demain, un registre unique : toutes les sanctions du club, par catégorie, et le total des amendes à payer au district.
- **Joueur et parent** : savent clairement « tu es suspendu pour le match de samedi » et quand c'est fini, sans honte publique (visible par lui seul et son staff).

## Promesse et différenciation
Un outil football, pas un logiciel RH : il parle le langage du district (avertissement, exclusion, commission, match purgé) et protège le club d'une faute administrative coûteuse.

## Parcours et éléments à produire
1. **Saisie de la sanction** (éducateur ou club) : joueur, motif (cumul de jaunes, carton rouge, autre), nombre de matchs ou date de fin, montant de l'amende, date de la décision.
2. **Purge automatique** : chaque match officiel joué par l'équipe après la décision fait baisser le compteur « reste N matchs » (règle exacte dans Décisions prises), correction manuelle possible.
3. **Blocage dans la grille de convocations** : joueur suspendu grisé, motif affiché, impossible à cocher sauf forçage confirmé.
4. **Fiche joueur** : bloc Discipline avec historique de la saison (cartons, sanctions, purges).
5. **Registre club** : tableau de toutes les sanctions en cours et passées, filtre par catégorie, total des amendes.
6. **Côté joueur** : la carte d'alerte existante passe de « suspension potentielle » à « suspendu, reste 1 match » quand une décision est saisie.

## Idées signature [IDÉE]
- [IDÉE] **Rappel du carton rouge** : dès qu'un rouge est saisi dans un match, l'éducateur reçoit une alerte « décision de la commission à saisir », pour ne jamais oublier une sanction en attente. Compte parce que c'est exactement l'oubli qui fait perdre un match sur tapis vert.
- [IDÉE] **Bilan fair-play de l'équipe** : nombre de cartons par match comparé au début de saison, visible par le staff. Sert à l'éducateur pour un discours collectif (« on a divisé nos cartons par deux ») et au club pour le challenge fair-play du district.
- [IDÉE] **Charte et sanctions internes** : le club écrit sa charte (retards, comportement, respect de l'arbitre), le joueur et le parent la valident une fois par saison, et l'éducateur peut noter un écart interne (non officiel, jamais mélangé aux sanctions du district). Compte parce que c'est le vrai quotidien des éducateurs en football amateur.

## Contraintes (plateforme, existant, budget, délai)
- Existant à réutiliser : `src/lib/disciplineCartons.js` (règle des 3 mois, état menace / trois), alertes dans `AlertesPanel.jsx` et `joueur/ListeAlertes.jsx`, cartons saisis dans les stats de match (`cartons_jaunes`, `cartons_rouges`), `categories/GrilleConvocations.jsx`.
- Nouvelle table en base pour les sanctions : migration Supabase, sauvegarde manuelle avant, droits RLS par club et catégorie.
- Règles FFF variables selon ligue et district : on ne calcule jamais une suspension tout seul, on enregistre la décision officielle (principe déjà en place).
- Pas de paiement, pas d'email dans ce chantier.
- Nouvelles tables : sanctions officielles, chartes, validations de charte, écarts internes. Chaque nouvelle colonne modifiable = GRANT update dans le même SQL. SQL écrit en Opus, exécuté par Kevin après sauvegarde (`~/Sauvegardes-DigitalFootball/sauvegarder.sh`).
- Mineurs : données de comportement sensibles, à garder factuelles ; mention à ajouter dans `RgpdJoueur.jsx`.

## Impact sur le plan existant
Aucun conflit avec les chantiers en cours. Touche les fichiers partagés `AlertesPanel.jsx`, `joueur/ListeAlertes.jsx`, `categories/GrilleConvocations.jsx` et la fiche joueur : à faire après la fin des blocs en cours sur ces fichiers (fiches d'évaluation bloc 11b).

## Décisions prises
- Une sanction officielle n'existe que si quelqu'un la saisit : l'outil ne déclare jamais un joueur suspendu de lui-même.
- **Périmètre (Kevin, 2026-11-27)** : officiel (sanctions du district) ET charte interne. Les deux restent séparés partout : jamais un écart interne compté ou affiché comme une sanction officielle.
- **Saisie (Kevin)** : l'éducateur de la catégorie et le club peuvent saisir et modifier une sanction officielle. Le club voit tout dans son registre ; l'éducateur voit ses catégories.
- **Convocations (Kevin)** : joueur suspendu bloqué par défaut, grisé avec le motif et « reste N matchs ». L'éducateur peut forcer après une confirmation explicite ; le forçage est noté (qui, quand) et visible du club.
- **Accès (Kevin)** : tous les clubs et éducateurs, affiliés ou non, sans offre payante. Éducateur non affilié : il gère ses joueurs seul, sans registre club.
- **Purge (décision Claude)** : un match compte comme purgé quand c'est un match officiel (championnat ou coupe, pas amical ni tournoi) de l'équipe du joueur, daté après la décision, avec un score saisi, et où le joueur n'apparaît pas sur la feuille. L'éducateur peut corriger le compteur à la main (cas d'une autre équipe du club, d'un match reporté). Une sanction « jusqu'au JJ/MM » se termine à la date, sans compter les matchs.
- **Lien avec les cartons (décision Claude)** : quand le compteur de jaunes arrive à 3, ou qu'un rouge est saisi, une alerte « décision à saisir » apparaît chez l'éducateur et le club, avec un bouton qui pré-remplit la sanction. L'alerte disparaît quand la sanction est saisie ou marquée « pas de sanction ».
- **Amendes (décision Claude)** : montant saisi à la main, total par catégorie et par saison dans le registre club. Aucun paiement, aucun lien avec Stripe ni la trésorerie du club pour l'instant.
- **Visibilité officielle (décision Claude)** : le joueur et ses parents liés voient uniquement ses propres sanctions. Les coéquipiers ne voient rien.
- **Charte (décision Claude)** : une charte par club (écrite par le club, une version par saison) ; un éducateur non affilié peut écrire la charte de son équipe. Le joueur, ou le parent pour un mineur, la valide une fois par saison depuis son espace ; l'éducateur voit qui a validé.
- **Écarts internes (décision Claude)** : l'éducateur note un écart (retard, absence non prévenue, comportement, matériel, autre) avec une conséquence choisie dans une liste courte (rappel oral, banc au prochain match, autre). Pas de texte libre visible par la famille, pour éviter les écrits blessants sur des mineurs ; un commentaire interne au staff est possible. Le joueur et ses parents voient l'écart et la conséquence.
- **Bilan fair-play** : retenu, à la fin du chantier, visible du staff et du club seulement.
- **Emails et notifications** : aucun email dans ce chantier. Les alertes passent par les panneaux existants (`AlertesPanel`, `ListeAlertes`).

## Questions ouvertes
Aucune bloquante. Points à confirmer au bloc concerné : vocabulaire exact des motifs une fois l'exemple de décision fourni (sinon liste générique : cumul d'avertissements, exclusion directe, comportement envers l'arbitre, autre).

## Hors périmètre
- Connexion automatique à Footclubs ou aux PV de la FFF (pas d'accès public fiable).
- Paiement des amendes en ligne, lien avec la trésorerie du club.
- Pièce jointe (PV de la commission) : demande un espace de stockage privé, à reproposer plus tard.
- Emails ou notifications push.
- Calcul automatique de la durée d'une suspension selon le barème.

## Ce que je dois fournir (accès, textes, photos, logos, comptes)
- Facultatif : un exemple réel (anonymisé) de décision de commission, pour coller au vocabulaire. À défaut, liste générique de motifs.
- Facultatif : un exemple de charte de club existante. À défaut, un modèle de charte proposé par Claude, que le club modifie.
- Un compte club et un compte éducateur rattaché pour tester (le club test deabreu.amorim+club@ existe).
