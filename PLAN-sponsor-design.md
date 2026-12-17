# PLAN : Espace sponsor, design, logo, couleur et thème clair/sombre

Date : 2026-12-17 · Suite de `PLAN-espace-sponsor-etape2.md` et `PLAN-dashboards-avantages.md`.
Commande de chaque bloc : `/bloc N PLAN-sponsor-design.md`, une session neuve par bloc.

**Objectif.** L'espace sponsor (Accueil, Clubs, fiche club, Vendeurs, Compte, Caisse, invitation, conditions) devient lisible dans les deux thèmes. Le sponsor choisit clair ou sombre, dépose son logo et choisit sa couleur de marque : son espace et sa caisse sont à ses couleurs.

**Bug à l'origine (constaté le 2026-12-17).** La moitié des écrans sponsor suit le thème (`useColors`). L'autre moitié importe la palette sombre fixe (`colors` de `tokens.js`) et écrit en `'white'` en dur. Comme le thème clair est le thème par défaut et que le sponsor n'a aucun bouton pour en changer, on obtient du texte blanc sur fond clair dans les onglets de la fiche club (Contreparties, Offre QR, Chiffres) et un bloc sombre au milieu d'une page claire à la validation du contrat.

Règles tenues pour tout le chantier : aucun commit, push ni déploiement sans le « ok » de Kevin (push sur main = production) ; aucune écriture en base par Claude (le fichier SQL est relu et exécuté par Kevin, Claude lance seulement les SELECT de vérification) ; sauvegarde de chaque fichier modifié dans `backups/sponsor-design-AAAAMMJJ/` ; sauvegarde Supabase (`~/Sauvegardes-DigitalFootball/sauvegarder.sh`) avant le SQL ; aucun emoji décoratif.

---

## 1. Décisions prises (réponses de Kevin du 2026-12-17)

| Sujet | Décision |
|---|---|
| Personnalisation | **Logo + couleur de marque.** La couleur remplace le vert de décor dans l'espace sponsor, avec le système de couleur des clubs (`PorteeThemeClub` + `useDonnerCouleurClub`). Les statuts (actif, validé, achat réussi) restent verts. |
| Où le logo apparaît | **Espace du sponsor + caisse seulement** (gérant et vendeurs). Aucun écran joueur, parent ou club n'est modifié. |
| Thème | Bouton soleil/lune dans le menu sponsor et dans l'en-tête de la caisse. Même mémorisation que les autres dashboards (`df_dashboard_theme`). |
| Méthode | Plan puis blocs. Le bloc 0 (contraste + bouton de thème) passe en premier : il corrige le bug sans toucher à la base. |

## 2. Règles par défaut (à confirmer au bloc 1)

| # | Sujet | Règle proposée |
|---|---|---|
| D1 | Formats de logo | PNG, JPEG ou WebP, 2 Mo maximum. **Pas de SVG** (un SVG peut contenir du code). L'image est réduite dans le navigateur à 512 px avant l'envoi. |
| D2 | Qui modifie | Le **gérant** seul change le logo et la couleur. Les vendeurs les voient dans la caisse. |
| D3 | Couleur illisible | Une couleur trop claire (ou trop sombre) pour le thème est corrigée automatiquement par le calcul de palette existant (`calculerPalette`, `contraste`), comme pour les clubs. Un aperçu clair + sombre est montré avant d'enregistrer. |
| D4 | Sans logo | Initiales de l'entreprise dans une pastille à sa couleur (jamais de « ? »). Même règle pour les clubs sans logo dans les écrans sponsor. |
| D5 | Mention de la plateforme | Sous le logo du sponsor, une petite ligne « avec Digital Football ». |

---

## 3. Blocs

