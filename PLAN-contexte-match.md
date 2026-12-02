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
- Statut : à faire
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
- Reste à finir :
- Journal :

### Bloc 1 : Saisie du contexte dans la fiche
- Statut : à faire
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 1 PLAN-contexte-match.md`
- Dépend de : bloc 0 (SQL appliqué)
- Étapes :
  - Dans la fiche de causerie, regrouper une section « Contexte du match » : classement (existant), domicile/extérieur, météo et température (existants), **type de terrain** (boutons) et précision libre.
  - Enregistrer dans `terrain_type` et `terrain_precision` ; relecture à la réouverture d'une fiche.
  - Ne rien casser pour les anciennes fiches (champs vides acceptés).
- Ce que je teste pour valider : renseigner, quitter, rouvrir : tout est là.
- Reste à finir :
- Journal :

### Bloc 2 : Page « Contexte du match » dans la présentation
- Statut : à faire
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 2 PLAN-contexte-match.md`
- Dépend de : bloc 1
- Étapes :
  - Remplacer la slide `adversaire` par `contexte` : les deux classements côte à côte (rang, points, différence de buts), puis une rangée d'infos (domicile/extérieur, date et heure, terrain, météo, degrés, match aller).
  - Mêmes thèmes sombre et clair, mode paysage court de téléphone, et rendu dans le PDF.
  - Pas de page si aucune info n'est renseignée ; on n'affiche que les infos présentes.
- Ce que je teste pour valider : présentation à l'écran, sur téléphone en paysage, et PDF téléchargé.
- Reste à finir :
- Journal :

### Bloc 3 : Saisie de la dernière confrontation et raccourci
- Statut : à faire
- Modèle : sonnet · Effort : high · Coût estimé : moyen
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort high`, puis `/bloc 3 PLAN-contexte-match.md`
- Dépend de : bloc 0
- Étapes :
  - Section « Dernière confrontation » dans la fiche : date, score, listes d'axes forts et d'axes faibles de l'adversaire.
  - Bouton « Reprendre le dernier rapport contre cette équipe » : recherche dans `rapports_analyse` (mode match, même éducateur et même équipe, nom d'adversaire comparé sans accents ni majuscules), prend le plus récent, pré-remplit date, score et propose les 4 notes comme brouillon d'axes à relire et reformuler. Message clair s'il n'y a rien.
  - Le brouillon ne remplace jamais ce qui est déjà saisi sans confirmation.
- Ce que je teste pour valider : avec un vrai rapport contre une équipe ; sans rapport ; avec des axes déjà saisis.
- Reste à finir :
- Journal :

### Bloc 4 : Page « Dernière confrontation », ordre des pages, vérification et mise en ligne
- Statut : à faire
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 4 PLAN-contexte-match.md`
- Dépend de : blocs 2 et 3
- Étapes :
  - Slide `derniere_confrontation` : date et score en en-tête, deux colonnes « Axes forts » et « Axes faibles » de l'adversaire. Absente si vide.
  - Vérifier l'ordre : Intro, Contexte, Dernière confrontation, Composition, Avec ballon...
  - Contrôles : thèmes, paysage court, PDF, anciennes fiches sans ces données, build sans erreur.
  - Commit en français, push seulement après ton « ok ».
- Ce que je teste pour valider : parcours complet en production après le push.
- Reste à finir :
- Journal :
