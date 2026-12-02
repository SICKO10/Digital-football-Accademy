# BRIEF : Affiche de composition (causerie)

Statut : brief écrit le 2026-12-02 d'après les réponses de Kevin. Aucun code, aucun SQL. Suite : `/plan` (Opus, session neuve) puis `/bloc N PLAN-affiche-compo.md`.

## Objectif
Depuis la causerie d'avant-match, l'éducateur télécharge une affiche verticale (format story) de la composition, dans le style des affiches de composition d'équipe de football (modèle fourni par Kevin : fond sombre, titre en haut, joueurs en cadres photo avec halo et bandeau de nom blanc, terrain avec ses lignes en fond, gardien en bas). Même système de composition que l'existant, nouveau visuel.

## Décisions de Kevin (2026-12-02)
- Fond : couleurs du club (principale et secondaire), sur une base sombre.
- Joueur sans photo : initiales dans un cercle de couleur.
- Remplaçants : affichés avec leur numéro (rangée en bas de l'affiche).
- Titre : « LA COMPO DE [équipe] », adversaire en sous-titre.
- Logo du club en haut à gauche, logo du championnat en bas à droite.
- Utilisateur : seulement l'éducateur, dans la causerie. Pas de vue club.

## Ce qui existe (vérifié dans le code)
- [CauserieAvantMatch.jsx](src/components/CauserieAvantMatch.jsx) : composition (formation, titulaires, remplaçants, affichage prénom ou nom), logo du club et de l'adversaire déjà chargés, export PDF de la présentation via html2canvas.
- [CompositionTerrain.jsx](src/components/CompositionTerrain.jsx) : terrain avec photos (avatar_url), initiales si absente, numéro et nom.
- Couleurs du club : profiles.couleur_principale et couleur_secondaire, logo : profiles.avatar_url (déjà utilisés par FichePlanPhase et la fiche d'évaluation imprimable).

## Inconnu à traiter au bloc 0
- Logo du championnat : aucun champ trouvé qui le stocke par compétition. À confirmer, puis proposer : envoi du logo par l'éducateur, rangé avec la compétition. Probablement un champ ou une table en base : SQL en Opus, appliqué par Kevin seulement après accord, avec sauvegarde avant.

## Contraintes
- Rien d'envoyé ni publié : l'outil génère une image PNG que l'éducateur télécharge. Droit à l'image (joueurs mineurs) : la publication sur les réseaux reste de la responsabilité du club, à rappeler dans l'interface par une courte mention.
- Pas d'emoji décoratif. Texte d'interface en français, sans tiret long.
- Image générée côté navigateur (html2canvas déjà présent) ; photos servies avec crossOrigin pour ne pas bloquer l'export ; tester avec un joueur sans photo et un nom long.
- Format : 1080 x 1920 px (story), lisible aussi en carré si possible (à décider au plan).
- Ne pas défaire l'existant : la composition à l'écran, la présentation et le PDF restent identiques.

## Critères de réussite
- Bouton « Télécharger l'affiche » dans la composition de la causerie, PNG propre avec 11 titulaires et les remplaçants.
- Fonctionne pour toutes les formations existantes (la position de chaque joueur vient de la composition actuelle).
- Couleurs du club respectées avec un texte toujours lisible (fonction texteSur).
- Joueur sans photo : initiales ; équipe sans logo : nom seulement ; compétition sans logo : zone omise proprement.
