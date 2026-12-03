# PLAN : Refonte visuelle de la fiche de match (formulaire de la causerie)

Fichier concerné : `src/components/CauserieAvantMatch.jsx` (vue formulaire, vers la ligne 1260). Aucune base de données touchée : changement d'affichage seulement.

## Décisions prises (2026-12-03)
- Constat : le formulaire est limité à 720 px de large et toutes les sections sont empilées, d'où une colonne étroite et une page très longue sur grand écran.
- Kevin a validé les 5 points : (1) page élargie (~1100 px) sur deux colonnes en grand écran, empilée sur téléphone ; (2) bandeau en haut avec écussons, nom du match, date et lieu, mis à jour pendant la saisie ; (3) sections tardives en blocs repliables avec récapitulatif quand fermés ; (4) bouton Enregistrer toujours visible en bas ; (5) couleurs du club sur titres de section et boutons actifs.
- Pas d'emoji décoratif. Thèmes clair et sombre à tester. Thème couleurs du club déjà en place : s'appuyer dessus, ne pas le défaire.
- Écusson AS Cannes « coupé » : le fichier du logo lui-même est tranché (halo rouge/blanc jusqu'aux bords). Hors code : Kevin remplace le fichier (PNG fond transparent). Option de secours au bloc 3 : pastille à fond uni autour de l'écusson dans la présentation.

## Ce que je dois fournir
| Élément | Pourquoi | Avant |
|---|---|---|
| Un meilleur fichier du logo AS Cannes (PNG fond transparent) | Supprimer la coupe | Bloc 3 (facultatif) |
| Ton « ok » avant le push | Push sur main = production Vercel | Bloc 3 |

## Blocs

### Bloc 0 : Largeur, deux colonnes et bandeau d'en-tête
- Statut : fait (contrôle écran par Kevin)
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Lancement : `/clear`, `/model sonnet`, `/effort medium`, `/bloc 0 PLAN-fiche-match-design.md`
- Étapes : conteneur élargi (~1100 px) ; grille deux colonnes à partir d'une largeur d'écran suffisante (contexte, classements, terrain à gauche/droite de façon équilibrée), une colonne sur téléphone ; bandeau haut : écusson du club et de l'adversaire (`EcussonClub`), « Club vs Adversaire », date, heure, lieu, mis à jour à la saisie ; remplace le titre simple actuel.
- Je teste : écran large, fenêtre étroite, téléphone ; thèmes clair et sombre ; saisie d'un adversaire qui met à jour le bandeau.
- Reste à finir : contrôle visuel par Kevin (non testé dans un navigateur connecté).
- Journal : 2026-12-03, Sonnet 5.5. Conteneur 1100 px ; grille 2 colonnes (Contexte + Terrain à gauche, Classements à droite) qui passe en 1 colonne sous ~490 px ; les sections suivantes restent pleine largeur (blocs repliables au bloc 1). Bandeau avec écussons, « Club vs Adversaire », date, heure, lieu, en direct. Build OK.

### Bloc 1 : Blocs repliables pour les sections tardives
- Statut : fait (contrôle écran par Kevin)
- Modèle : sonnet · Effort : medium · Dépend de : bloc 0
- Lancement : `/clear`, `/model sonnet`, `/effort medium`, `/bloc 1 PLAN-fiche-match-design.md`
- Étapes : composant de section repliable (bouton avec `aria-expanded`, chevron, titre) ; appliqué à Dernière confrontation, Séquences vidéo, Animations, Transitions, CPA, Clés, Premières minutes, Message, Mouvement tactique ; récapitulatif court quand fermé (ex : « 2 séquences », « 3 points », « Vide ») ; sections remplies ouvertes par défaut, vides repliées ; ne rien perdre de la saisie à la fermeture.
- Je teste : replier/ouvrir, saisie conservée, enregistrement d'une fiche existante, clavier.
- Reste à finir : contrôle visuel par Kevin (non testé dans un navigateur connecté).
- Journal : 2026-12-03, Sonnet 5.5. Composant SectionRepliable (bouton aria-expanded, chevron, récapitulatif quand fermé : « 2 points », « Vide »…) appliqué aux 10 sections 03 bis à 11. Ouvert au départ si rempli, replié si vide. Contenu gardé monté à la fermeture, donc saisie et schémas conservés. Build OK.

### Bloc 2 : Barre Enregistrer fixe et couleurs du club
- Statut : fait (contrôle écran par Kevin)
- Modèle : sonnet · Effort : medium · Dépend de : bloc 1
- Lancement : `/clear`, `/model sonnet`, `/effort medium`, `/bloc 2 PLAN-fiche-match-design.md`
- Étapes : barre fixe en bas (Annuler, Enregistrer) visible pendant le défilement, sans masquer le dernier champ ; titres de section et boutons actifs à la couleur du club (déjà accessible via `couleurDuClub`), contraste vérifié clair et sombre.
- Je teste : défilement long, clavier mobile, un club à couleur très claire et un à couleur très sombre.
- Reste à finir : contrôle visuel par Kevin (barre collante non testée dans un navigateur ; si un conteneur parent coupe le défilement, elle ne collera pas).
- Journal : 2026-12-03, Sonnet 5.5. Barre Annuler/Enregistrer collante en bas (fond opaque, trait fin, marge de sécurité iPhone). Couleurs du club : déjà en place via le thème (titres = couleur du club, boutons actifs = brand avec texte au contraste calculé clair/sombre), donc rien à changer. Build OK.

### Bloc 3 : Contrôles finaux, écusson de la présentation, mise en ligne
- Statut : fait côté code, commité, push en attente du « ok » de Kevin
- Modèle : sonnet · Effort : medium · Dépend de : blocs 0 à 2
- Lancement : `/clear`, `/model sonnet`, `/effort medium`, `/bloc 3 PLAN-fiche-match-design.md`
- Étapes : contrôle complet (build, thèmes, téléphone, anciennes fiches, enregistrement) ; si Kevin n'a pas de meilleur logo : pastille à fond uni autour de l'écusson dans la présentation et le PDF ; commit en français ; push seulement après ton « ok ».
- Reste à finir : contrôle visuel par Kevin (thèmes, téléphone, ancienne fiche, enregistrement) ; « ok » pour le push ; si Kevin fournit un PNG transparent du logo AS Cannes, retirer la pastille (prop `pastille` sur EcussonClub).
- Journal : 2026-12-03, Sonnet 5.5. Build OK. Pas de meilleur logo fourni : option de secours faite, pastille ronde à fond blanc autour des deux écussons de la page d'intro de la présentation (prop `pastille` de EcussonClub, utilisée seulement là ; les petits écussons du coin restent inchangés). Pas de navigateur connecté : contrôles écran non faits par moi. ESLint signale 3 erreurs déjà présentes (setState dans un effet, ligne ~862), non liées au bloc, non touchées.
