# PLAN : Contexte du match et dernière confrontation (présentation de la causerie)
Date : 2026-12-02
Objectif : deux nouvelles pages dans la présentation de la causerie (et son PDF), avant la composition : « Contexte du match » puis « Dernière confrontation ».

## Décisions prises (2026-12-02)
- Ordre des pages : Intro, **Contexte du match**, **Dernière confrontation**, Composition, puis Avec ballon, Sans ballon, Transitions, mouvements, CPA, clés, premières minutes, message. La page « classement » actuelle (type `adversaire`) est absorbée par Contexte du match.
- Contexte du match : classement des deux équipes (rang, points, buts pour et contre, déjà saisis dans la fiche), domicile ou extérieur, date et heure, **type de terrain** (liste : synthétique, naturel, stabilisé, autre, plus une précision libre), **météo et température en degrés saisies à la main** (champs `meteo` et `temperature` déjà dans la fiche, pas de service météo externe), résultat du match aller (`match_aller_resultat` existe déjà).
- Dernière confrontation : date, score, **axes forts et axes faibles de l'adversaire** saisis à la main (listes courtes). Raccourci : bouton « Reprendre le dernier rapport contre cette équipe » qui va chercher dans `rapports_analyse` (`mode_analyse = 'match'`, même éducateur et même équipe, adversaire de même nom) le plus récent, et pré-remplit date, score et les 4 notes (`analyse.offensif_positif`, `offensif_probleme`, `defensif_positif`, `defensif_probleme`) comme point de départ à reformuler en axes. Rien n'est envoyé sans que l'éducateur relise. Si aucun rapport n'existe, la saisie manuelle reste la même.
- Une page vide n'est pas affichée (comme les autres pages conditionnelles de la présentation).
- Repères code : [CauserieAvantMatch.jsx](src/components/CauserieAvantMatch.jsx) (`formVide`, liste `slides` dans `PresentationCauserie`, slide `adversaire` à remplacer), [RapportMatch.jsx](src/components/RapportMatch.jsx) (forme du rapport), tables `causeries` et `rapports_analyse`.

## Ce que je dois fournir
| Élément | Pourquoi | Nécessaire avant |
|---|---|---|
| Ton « ok » sur le SQL | La base de production change (colonnes ajoutées à `causeries`) | Bloc 1 |
| Un rapport de match déjà enregistré contre une équipe adverse | Tester le raccourci | Bloc 3 |

## Manipulations à faire moi-même
1. Bloc 0 : lancer la sauvegarde `~/Sauvegardes-DigitalFootball/sauvegarder.sh` avant le SQL.
2. Bloc 0 : coller le fichier SQL indiqué dans Supabase (SQL Editor) et l'exécuter après lecture ; Claude cite le nom exact du fichier. Les blocs SQL sont exécutés en entier, aucun retour arrière prêt à lancer.
3. Blocs 2 à 4 : tester avec la causerie AS Cannes U18 vs Digne.
4. Bloc 4 : « ok » avant le push (push sur main = production Vercel).

## Blocs

### Bloc 0 : Base de données
- Statut : fait
- Modèle : opus · Effort : medium · Coût estimé : faible
- Pourquoi : modification de la base de production, à préparer avec prudence.
- Lancement : `/clear`, puis `/model opus`, puis `/effort medium`, puis `/bloc 0 PLAN-contexte-match.md`
- Étapes :
  - Lire `supabase_causeries.sql` et les fichiers `supabase_causeries_*.sql` pour reprendre le même style (RLS, droits par colonne : une colonne modifiable = `GRANT update (colonne)` dans le même SQL).
  - Écrire `supabase_causeries_contexte_match.sql` : colonnes `terrain_type` (text, valeurs contrôlées), `terrain_precision` (text), `derniere_confrontation` (jsonb : date, score_nous, score_eux, domicile, axes_forts[], axes_faibles[], source_rapport_id).
  - Écrire `supabase_causeries_contexte_match_verification.sql` (SELECT seulement) pour contrôler que les colonnes existent.
  - Lire la politique RLS de lecture de `rapports_analyse` pour confirmer que l'éducateur peut relire ses propres rapports de match (nécessaire au bloc 3).
  - Te montrer le SQL expliqué en français simple, attendre ton « ok », puis tu l'exécutes ; Claude lance la vérification en lecture (`supabase db query --linked`).