### Bloc 0 : contraste et bouton clair/sombre (Sonnet, effort medium)
**Prérequis :** aucun. **Base :** aucune.
- Passer sur `useColors()` tous les fichiers qui utilisent encore la palette fixe ou `'white'` en dur : `FicheClubSponsor.jsx`, `OffreQr.jsx`, `Chiffres.jsx` (partie restante), `AcceptationCgu.jsx`, `PetitsElements.jsx`, `formatSponsor.js` (si couleurs), `pages/SponsorInvitation.jsx`, `pages/CGUSponsor.jsx`, `pages/Caisse.jsx` (vérifier les restes). Les styles définis hors composant (`const carte = {...}`) deviennent des fonctions ou passent dans le composant.
- Ajouter le bouton soleil/lune (`useTheme().toggleTheme`) dans `NavigationSponsor.jsx` (version large et version téléphone) et dans l'en-tête de la caisse. Réutiliser le bouton des autres dashboards s'il existe.
- Rechercher dans `src/components/espaceSponsor` et les pages sponsor : `'white'`, `#fff`, `#333`, `colors.` importé de `tokens` ; il ne doit rien rester.
**Validation :** en local, avec le compte sponsor de test, chaque écran dans les deux thèmes : Accueil, Clubs, fiche club et ses 5 onglets, Vendeurs, Compte, Caisse, invitation, conditions. Captures à l'appui. Aucun texte illisible.

### Bloc 1 : SQL logo et couleur (Opus, effort high)
**Prérequis :** bloc 0 validé, sauvegarde Supabase lancée par Kevin.
- Fichier `supabase_sponsor_identite.sql` :
  - colonnes `logo_url text` et `couleur_marque text` (format `#RRGGBB` contrôlé) sur `comptes_sponsors` ;
  - fonction `mon_identite_sponsor()` (raison sociale, logo, couleur) lisible par le gérant **et** ses vendeurs. On ne modifie pas `mon_compte_sponsor()` : changer ce qu'elle renvoie obligerait à la supprimer et la recréer ;
  - fonction `modifier_identite_sponsor(p_logo_url, p_couleur)` réservée au gérant (`sponsor_compte_gerant_id()`) ;
  - espace de stockage dédié aux logos sponsors : lecture publique, écriture réservée au gérant dans le dossier de son compte, types et poids limités (D1). Règles écrites strictement, sans réutiliser les règles d'un autre espace de stockage ;
  - droits (GRANT) dans le même fichier, aucune colonne modifiable en direct par le navigateur.
