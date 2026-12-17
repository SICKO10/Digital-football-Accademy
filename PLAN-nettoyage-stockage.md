# PLAN : nettoyage du stockage Supabase
Date : 2026-12-17 · Suite de la lecture du mail Supabase (1,11 Go pour 1,1 Go, fair use au 16 janvier 2027).
Objectif : repasser durablement sous la limite et ne plus accumuler de fichiers inutiles, sans casser une fiche utilisée.

## Constats (lecture seule en prod, 2026-12-17)
- Base de données : 70 Mo. Le poids est dans le stockage : bucket `documents` 935 Mo, dont `fiches/` 908 Mo (80 PDF).
- Septembre à novembre : PDF de 10 à 36 Mo (anciens PNG). Depuis le correctif JPEG (bd8a57d), environ 1 Mo.
- 28 PDF orphelins (217 Mo), aucun enregistrement de séance ne les référence. Correction anti-orphelins poussée (cfc5dc7).
- Autres buckets : clips 58 Mo, videos 38 Mo, proofs 31 Mo. Logos et bannières : faibles mais à recenser.

## Décisions de Kevin
- Un lien de PDF de plus d'une semaine peut cesser de fonctionner si cela allège le stockage.
- Aucune suppression sans sauvegarde (`~/Sauvegardes-DigitalFootball/sauvegarder.sh`) et sans liste validée par Kevin.
- Suppression par le tableau de bord ou par une fonction avec droits serveur, jamais par SQL direct sur `storage.objects`.

## Principe
1. Les vieux PDF lourds (plus de 3 Mo, plus de 7 jours) sont supprimés. La fiche reste intacte : son contenu vit dans `seances_uploadees.fiche_seance`.
2. Quand une fiche sans PDF est ouverte ou partagée, l'app régénère un PDF léger (JPEG, environ 1 Mo) et retire l'ancien (déjà codé).
3. Un nettoyage planifié supprime les fichiers non utilisés depuis plus de 30 jours, d'abord à blanc.

## Blocs

### Bloc 0 : inventaire des usages (lecture seule)
- Statut : fait (2026-12-17)
- Modèle : sonnet · Effort : medium · Coût : faible
- Lancement : `/clear`, `/model sonnet`, `/effort medium`, `/bloc 0 PLAN-nettoyage-stockage.md`
- Étapes : où `fichier_url` des séances est lu côté éducateur, joueur, club (téléchargement, partage, impression) ; que se passe-t-il si `fichier_url` est vide ; liste de toutes les colonnes qui contiennent une adresse de fichier, bucket par bucket (logos, bannières, sponsors, preuves, clips, vidéos, affiches).
- Résultat : tableau « bucket, table, colonne » dans ce plan.

#### Résultat du bloc 0 (lecture seule, prod, 2026-12-17)