- Ce que je teste pour valider : la vérification renvoie les 3 colonnes.
- Reste à finir : rien.
- Journal :
  - 2026-12-02 (Opus 5.5) : SQL écrit (`supabase_causeries_contexte_match.sql`) + vérification (`supabase_causeries_contexte_match_verification.sql`). Lu en prod : `rapports_analyse` a `select_rapports` (auth.uid() = educateur_id) et `educateur owns ALL`, donc l'éducateur relit bien ses rapports (bloc 3 OK). `causeries` a déjà les droits insert/update au niveau table : les GRANT par colonne sont redondants mais gardés par sécurité. Note bloc 3 : les rapports sont rattachés par `club_categorie_id` (comme `causeries.club_categorie_id`), adversaire et score dans `contenu` (`contenu.adversaire`, `score_nous`, `score_eux`, `domicile`, `analyse.*`), date dans `date_analyse`.
  - 2026-12-02 : SQL exécuté par Kevin en prod. Vérification lancée par Claude : 3 colonnes présentes (derniere_confrontation jsonb, terrain_precision text, terrain_type text), insert et update à true.

### Bloc 1 : Saisie du contexte dans la fiche
- Statut : fait (reste ton test à l'écran)
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 1 PLAN-contexte-match.md`
- Dépend de : bloc 0 (SQL appliqué)
- Étapes :
  - Dans la fiche de causerie, regrouper une section « Contexte du match » : classement (existant), domicile/extérieur, météo et température (existants), **type de terrain** (boutons) et précision libre.
  - Enregistrer dans `terrain_type` et `terrain_precision` ; relecture à la réouverture d'une fiche.
  - Ne rien casser pour les anciennes fiches (champs vides acceptés).
- Ce que je teste pour valider : renseigner, quitter, rouvrir : tout est là.
- Reste à finir : test à l'écran par Kevin. Les sections de la fiche gardent leur découpage (01 Contexte du match, 02 Classements, 03 Terrain & météo) : pas de regroupement, pour ne rien déplacer ; la présentation (bloc 2) les réunira en une seule page.
- Journal :
  - 2026-12-02 (Sonnet 5.5) : `CauserieAvantMatch.jsx` : `terrain_type` (4 boutons, re-clic = décocher) et `terrain_precision` ajoutés à `formVide`, à l'enregistrement et à la réouverture ; section 03 renommée « Terrain & météo ». Anciennes fiches : champs vides acceptés (null). Build Vite sans erreur. Pas testé dans le navigateur (connexion éducateur requise).

### Bloc 2 : Page « Contexte du match » dans la présentation
- Statut : fait (reste ton test à l'écran)
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 2 PLAN-contexte-match.md`
- Dépend de : bloc 1
- Étapes :
  - Remplacer la slide `adversaire` par `contexte` : les deux classements côte à côte (rang, points, différence de buts), puis une rangée d'infos (domicile/extérieur, date et heure, terrain, météo, degrés, match aller).
  - Mêmes thèmes sombre et clair, mode paysage court de téléphone, et rendu dans le PDF.
  - Pas de page si aucune info n'est renseignée ; on n'affiche que les infos présentes.
- Ce que je teste pour valider : présentation à l'écran, sur téléphone en paysage, et PDF téléchargé.
- Reste à finir : test à l'écran par Kevin (présentation, téléphone en paysage, PDF).
- Journal :
  - 2026-12-02 (Sonnet 5.5) : slide `adversaire` remplacée par `contexte` dans `CauserieAvantMatch.jsx` : classements côte à côte (rang, points, buts marqués/encaissés et différence), puis pastilles Lieu, Date, Terrain, Météo, Match aller (seulement celles renseignées). La page apparaît si classement, terrain, température ou match aller est saisi (domicile et météo ont une valeur par défaut, donc ne comptent pas seuls). Styles paysage court inclus ; rendu PDF via la même zone capturée. Build Vite sans erreur, pas testé dans le navigateur (connexion éducateur requise).

### Bloc 3 : Saisie de la dernière confrontation et raccourci
- Statut : fait (reste ton test à l'écran avec un vrai rapport)
- Modèle : sonnet · Effort : high · Coût estimé : moyen
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort high`, puis `/bloc 3 PLAN-contexte-match.md`
- Dépend de : bloc 0
- Étapes :
  - Section « Dernière confrontation » dans la fiche : date, score, listes d'axes forts et d'axes faibles de l'adversaire.
  - Bouton « Reprendre le dernier rapport contre cette équipe » : recherche dans `rapports_analyse` (mode match, même éducateur et même équipe, nom d'adversaire comparé sans accents ni majuscules), prend le plus récent, pré-remplit date, score et propose les 4 notes comme brouillon d'axes à relire et reformuler. Message clair s'il n'y a rien.
  - Le brouillon ne remplace jamais ce qui est déjà saisi sans confirmation.
- Ce que je teste pour valider : avec un vrai rapport contre une équipe ; sans rapport ; avec des axes déjà saisis.
- Reste à finir : test à l'écran par Kevin (avec un rapport existant, sans rapport, avec axes déjà saisis). La fiche en lecture (vue « fiche ») n'affiche pas encore la dernière confrontation : à voir au bloc 4 si utile.
- Journal :
  - 2026-12-02 (Sonnet 5.5) : `CauserieAvantMatch.jsx` : section « 03 bis Dernière confrontation » dans le formulaire (date, score, lieu, deux listes d'axes), enregistrée dans `derniere_confrontation` (null si tout est vide) et relue à la réouverture. Bouton « Reprendre le dernier rapport contre cette équipe » : cherche dans `rapports_analyse` (mode match, même éducateur, même équipe, nom d'adversaire sans accents ni majuscules), prend le plus récent, pré-remplit date, score, lieu et propose les notes en brouillon. Choix de répartition : `offensif_probleme` + `defensif_probleme` (ce qui nous a posé problème) vers axes forts de l'adversaire ; `offensif_positif` + `defensif_positif` (ce qui a marché) vers axes faibles. Confirmation avant de remplacer une saisie existante ; message clair si aucun rapport. Build Vite sans erreur, pas testé dans le navigateur.

### Bloc 4 : Page « Dernière confrontation », ordre des pages, vérification et mise en ligne
- Statut : fait, poussé en production (a7080b4) ; reste ton parcours complet en ligne
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 4 PLAN-contexte-match.md`
- Dépend de : blocs 2 et 3
- Étapes :
  - Slide `derniere_confrontation` : date et score en en-tête, deux colonnes « Axes forts » et « Axes faibles » de l'adversaire. Absente si vide.
  - Vérifier l'ordre : Intro, Contexte, Dernière confrontation, Composition, Avec ballon...
  - Contrôles : thèmes, paysage court, PDF, anciennes fiches sans ces données, build sans erreur.
  - Commit en français, push seulement après ton « ok ».
- Ce que je teste pour valider : parcours complet en production après le push.
- Reste à finir : ton test à l'écran (présentation, téléphone en paysage, PDF, ancienne fiche sans ces données), puis ton « ok » pour le push (= production Vercel). La vue « fiche » en lecture n'affiche toujours pas la dernière confrontation (non demandé, à décider).
- Journal :
  - 2026-12-02 (Sonnet 5.5) : slide `derniere_confrontation` ajoutée dans `CauserieAvantMatch.jsx` : date, lieu et score en en-tête, deux colonnes « Axes forts de X » (rouge, ce qui nous menace) et « Axes faibles de X » (vert, ce qu'on peut exploiter) ; une colonne vide n'est pas affichée ; page absente si ni date, ni score, ni axes. Ordre vérifié dans le code : Intro, Contexte, Dernière confrontation, Composition, Avec ballon... Styles paysage court inclus, rendu PDF via la même zone capturée. Build Vite sans erreur. Pas testé dans le navigateur (connexion éducateur requise). Commit local fait. Push sur main fait après le « ok » de Kevin (a7080b4), déploiement Vercel en cours.
  - 2026-12-02 (Sonnet 5.5) : retour de Kevin après la mise en ligne : la dernière confrontation n'apparaissait pas. Cause : la présentation reçoit la fiche enregistrée (colonne jsonb `derniere_confrontation`), alors que la slide cherchait les champs du formulaire (`dc_*`). Corrigé : la slide lit maintenant la colonne jsonb. Classement : en base, la fiche DIGNES a bien 2e/21 pts et 12e/1 pt, et le code les affiche ; non reproduit, cause probable = ancienne version en cache ou autre fiche ouverte. Le classement ne vient pas de la FFF (jamais de scraping, module Compétition en DEV seulement) : il est saisi à la main.

---

# Suite : classement complet dans « Contexte du match » (ajouté le 2026-12-02)

## Décisions prises (2026-12-02)
- Le classement de la poule est un **tableau complet** (rang, équipe, points, joués, gagnés, nuls, perdus, buts pour et contre). Il **remplace** les deux blocs « rang et points » actuels de la page Contexte du match, qui reste une seule page : tableau en haut, rangée d'infos (lieu, date, terrain, météo, match aller) en dessous.
- **Les deux lignes des équipes qui s'affrontent sont surlignées** (couleur du club pour nous, couleur de la page pour l'adversaire) ; les autres lignes sont atténuées. Les noms sont comparés sans accents ni majuscules.
- **Trois façons d'alimenter le tableau**, toutes aboutissent au même tableau modifiable que l'éducateur relit avant d'enregistrer :
  1. **Capture d'écran** lue par l'IA (même méthode que le calendrier scanné : Gemini, fonction `scan-classement`, lignes douteuses marquées à relire).
  2. **Texte copié-collé** depuis le site de la FFF ou de la ligue (lecture locale, sans IA, sans coût).
  3. **Saisie à la main** (ajouter, modifier, supprimer une ligne).
- Aucun accès automatique au site de la FFF (pas de scraping) : le geste reste celui de l'éducateur, comme sur PowerPoint.
- Stockage : une colonne `classement_poule` (jsonb) sur `causeries` (photo du classement au moment du match), pas de nouvelle table : aucune nouvelle règle d'accès à écrire. Bouton « Reprendre le classement de la dernière causerie » pour ne pas tout rescanner. Les champs existants (`notre_classement`, `notre_points`, `adversaire_*`) sont remplis tout seuls depuis le tableau, donc l'affiche et le reste continuent de marcher.
- Anciennes fiches sans tableau : l'ancien affichage (rang et points) reste en secours.

## Ce que je dois fournir
| Élément | Pourquoi | Nécessaire avant |
|---|---|---|
| Une capture d'écran du classement de ta poule (site FFF ou ligue) | Calibrer la lecture par l'IA et la lecture du texte collé | Bloc 6 |
| Le texte copié de ce même classement (sélectionner le tableau, copier) | Calibrer le copier-coller | Bloc 6 |
| Ton « ok » sur le SQL | Une colonne est ajoutée à la base de production | Bloc 5 |
| Ton « ok » pour déployer la fonction `scan-classement` | Action vers l'extérieur (Supabase) | Bloc 6 |
| Ton « ok » avant le push | Push sur main = production Vercel | Bloc 7 |

## Manipulations à faire moi-même
1. Bloc 5 : lancer `~/Sauvegardes-DigitalFootball/sauvegarder.sh`, puis coller `supabase_causeries_classement.sql` dans Supabase (SQL Editor) et l'exécuter en entier.
2. Blocs 6 et 7 : tester avec la causerie AS Cannes U18 vs Digne.

### Bloc 5 : Base de données du classement
- Statut : fait
- Modèle : opus · Effort : medium · Coût estimé : faible
- Lancement : `/clear`, puis `/model opus`, puis `/effort medium`, puis `/bloc 5 PLAN-contexte-match.md`
- Étapes :
  - Écrire `supabase_causeries_classement.sql` : colonne `classement_poule` (jsonb, nullable) sur `causeries`, `GRANT update (classement_poule)` dans le même SQL, même style que `supabase_causeries_contexte_match.sql`.
  - Écrire `supabase_causeries_classement_verification.sql` (SELECT seulement).
  - Fixer le format du jsonb : `{ maj: date, source: 'scan'|'colle'|'manuel', nous: index, adversaire: index, lignes: [{ rang, equipe, pts, j, g, n, p, bp, bc, incertain }] }`.
  - Te montrer le SQL en français simple, attendre ton « ok », tu l'exécutes, Claude lance la vérification en lecture.
- Ce que je teste pour valider : la vérification renvoie la colonne.
- Reste à finir : rien pour ce bloc. Les fichiers SQL ne sont pas encore commités (commit groupé avec le bloc 6 ou 7).
- Journal :
  - 2026-12-02 (Opus 5.5) : `supabase_causeries_classement.sql` écrit et appliqué en prod par Kevin. Colonne `classement_poule` jsonb nullable, GRANT insert + update par colonne. Ajout par rapport au plan : contrôle de forme (objet, et `lignes` forcément une liste si présent), testé en lecture sur 4 exemples (2 acceptés, 2 refusés comme prévu). `nous` et `adversaire` peuvent valoir null si aucune ligne ne correspond. Vérification : 1 ligne, jsonb, insert_ok et update_ok à true, 0 fiche remplie. Avant le bloc : confirmé que `notre_buts_pour/contre` et `adversaire_buts_pour/contre` existent déjà, le bloc 6 peut les remplir.

### Bloc 6 : Saisie du classement dans la fiche (3 méthodes)
- Statut : fait côté code (fonction scan-classement déployée en production le 2026-12-02 ; reste ton test à l'écran)
- Modèle : sonnet · Effort : high · Coût estimé : élevé
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort high`, puis `/bloc 6 PLAN-contexte-match.md`
- Dépend de : bloc 5 ; ta capture et ton texte copié
- Étapes :
  - Dans la section « Classements » de la fiche : tableau modifiable (ajouter, modifier, supprimer une ligne) = méthode 3.
  - Méthode 2 : zone « Coller le classement », lecture locale du texte (lignes séparées par tabulations ou espaces, colonnes reconnues par leur ordre), lignes illisibles signalées.
  - Méthode 1 : bouton « Scanner une capture d'écran » ; nouvelle fonction `supabase/functions/scan-classement/index.ts` construite sur le modèle de `scan-calendrier` (Gemini, sortie JSON imposée par un schéma, `_shared/geminiReprise.ts`, champ `incertain`). Lignes douteuses surlignées pour relecture.
  - Repérage automatique de notre ligne et de la ligne adverse (noms sans accents ni majuscules) ; choix manuel si aucun nom ne correspond.
  - Remplissage automatique de `notre_classement`, `notre_points`, `notre_buts_pour`, `notre_buts_contre` et des équivalents adversaire, après confirmation si des valeurs existent déjà.
  - Bouton « Reprendre le classement de la dernière causerie ».
  - Enregistrement dans `classement_poule`, relecture à la réouverture, anciennes fiches inchangées.
  - Déployer la fonction seulement après ton « ok ».
- Ce que je teste pour valider : les trois méthodes avec ta vraie poule ; enregistrer, quitter, rouvrir.
- Reste à finir : (1) ton « ok » pour déployer `scan-classement` (`supabase functions deploy scan-classement`), sans quoi le bouton « Scanner une capture d'écran » renvoie une erreur ; (2) ton test à l'écran avec la vraie poule (3 méthodes, enregistrer, quitter, rouvrir) ; (3) la fonction n'a pas pu être testée en vrai (pas de Deno ni de clé Gemini ici). Les sections de la fiche ne sont pas regroupées : le tableau est tout en haut de la section 02, et les 8 champs rang/points/buts restent dessous (remplis automatiquement, modifiables). Le tableau n'est pas encore affiché dans la présentation : c'est le bloc 7. La lecture du texte collé se règle seule sur la disposition des colonnes (10 colonnes FFF, ou 9, 8, 7).
- Journal :
  - 2026-12-02 (Sonnet 5.5) : capture et texte copié reçus de Kevin (poule de 12 équipes, AS Cannes 6e, Digne 12e). Nouveau `src/lib/classementPoule.js` (lecture du texte collé, repérage des équipes, nettoyage). Le texte collé de la FFF a une forme particulière (rang, flèche de progression et « undefined » à la place de l'écusson sur des lignes séparées) : lu correctement, 12 lignes sur 12, cohérence vérifiée (J = G + N + P, Diff = Bp - Bc), les lignes incohérentes sont marquées à relire ; testé aussi avec CRLF, une ligne par équipe en tabulations, en espaces, avec série, texte vide et texte sans rapport. Repérage : « AS CANNES U18 » trouve « AS CANNES » (6e) et « DIGNES » trouve « C.A. DIGNE 04 F. » (12e) ; deux candidats à égalité donnent « non reconnu », choix manuel par boutons « Nous » / « Adv. ». Nouveau `src/components/ClassementPouleSaisie.jsx` (tableau modifiable, capture réduite en JPEG avant envoi, texte collé, ajout/suppression de ligne, reprise de la dernière causerie, remplissage automatique des 8 champs avec confirmation si des valeurs existent déjà). Intégré dans `CauserieAvantMatch.jsx` (formVide, enregistrement `classement_poule`, réouverture). Nouvelle fonction `supabase/functions/scan-classement/index.ts` (Gemini, schéma JSON, relance si lignes manquantes, `incertain`), déployée ensuite en production après le « ok » de Kevin (non testée en vrai). Vérifs : build Vite sans erreur, eslint sans erreur sur les fichiers nouveaux, rendu du composant testé (avec tableau, vide, sans repérage). Pas testé dans le navigateur (connexion éducateur requise). Rien commité (fichiers SQL des blocs 5 et 6 à commiter ensemble au bloc 7).

### Bloc 7 : Tableau surligné dans la page « Contexte du match », vérification, mise en ligne
- Statut : fait côté code (commité, pas poussé ; reste tes contrôles à l'écran puis ton « ok » pour le push)
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 7 PLAN-contexte-match.md`
- Dépend de : bloc 6
- Étapes :
  - Dans la slide `contexte` : tableau complet à la place des deux blocs rang et points ; deux lignes surlignées, autres atténuées ; rangée d'infos en dessous.
  - Beaucoup d'équipes ou écran bas : lignes resserrées ; si ça ne tient pas, garder le haut du tableau et les deux lignes surlignées avec leurs voisines.
  - Secours : sans tableau, l'ancien affichage rang et points.
  - Contrôles : thèmes sombre et clair, téléphone en paysage, PDF, anciennes fiches, build sans erreur.
  - Commit en français, push seulement après ton « ok ».
- Ce que je teste pour valider : présentation à l'écran, téléphone en paysage, PDF, puis parcours complet en production.
- Reste à finir : (1) tes contrôles à l'écran (thèmes clair/sombre, téléphone en paysage, PDF, ancienne fiche) ; (2) ton « ok » pour le push (= production Vercel) ; (3) les modifs non commitées des fonctions scan-* (reprise Gemini) et backups/, modele-affiche.jpg n'ont pas été touchés.
- Journal :
  - 2026-12-02 (Sonnet 5.5) : slide `contexte` de `CauserieAvantMatch.jsx` : tableau complet (rang, équipe, Pts, J, G, N, P, Bp, Bc, +/-), ligne du club surlignée à la couleur du club, ligne adverse à la couleur de la page, autres atténuées ; rangée d'infos conservée dessous. Plus de 14 lignes (8 en paysage court) : top 3 + nos deux équipes avec voisines, « ··· » entre les trous ; téléphone étroit : colonnes réduites à Pts, J, +/-. Sans tableau : ancien affichage rang/points. La slide apparaît aussi si seul le tableau est rempli. Vérifs : build Vite OK, choix des lignes testé (12 équipes, paysage : 1-3, 5-7, 11-12) ; eslint : mêmes 4 erreurs qu'avant mon changement (non liées). Pas testé dans le navigateur (connexion éducateur requise).

---

# Suite : séquences vidéo dans la causerie (ajouté le 2026-12-03)

## Décisions prises (2026-12-03)
- **Liens seulement, jamais de fichier vidéo** : rien à héberger, aucun coût de stockage. Plateformes acceptées : **YouTube et Veo uniquement** (pas Instagram ni TikTok). Validation par `src/lib/liensVideo.js` (liste blanche existante), à restreindre à ces deux plateformes pour cette fonction.
- Par séquence : un titre court, une étiquette « Notre équipe » ou « Adversaire », une note facultative. Maximum 4 séquences par fiche.
- **Qui voit** : l'éducateur dans sa fiche. Les joueurs ne voient les séquences que si l'éducateur ouvre la présentation (vidéoprojecteur), jamais en consultation seule. Comme le reste de la causerie : aucun nouvel accès à ouvrir.
- **PDF** : pas de vidéo, mais titre, note et **QR code** du lien (`qrcode.react`, déjà installé).
- Stockage : une colonne `sequences_video` (jsonb) sur `causeries`, pas de nouvelle table.
- Texte d'aide dans la fiche : une vidéo YouTube « non répertoriée » ou un lien Veo s'ouvre, une vidéo privée non.

## Ce que je dois fournir
| Élément | Pourquoi | Nécessaire avant |
|---|---|---|
| Ton « ok » sur le SQL | Une colonne est ajoutée à la base de production | Bloc 8, étape SQL |
| Un vrai lien YouTube et un vrai lien Veo | Tester l'intégration et le QR avec de vrais liens | Bloc 8 |
| Ton « ok » avant le push | Push sur main = production Vercel | Bloc 8 |

### Bloc 8 : Séquences vidéo (saisie, page de présentation, QR dans le PDF)
- Statut : fait (tests validés par Kevin 2026-12-03), reste le push
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 8 PLAN-contexte-match.md`
- Dépend de : rien (indépendant des blocs 5 à 7)
- Étapes :
  - SQL `supabase_causeries_sequences_video.sql` : colonne `sequences_video` jsonb nullable, contrôle de forme (liste), `GRANT insert, update (sequences_video)` dans le même SQL, même style que `supabase_causeries_classement.sql` ; fichier de vérification en SELECT. Te le montrer, attendre ton « ok », tu l'exécutes, vérification en lecture.
  - Format : `[{ titre, equipe: 'nous'|'adversaire', url, note }]`, 4 maximum.
  - Fiche : section « Séquences vidéo » (même style que les sections récentes, thèmes clair et sombre), ajout, modification, suppression, lien refusé avec message clair si autre plateforme.
  - Présentation : page « Séquences » après « Dernière confrontation », absente si aucune séquence ; vidéo intégrée (YouTube) ou gros bouton d'ouverture (Veo) ; titre, étiquette, note.
  - PDF : titre, note et QR code par séquence, pas de vidéo.
  - Anciennes fiches inchangées ; contrôles : thèmes sombre et clair, téléphone en paysage, PDF, build sans erreur.
  - Commit en français, push seulement après ton « ok ».
- Ce que je teste pour valider : ajouter une séquence YouTube et une Veo, présentation, PDF avec QR (le scanner avec le téléphone), puis parcours en production.
- Reste à finir :
- Journal :
  - 2026-12-03 (Sonnet 5.5) : SQL `supabase_causeries_sequences_video.sql` + `supabase_causeries_sequences_video_verification.sql` écrits, PAS ENCORE exécutés. `src/lib/liensVideo.js` : `validerLienSequence` (YouTube et Veo seulement), `idYoutube`, messages. `CauserieAvantMatch.jsx` : section « 03 ter Séquences vidéo » dans la fiche (titre, Notre équipe/Adversaire, lien, note, 4 max, lien refusé avec message, enregistrement bloqué si lien invalide) ; page « SÉQUENCES VIDÉO » après la dernière confrontation (YouTube intégré, Veo en gros bouton, onglets si plusieurs), absente sans séquence valide ; export PDF : titre, note et QR code (`QRCodeCanvas`) à la place de la vidéo. La colonne n'est envoyée à la base que si la fiche a des séquences (ou en avait), donc rien ne casse avant l'exécution du SQL. Vérifs : build OK, validation de 6 liens testée (YouTube, Veo OK ; TikTok, http, domaine sosie refusés) ; eslint : mêmes erreurs qu'avant. Pas testé dans le navigateur (connexion éducateur requise).

