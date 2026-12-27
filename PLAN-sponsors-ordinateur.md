# PLAN : Finance > Sponsors, version ordinateur plus simple
Date : 2026-12-26 · Statut : blocs 1 à 3 faits (contrôle visuel par Kevin, puis commit et push sur son « ok »)
Suite de PLAN-sponsors-mobile.md (mobile en production : 68f991e, eb89f54, 33ac6cb).
Règles : interface seulement (aucune migration, aucune donnée, aucune fonction SQL), au-dessus de 768 px. Le mobile ne change pas. Sauvegarde dans `backups/sponsors-ordinateur-<AAAAMMJJ>/` avant toute modification. Pas de commit ni de push sans « ok ».

## Ce qui alourdit l'écran actuel (captures du 2026-12-26)
- Les mêmes chiffres trois fois : 4 cartes (actifs, budget, encaissé, restant), puis « Objectif saison » (17 000 / 27 500, 62 %, 10 500 restant).
- 8 boutons de rubrique + saison + « + Ajouter un sponsor » sur une seule ligne.
- « Actions rapides » répète la navigation (« Ajouter un sponsor », « Gérer les niveaux »).
- « Derniers sponsors » répète l'onglet Sponsors, avec un badge « Non défini » trompeur quand le contrat vaut 0 €.
- Un encadré « Alertes » pleine largeur pour une seule ligne.
- Onglet Sponsors : une grande carte par sponsor avec 4 boutons chacune (Lien, Paiement, Modifier, Supprimer).