- SELECT de vérification fournis à part (Claude les lance après l'exécution par Kevin).
**Validation :** les vérifications passent ; un vendeur lit l'identité mais ne peut pas la modifier ; un autre sponsor ne peut ni lire ni écrire dans le dossier.

### Bloc 2 : dépôt du logo et choix de la couleur dans Compte (Sonnet, effort medium)
**Prérequis :** bloc 1 appliqué en production.
- Carte « Votre identité » en tête de `CompteSponsor.jsx` (gérant seulement) : dépôt du logo (aperçu, réduction à 512 px, remplacement qui retire l'ancien fichier, bouton « Retirer »), choix de la couleur (pastilles proposées + saisie libre), aperçu du menu en clair et en sombre.
- [IDÉE] Couleur proposée automatiquement à partir du logo déposé (couleur dominante), modifiable.
- Messages d'erreur clairs (fichier trop lourd, format refusé).
**Validation :** dépôt, remplacement et retrait réels sur le compte de test ; un vendeur ne voit pas la carte.

### Bloc 3 : l'espace prend le logo et la couleur (Sonnet, effort medium)
**Prérequis :** bloc 2 validé.
- `DashboardSponsor.jsx` et `Caisse.jsx` : lire `mon_identite_sponsor()`, entourer de `PorteeThemeClub` (accent « statut ») et appeler `useDonnerCouleurClub(couleur)`.
- `NavigationSponsor.jsx` et l'en-tête de caisse : logo + nom de l'entreprise à la place de « DigitalFootball / SA », ligne « avec Digital Football » (D5). Initiales si pas de logo (D4).
- Vérifier que les statuts restent verts et que les graphiques prennent la couleur de marque.
**Validation :** trois couleurs de test (une claire, une sombre, une vive) dans les deux thèmes, gérant et vendeur, ordinateur et téléphone.

### Bloc 4 : mise au propre visuelle (Sonnet, effort high)
**Prérequis :** bloc 3 validé. Utiliser le skill `ui-ux-pro-max` pour les choix visuels.
- **Accueil** : le guide d'installation quitte le haut de page (il reste dans Compte) ; à la place, un rappel discret qu'on peut fermer, mémorisé. Bouton « Scanner un client » plus compact. Graphique « 12 derniers mois » : tous les mois visibles, même vides.
- **Clubs** : cartes et comparatif alignés sur la même largeur ; initiales au lieu du « ? » ; « Ventes pour 1 € de contrat » reformulé (par exemple « Chaque euro du contrat a rapporté 0,09 € de ventes »).
- **Vendeurs** : état vide expliqué en deux lignes, avec ce que le vendeur pourra et ne pourra pas voir.
- **Caisse** : en-tête aux couleurs du sponsor, historique des achats plus lisible, bouton « Annuler » moins agressif tant qu'on n'a pas cliqué.
- **Compte** : rangement des cartes (Identité, Entreprise, Installation, Conditions).
**Validation :** captures avant/après de chaque écran, dans les deux thèmes, sur ordinateur et sur téléphone.

### Bloc 5 : contrôle final et mise en ligne (Sonnet, effort medium)
**Prérequis :** blocs 0 à 4 validés.
- Build, version de test Vercel, parcours complet : gérant (accueil, clubs, fiche, validation d'un contrat, compte, caisse) et vendeur (caisse), dans les deux thèmes, sur téléphone.
- Commit et push sur main **après le « ok » de Kevin** (push = production).
**Validation :** parcours de Kevin sur la version de test, puis en production.

---

## 4. Suivi

| Bloc | État | Date | Note |
|---|---|---|---|
| 0 | Fait côté code (contrôle écran Kevin en attente) | 2026-12-17 | Sonnet 5.5. 10 fichiers passés sur useColors, bouton soleil/lune ajouté (menu large, en-tête téléphone, caisse). Écrans connectés non vus par Claude (pas de compte de test) ; conditions et invitation vues en clair. Rien commité. |
| 1 | Fait, en production (9/10 contrôles, le 10e = faille ancienne connue) | 2026-12-17 | Sonnet 5.5 (prévu Opus, Kevin a demandé d'envoyer le SQL). Fichiers supabase_sponsor_identite.sql et supabase_sponsor_identite_verification.sql. Règles D1 à D5 gardées par défaut. |
| 2 | Fait côté code (test réel par Kevin en attente) | 2026-12-17 | Sonnet 5.5. Carte « Votre identité » dans Compte (gérant actif seulement). Rien commité. |
| 3 | Fait côté code (test réel par Kevin en attente) | 2026-12-17 | Sonnet 5.5. Logo et couleur lus et appliqués dans l'espace et la caisse. Rien commité. |
| 4 | Fait côté code (contrôle écran Kevin en attente) | 2026-12-17 | Sonnet 5.5. Accueil, Clubs, Vendeurs, Caisse, Compte. Rien commité. |
| 5 | Fait, poussé en production | 2026-12-17 | Sonnet 5.5. Build OK, eslint OK. Version de test Vercel en ligne (digital-football-accademy-5e7e8mg6q-digital-football-s-projects.vercel.app). Parcours par Kevin, puis ok avant commit/push. |

### Journal bloc 0 (2026-12-17, Sonnet 5.5)
- Fichiers : FicheClubSponsor, OffreQr, Chiffres, AcceptationCgu, PetitsElements, formatSponsor, NavigationSponsor, CGUSponsor, SponsorInvitation, DashboardSponsor, Caisse. Sauvegardes dans `backups/sponsor-design-20261217/`.
- Styles hors composant devenus des fonctions `styles(colors)`. Texte sur boutons verts passé en noir (illisible en clair sinon).
- Bouton thème : menu à gauche (ordinateur), en-tête de page (téléphone, la barre du bas est pleine), en-tête de la caisse.
- Vérifié : eslint propre, build OK, conditions sponsor et invitation en thème clair (capture). Mode sombre de ces deux pages non capturé (outil de capture sans réglage du thème).
- Reste à finir : les titres en vert clair sur fond clair (ex. conditions) sont peu contrastés ; traité avec la couleur de marque au bloc 3. Contrôle des écrans connectés (fiche club, 5 onglets, caisse) par Kevin.

### Journal bloc 2 (2026-12-17, Sonnet 5.5)
- Fichiers : `src/lib/identiteSponsor.js` (nouveau : lecture, enregistrement, réduction 512 px, couleur dominante, envoi, retrait), `src/components/espaceSponsor/IdentiteSponsor.jsx` (nouveau), `CompteSponsor.jsx` (carte ajoutée, gérant actif seulement), `ApercuCouleurClub.jsx` (texte d'avertissement paramétrable, club inchangé). Sauvegardes dans `backups/sponsor-design-20261217/`.
- Logo : enregistré seulement au clic sur « Enregistrer ». Remplacer ou retirer supprime l'ancien fichier du stockage (le brouillon non enregistré aussi). Couleur proposée depuis le logo (bouton « Utiliser cette couleur »), pastilles, saisie libre, « Sans couleur », aperçu clair et sombre.
- Vérifié : eslint propre, build OK, extraction du chemin de stockage testée. Dépôt réel non testé par Claude (pas de session sponsor gérant en local).
- Reste à finir : test réel par Kevin (dépôt, remplacement, retrait, vendeur sans carte). Les autres écrans ne lisent pas encore l'identité (bloc 3).

### Journal bloc 3 (2026-12-17, Sonnet 5.5)
- Fichiers : `components/espaceSponsor/PorteeSponsor.jsx` (nouveau : portée de thème « statut », lecture de `mon_identite_sponsor()`, couleur de marque, composant `LogoSponsor` avec initiales si pas de logo), `lib/identiteSponsorContexte.js` (nouveau), `App.jsx` (4 routes /sponsor + /caisse enveloppées), `NavigationSponsor.jsx` (logo, nom, « avec Digital Football »), `DashboardSponsor.jsx` (en-tête téléphone), `Caisse.jsx` (logo + mention), `IdentiteSponsor.jsx` (recharge l'identité après enregistrement : l'espace change tout de suite).
- Les statuts restent verts (`accentVert="statut"`). Sans couleur ou lecture en échec : vert habituel.
- Vérifié : eslint propre, build OK, calcul de palette sur 3 couleurs (jaune pâle, bleu nuit, rose vif) dans les deux thèmes : contraste du texte de marque 4,8 à 16,5 (seuil 4,5). Écrans connectés non vus par Claude (pas de session sponsor en local).
- Reste à finir : test réel par Kevin (gérant puis vendeur, deux thèmes, téléphone). Graphiques : suivent la couleur via `accent.green`, à confirmer à l'écran.

### Journal bloc 4 (2026-12-17, Sonnet 5.5)
- Fichiers : AccueilSponsor (guide remplacé par un rappel fermable mémorisé, bouton « Scanner un client » compact, `RappelInstallation`), GraphiqueMensuel (petit trait pour les mois vides, les 12 mois restent lisibles), ComparaisonClubs (phrase « Chaque euro du contrat a rapporté X € de ventes »), PetitsElements (`Logo` : initiales du club au lieu d'une lettre ou d'un « ? »), Vendeurs (état vide expliqué), Caisse (liseré de la couleur de marque sous l'en-tête, achats sur deux lignes, « Annuler » discret en lien souligné tant qu'on n'a pas cliqué), DashboardSponsor (comparatif aussi large que les cartes clubs). Sauvegardes dans `backups/sponsor-design-20261217/`.
- Compte : l'ordre Identité, Entreprise, Installation, Conditions était déjà en place, rien changé.
- Vérifié : eslint propre, build OK. Écrans connectés non vus par Claude (pas de session sponsor en local).
- Reste à finir : captures avant/après et contrôle des deux thèmes, ordinateur et téléphone, par Kevin. Fiche club (onglet Chiffres) garde son libellé « Ventes pour 1 € de contrat ».
