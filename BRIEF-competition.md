# BRIEF : Module Compétition (classement, calendrier, résultats)
Date : 2026-11-30 · Statut : prêt pour /plan

## Vision en 3 lignes
Un espace « Compétition » dans le dashboard éducateur et le dashboard club : classement de la poule, calendrier, résultats, fiche match, fiche club adverse, statistiques.
Version locale d'abord, nourrie par des données d'exemple rangées comme une compétition FFF (compétition > phase > poule > journée > match).
La source de données est isolée : le jour d'un accès officiel (FFF, Ligue ou District), on la remplace sans toucher aux écrans.

## Pour qui, et ce qui change pour eux
- **Éducateur** : aujourd'hui il jongle entre le site ou l'appli FFF et Digital Football. Demain, il voit son classement, son prochain adversaire et prépare le match au même endroit.
- **Club (président, directeur sportif)** : aujourd'hui, suivre les 10 à 20 équipes du club, c'est ouvrir autant de pages FFF. Demain : une vue de toutes les équipes, filtrable par catégorie, et le bilan du week-end en un coup d'œil.
- **Kevin** : une maquette concrète à montrer à la FFF ou à la Ligue pour appuyer la demande d'accès.

## Promesse et différenciation
« Toute la compétition de vos équipes, reliée à votre préparation de la semaine. »
Le site FFF affiche des chiffres ; Digital Football les relie au travail de l'éducateur (causerie, plan de jeu, discipline, stats internes).

## Parcours et éléments à produire
**Couche données (invisible)**
- `src/lib/competition/` : une interface unique (getCompetitionsEquipe, getClassement, getCalendrier, getMatch, getClub, getStatsPoule) et une première source « exemple » lisant un fichier JSON local.
- Données d'exemple : le club connecté avec son vrai nom et son logo Digital Football, adversaires fictifs, une poule par catégorie, une saison en cours (environ 10 journées jouées sur 22). [HYPOTHÈSE]
- Logos adverses : écussons générés (initiales + deux couleurs), pas de vrais logos.

**Dashboard éducateur** (pour chacune de ses équipes, sélecteur s'il en a deux)
- Classement de la poule (rang, points, J, G, N, P, buts pour/contre, différence, forme sur les 5 derniers), son équipe mise en avant.
- Calendrier et résultats par journée, prochain match en tête.
- Fiche match : score, date, lieu, journée, historique des confrontations.
- Fiche club adverse : position, forme, attaque et défense, résultats domicile/extérieur.
- Statistiques de l'équipe dans la poule : évolution du rang journée par journée, moyennes de buts, séries.

**Dashboard club**
- Vue de toutes les équipes du club : une carte par équipe (catégorie, rang, dernier résultat, prochain match).
- Filtres par catégorie (U13 à Seniors, féminines), puis entrée dans le même détail que l'éducateur.
- Statistiques club : bilan global (victoires, nuls, défaites), meilleure attaque, meilleure défense, équipes en course pour la montée ou en danger.

**Garde-fous**
- Tout marqué « Données d'exemple » à l'écran.
- Module visible seulement en local (`import.meta.env.DEV`) : un push sur main ne le montre pas en production.

## Idées signature [IDÉE]
1. **« Préparer ce match »** : depuis le prochain match, ouvrir la causerie d'avant-match (composant existant CauserieAvantMatch) avec l'adversaire et sa forme déjà remplis. C'est le lien que la FFF ne fera jamais.
2. **« Le week-end du club »** : un récapitulatif de tous les résultats du club, exportable en image pour les réseaux du club. C'est la tâche du lundi matin de chaque secrétaire de club. Export seulement, aucune publication automatique.
3. **Courbe de saison et objectifs** : évolution du rang journée après journée, et ce qu'il reste à faire pour la montée ou le maintien (« il faut X points sur les Y derniers matchs »). Ça parle aux joueurs comme aux dirigeants.

## Contraintes (plateforme, existant, budget, délai)
- React + Vite ; DashboardEducateur.jsx et DashboardClub.jsx sont très gros : nouveaux écrans dans des composants séparés, branchés par un onglet.
- Existant réutilisable : CarteMatchAVenir, CauserieAvantMatch, StatsEquipe, classement des tournois (TournoiPublic).
- Chantier design identité : anti look IA, couleurs du club respectées, pas d'emojis.
- Rien en base, rien en production, aucun appel à la FFF (api-dofa.fff.fr et epreuves.fff.fr bloquent les accès automatiques, vérifié le 2026-11-30 ; on ne contourne pas).

## Décisions prises
- Les deux dashboards, version poussée (Kevin, 2026-11-30).
- Données d'exemple locales, source remplaçable plus tard.
- Visible seulement en local.
- Adversaires et logos adverses fictifs ; le club connecté garde son vrai nom.
- Les trois idées signature sont gardées (Kevin, 2026-11-30).
- Décidé par Claude (Kevin n'a pas tranché) :
  - Placement : un onglet « Compétition » dans chaque dashboard, plus un encart « prochain match + rang » sur l'accueil.
  - Accès club : tout le staff club, en lecture.
  - Classement à partir des U13 ; U7 à U11 (plateaux) : calendrier et résultats seulement.
  - Export image du week-end : bouton de téléchargement PNG côté navigateur, aucune publication.

## Questions ouvertes
Aucune.

## Hors périmètre
- Toute récupération de données sur les sites FFF.
- Tables Supabase, mise en production, publication sur les réseaux.
- Vrais logos d'autres clubs.

## Ce que je dois fournir (accès, textes, photos, logos, comptes)
- Rien pour la maquette. Plus tard : la réponse de la FFF ou de la Ligue et les conditions d'accès.