## Direction proposée (choix par défaut, à confirmer)
1. **Navigation** : onglets soulignés sur une ligne, comme « Budget / Sponsors » au-dessus : Accueil · Sponsors · Prospects · Contreparties · Statistiques. Niveaux, Offres et Valorisation passent dans un bouton « Réglages ⌄ » (on les règle une fois par saison). À droite : la pastille de saison et un seul bouton « + Sponsor » (« + Prospect » sur l'onglet Prospects).
2. **Accueil** sur deux colonnes :
   - Gauche (large) : un seul bandeau « Objectif de la saison » (encaissé en grand, sur budget, %, une jauge, « Reste à encaisser · N sponsors actifs »), puis le tableau « Sponsors de la saison » (rond logo/initiales, nom, niveau, reçu / contrat avec petite jauge, fin de contrat ; « Contrat à saisir » en rouge à la place de « Non défini »). Un clic ouvre la fiche.
   - Droite (étroite) : « À faire » qui fusionne alertes et actions (même logique que l'Accueil mobile), puis « Par niveau » en version compacte (nom, montant, une barre fine).
   - « Relancer les sponsors » et « Exporter le rapport » deviennent deux petits boutons discrets en tête du tableau. « Actions rapides » et « Derniers sponsors » disparaissent.
3. **Onglet Sponsors** : le même tableau, avec les filtres Tous / À encaisser / Payés. Un clic ouvre la fiche dans un **panneau latéral à droite** (la liste reste visible à gauche). [IDÉE] Le panneau réutilise tel quel le contenu de la fiche mobile (`FicheSponsorMobile`) : une seule fiche à maintenir, mêmes actions partout.
4. **Prospects** : on garde les colonnes par étape (sur ordinateur elles tiennent), en allégeant les cartes (nom, montant, relance en rouge si dépassée) et en retirant les majuscules des titres de colonne.
5. **Statistiques** : la même logique que le mobile (une période 7 jours · 30 jours · 12 mois, une ligne de chiffres, un graphique, la liste par sponsor), en plus large.
6. Moins de majuscules partout, sauf les petites étiquettes de section du design existant.

## Blocs
- Bloc 1 : navigation + Accueil (gauche et droite). Sonnet, effort medium. **FAIT 2026-12-26** (contrôle visuel par Kevin à faire).
- Bloc 2 : onglet Sponsors (tableau + panneau latéral qui réutilise la fiche). Sonnet, effort high (à ne pas rater : suppression, paiement, invitation, offre QR). **FAIT 2026-12-26** (contrôle visuel par Kevin à faire).
- Bloc 3 : Prospects allégés + Statistiques. Sonnet, effort medium. **FAIT 2026-12-27** (contrôle visuel par Kevin à faire).
Chaque bloc : `npm run build`, contrôle en 1280 px et 1440 px, clair et sombre, puis je te dis quoi regarder.

## Questions ouvertes (réponses de Kevin)
- Niveaux, Offres et Valorisation dans « Réglages ⌄ » : oui / non ?
- Fiche en panneau latéral (recommandé) ou en pleine page ?
- « Par niveau » sur l'Accueil : on le garde en compact (recommandé) ou on le retire ?

## Journal
- 2026-12-26 · Opus 5.5 · direction et blocs écrits d'après les captures ; rien modifié dans le code.
- 2026-12-26 · Sonnet 5.5 · bloc 1 fait. Réponses aux 3 questions prises par défaut (Réglages en menu, fiche en panneau latéral au bloc 2, Par niveau compact). Nouveaux fichiers : sponsors/ordinateur/NavSponsorsOrdinateur.jsx, AccueilSponsorsOrdinateur.jsx, sponsors/texteAlerte.js (phrase d'alerte partagée avec le mobile). GestionSponsors.jsx : ancien en-tête et ancien accueil ordinateur retirés, imports inutiles supprimés. Sauvegarde : backups/sponsors-ordinateur-20261226/. Build OK, lint sans nouvelle erreur. Pas de contrôle visuel automatique (connexion club requise). Un clic sur un sponsor de l'Accueil ouvre l'onglet Sponsors actuel ; le panneau latéral vient au bloc 2.
- 2026-12-26 · Sonnet 5.5 · bloc 2 fait. Nouveau : sponsors/ordinateur/ListeSponsorsOrdinateur.jsx (tableau, filtres Tous / À encaisser / Payés, tri en cliquant les en-têtes « Reçu / contrat » et « Fin de contrat » pour garder l'ancien tri date de fin / montant ; le tableau passe à 2 colonnes quand le panneau est ouvert). GestionSponsors.jsx : panneau latéral sticky de 440 px qui affiche FicheSponsorMobile (mêmes fonctions : modifier, supprimer, paiement, lien, renouvellement, contreparties, espace sponsor, offre QR, chiffres caisse) ; anciens SponsorCard, StatutBadge et tri inline supprimés. FicheSponsorMobile : 3 props optionnelles (variante="panneau" : croix à la place de la flèche, sans marge basse ; roleLabel ; contactRoleLabel), le mobile reste identique. Perdu volontairement par rapport à l'ancienne carte : badge Payé/Partiel/En attente (remplacé par la jauge et le filtre). Sauvegarde : backups/sponsors-ordinateur-bloc2-20261226/. Build OK ; lint : plus aucune erreur nouvelle (restent 2 anciennes sur les useEffect de chargement). Pas de contrôle visuel automatique (connexion club requise).
- 2026-12-27 · Sonnet 5.5 · bloc 3 fait. Nouveau : sponsors/ordinateur/ColonnesProspectsOrdinateur.jsx (6 colonnes qui se partagent la largeur au lieu de 260 px fixes, titres sans majuscules, carte = nom, montant, relance en rouge si dépassée ; secteur, probabilité et prochaine action retirés de la carte, ils restent dans la fiche). StatsSponsors.jsx : une seule version pour mobile et ordinateur (7 jours · 30 jours · 12 mois, une ligne de chiffres, graphique à gauche et liste par sponsor à droite sur ordinateur). Perdu volontairement : les périodes 24 heures et 3 mois du graphique, et le tableau Semaine / Mois / Année (remplacé par la liste de la période choisie). Sauvegarde : backups/sponsors-ordinateur-bloc3-20261227/. Build OK ; lint : aucune erreur nouvelle (2 anciennes sur les useEffect de chargement). Pas de contrôle visuel automatique (connexion club requise). Rien de commité ni poussé.