**Où `fichier_url` des séances est lu.** Uniquement dans `src/pages/DashboardEducateur.jsx` : liste Mes séances (boutons « Fichier » et « Partager », vers 6643), fenêtre d'aperçu de la fiche (vers 13801), sauvegarde d'une fiche (vers 4057, 4091), régénération (vers 3996). Club, coach et joueur ne lisent pas `fichier_url` (le club ne le sélectionne pas, le coach lit `select *` mais n'affiche pas le lien). Donc le bloc 1 concerne seulement l'écran éducateur.

**Si `fichier_url` est vide.** C'est déjà géré côté éducateur : le bouton « Fichier » disparaît, « Partager » ouvre l'aperçu, et l'aperçu génère le PDF à la volée puis l'enregistre.

**Point critique, à traiter au bloc 1.** `fichier_url` est rempli mais le fichier n'existe plus : sur 52 séances qui ont un lien, 45 pointent vers un fichier déjà supprimé du stockage (7 seulement existent encore). L'app affiche alors « Fichier » et « Partager » avec un lien mort, sans régénérer. Deux options pour le bloc 1 : (a) mettre `fichier_url` à vide pour ces 45 séances (SQL par Kevin), (b) faire régénérer l'app quand le lien ne répond pas. Recommandé : (a) pour l'existant, plus un contrôle simple côté app.

**État du stockage (différent du constat du 17/12 matin).** Les 80 PDF de `fiches/` ont déjà été en grande partie supprimés. Total actuel environ 274 Mo. `documents` 144,9 Mo (23 fichiers dont 8 PDF de fiches = 133 Mo, un seul éducateur en a 6 pour 102,7 Mo), `clips` 57,6 Mo (5), `videos` 38,5 Mo (2), `proofs` 31,1 Mo (51), `planning-semaine` 1,9 Mo, `rapports` 0 Mo (2). Le plan est donc à réévaluer : le risque de dépassement de 1,1 Go est écarté pour l'instant, le nettoyage sert maintenant à ne pas réaccumuler.

**Tableau bucket, table, colonne** (colonnes contenant une adresse, source : base de prod et code)

| Bucket | Dossier | Table.colonne | Certitude |
|---|---|---|---|
| documents | fiches/ | seances_uploadees.fichier_url | confirmé |
| documents | sponsors/ | sponsors.logo_url, sponsors.banniere_url, sponsors_club.logo_url, stages_sponsors.logo_url, tournois_sponsors.logo_url | à confirmer table par table (5 chemins d'upload dans GestionSponsors) |
| documents | diplomes/ | profil_educateur.diplome_url | probable |
| documents | logos-competition/ | logos_competition.logo_championnat_url, logo_coupe_url | probable |
| documents | affiches (AfficheCompo) | à identifier (colonne non trouvée dans la liste, peut-être un champ JSON) | à confirmer |
| proofs | prep_physique/ | soumissions_prep.proof_url, screenshot_url | confirmé par le code |
| proofs | (sponsors) | sponsors preuves (GestionSponsors, 2 uploads) | à confirmer |
| clips | un dossier par compte | profiles.clip_url, clips.video_url | probable |
| videos | un dossier par compte | profiles.video_url, reels.video_url | probable |
| rapports | racine | demandes.rapport_pdf_url | confirmé par le code |
| planning-semaine | un dossier par compte | profiles.planning_semaine_url | probable |
| (aucun bucket trouvé) | | suivi_medical.document_path | le code lit le bucket `documents-medicaux` qui n'existe pas dans la prod : les documents médicaux ne peuvent pas être lus, à signaler |
| ailleurs (pas du stockage Supabase ?) | | avatar_url, photo_url, image_url, image_hero_url, image_fond_url, carte_fifa_url, terrain_fonds.image_url, stages.image_url, club_posts.image_url | à vérifier au bloc 5 : aucun upload vers un bucket Supabase trouvé dans le code, probablement un service externe |

Les « à confirmer » se règlent par une requête de recoupement au bloc 5 (comparer chaque fichier du bucket à ces colonnes).

### Bloc 1 : régénération à la demande
- Statut : fait (2026-12-17)
- Modèle : sonnet · Effort : medium · Coût : moyen
- Lancement : `/clear`, `/model sonnet`, `/effort medium`, `/bloc 1 PLAN-nettoyage-stockage.md`
- Dépend de : bloc 0
- Étapes : partout où une fiche sans PDF est affichée ou partagée, générer le PDF léger au besoin, sans bouton mort ni message d'erreur pour l'éducateur ; joueur et club : montrer la fiche à l'écran si le PDF manque.
- Test : fiche test sans PDF, ouverture, partage, vérifier un seul fichier créé et léger.

### Bloc 2 : liste des vieux PDF lourds et des orphelins (lecture seule)
- Statut : fait (2026-12-17), liste en attente de validation par Kevin
- Modèle : opus · Effort : high · Coût : moyen
- Lancement : `/clear`, `/model opus`, `/effort high`, `/bloc 2 PLAN-nettoyage-stockage.md`
- Étapes : requêtes en lecture seule : PDF de plus de 3 Mo et plus de 7 jours, orphelins, par compte ; Kevin valide la liste.

#### Résultat du bloc 2 (lecture seule, prod, 2026-12-17)

Il reste 8 PDF dans `documents/fiches/`, pour 133,4 Mo. Tous dépassent 3 Mo et ont plus de 7 jours. Les 7 séances liées ont leur contenu en base (`fiche_seance` rempli, de 7 à 42 Ko) : la fiche reste régénérable en PDF léger.

| Fichier (`fiches/<compte>/…`) | Mo | Créé | Séance (`seances_uploadees.id`) | Compte |
|---|---|---|---|---|
| 19b17e6c…/1789482804698.pdf | 20,4 | 2026-09-15 | 389413e7-751f-43a6-8476-891df3422d8e | anthony.malot613 |
| 19b17e6c…/1789663606192.pdf | 19,9 | 2026-09-17 | 88301e8c-e5d3-4d7c-b3d6-3689a1f8cce0 | anthony.malot613 |
| 19b17e6c…/1790854023586.pdf | 18,7 | 2026-10-01 | d4ecc282-76ae-42b7-9601-b862f3a681db | anthony.malot613 |
| 19b17e6c…/1790858407821.pdf | 17,9 | 2026-10-01 | 44f91f45-b869-4784-b251-cf62037958cd | anthony.malot613 |
| f99b69d4…/1793720658831.pdf | 15,5 | 2026-11-03 | 093b57de-c2e3-44da-a036-32888c71e38f | abdessamad83420 |
| 75df7fba…/1794873567559.pdf | 15,2 | 2026-11-16 | 8c828c59-2dac-4ede-aede-ed2a1cdc985c | testfinal (compte test) |
| 19b17e6c…/1789473568898.pdf | 12,9 | 2026-09-15 | 8e40f6f2-71b4-4793-afa9-13d1ef173c7b | anthony.malot613 |
| 19b17e6c…/1789473530943.pdf | 12,9 | 2026-09-15 | aucune (orphelin) | anthony.malot613 |

Dossiers complets : `19b17e6c-77e9-48fd-a4ee-b17d590be499` (anthony.malot613, 6 fichiers, 102,7 Mo), `f99b69d4-bc88-4c4d-875b-bba253bcdc11`, `75df7fba-40e1-4c93-8902-91d7239c404c`.

Gain attendu au bloc 3 : 133,4 Mo (stockage total d'environ 274 Mo à environ 140 Mo). Une fois régénérées, les 7 fiches pèseront environ 1 Mo chacune.

### Bloc 3 : suppression des vieux PDF lourds (par Kevin, après sauvegarde)
- Statut : en cours (2026-12-17), liste des 8 validée par Kevin
- Modèle : opus · Effort : high · Coût : moyen
- Dépend de : blocs 1 et 2 en production
- Étapes : fonction serveur ou procédure manuelle du tableau de bord ; mettre `fichier_url` à vide pour les séances concernées ; supprimer les fichiers ; vérifier l'Usage Supabase et l'ouverture de fiches.

### Bloc 4 : nettoyage planifié des fiches non utilisées
- Statut : à faire
- Modèle : opus · Effort : high · Coût : moyen
- Étapes : journal des suppressions, délai de grâce de 30 jours, phase à blanc quelques semaines, puis activation sur validation de Kevin.

### Bloc 5 : logos, bannières et autres buckets
- Statut : à faire
- Modèle : opus · Effort : high · Coût : moyen
- Dépend de : bloc 0 (recensement complet) et bloc 4 validé
- Étapes : étendre le nettoyage planifié bucket par bucket, à blanc d'abord.

### Bloc 6 : clôture
- Statut : à faire
- Modèle : sonnet · Effort : medium
- Étapes : contrôle de l'Usage Supabase avant le 16 janvier 2027, mise à jour de la mémoire, commit et push avec ton « ok ».

## Reste à finir
- Valider la liste du bloc 2 (8 fichiers) avant le bloc 3.
- Bucket `documents-medicaux` lu par SanteJoueur et SanteEquipe mais absent de la prod : à vérifier (hors périmètre nettoyage).
- `Journal :`
  - Bloc 0 : 2026-12-17, Sonnet 5.5, lecture seule uniquement. Découverte : 45 liens `fichier_url` morts, stockage déjà à environ 274 Mo.
  - Bloc 1 : 2026-12-17, Sonnet 5.5. DashboardEducateur.jsx seul : contrôle (requête HEAD, 400/404 = perdu) avant « Fichier », « Partager » de la liste et à l'ouverture de l'aperçu ; lien mort oublié, PDF léger régénéré au Partager. Pas de SQL sur les 45 liens morts (le code suffit). Build OK, absent du stockage = 400 vérifié. Club/joueur ne lisent pas fichier_url : rien à changer.
  - Bloc 2 : 2026-12-17, Opus 5.5, lecture seule. 8 PDF lourds (133,4 Mo), 1 seul orphelin ; les 15 orphelins de septembre cités plus haut n'existent plus. Statut du bloc 1 corrigé en « fait ».
