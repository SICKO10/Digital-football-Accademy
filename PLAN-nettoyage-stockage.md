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
| 19b17e6c…/1789482804698.pdf | 20,4 | 2026-09-15 | 389413e7-751f-43a6-8476-891df3422d8e | éducateur A |
| 19b17e6c…/1789663606192.pdf | 19,9 | 2026-09-17 | 88301e8c-e5d3-4d7c-b3d6-3689a1f8cce0 | éducateur A |
| 19b17e6c…/1790854023586.pdf | 18,7 | 2026-10-01 | d4ecc282-76ae-42b7-9601-b862f3a681db | éducateur A |
| 19b17e6c…/1790858407821.pdf | 17,9 | 2026-10-01 | 44f91f45-b869-4784-b251-cf62037958cd | éducateur A |
| f99b69d4…/1793720658831.pdf | 15,5 | 2026-11-03 | 093b57de-c2e3-44da-a036-32888c71e38f | éducateur B |
| 75df7fba…/1794873567559.pdf | 15,2 | 2026-11-16 | 8c828c59-2dac-4ede-aede-ed2a1cdc985c | testfinal (compte test) |
| 19b17e6c…/1789473568898.pdf | 12,9 | 2026-09-15 | 8e40f6f2-71b4-4793-afa9-13d1ef173c7b | éducateur A |
| 19b17e6c…/1789473530943.pdf | 12,9 | 2026-09-15 | aucune (orphelin) | éducateur A |

Dossiers complets : `19b17e6c-77e9-48fd-a4ee-b17d590be499` (éducateur A, 6 fichiers, 102,7 Mo), `f99b69d4-bc88-4c4d-875b-bba253bcdc11`, `75df7fba-40e1-4c93-8902-91d7239c404c`.

Gain attendu au bloc 3 : 133,4 Mo (stockage total d'environ 274 Mo à environ 140 Mo). Une fois régénérées, les 7 fiches pèseront environ 1 Mo chacune.

### Bloc 3 : suppression des vieux PDF lourds (par Kevin, après sauvegarde)
- Statut : fait (2026-12-17), reste le test écran par Kevin (fiche testfinal) et le contrôle de l'Usage Supabase
- Modèle : opus · Effort : high · Coût : moyen
- Dépend de : blocs 1 et 2 en production
- Étapes : fonction serveur ou procédure manuelle du tableau de bord ; mettre `fichier_url` à vide pour les séances concernées ; supprimer les fichiers ; vérifier l'Usage Supabase et l'ouverture de fiches.

### Bloc 4 : nettoyage planifié des fiches non utilisées
- Statut : fait (2026-12-17), en production en mode à blanc ; SQL vérifié 9/9, fonction en ligne, premier passage réussi ; activation du mode réel après relecture du journal vers le 20 janvier 2027
- Modèle : opus · Effort : high · Coût : moyen
- Étapes : journal des suppressions, délai de grâce de 30 jours, phase à blanc quelques semaines, puis activation sur validation de Kevin.

#### Résultat du bloc 4

**Règle.** Chaque nuit à 02:45 UTC, un PDF de `documents/fiches/` créé il y a plus de 30 jours est repéré (« orphelin » si aucune séance ne pointe vers lui, « ancien » sinon). Comme l'app remplace le PDF à chaque régénération, « créé il y a plus de 30 jours » veut dire « ni recréé ni modifié depuis 30 jours ». Un PDF rattaché à une séance dont la fiche n'est pas en base n'est jamais proposé (impossible à recréer). Au plus 100 fichiers par nuit. Volume réel : environ 15 fiches par mois, soit environ 15 Mo par mois au régime léger.

**Mode à blanc (au départ).** Les fichiers repérés sont seulement notés au journal. Rien n'est supprimé, aucune séance n'est touchée.

**Mode réel (plus tard, sur « ok » de Kevin).** Pour chaque PDF : les séances qui pointent encore vers lui ont `fichier_url` vidé (seulement si le lien n'a pas changé entre-temps), puis le fichier est supprimé par l'API Storage. L'app recrée un PDF léger au prochain partage (bloc 1). Une panne sur un fichier est notée et n'arrête pas les autres ; le fichier sera repris la nuit suivante.

**Pièces.**
- `supabase_nettoyage_planifie_bloc4.sql` : tables `nettoyage_stockage_reglages` (mode, délai, plafond), `nettoyage_stockage_passages` (un passage par jour, verrou en base), `nettoyage_stockage_journal` (un fichier par ligne) ; fonctions serveur `nettoyage_commencer`, `nettoyage_fiches_candidats`, `nettoyage_fiches_detacher` ; extension `pg_net` ; tâche pg_cron `nettoyage-stockage-fiches`. Le tout réservé au serveur.
- `supabase_nettoyage_planifie_bloc4_verification.sql` : 9 contrôles, attendu 9/9.
- `supabase/functions/nettoyage-stockage/index.ts` + `verify_jwt = false` dans `supabase/config.toml`. Pas de clé dans la tâche de nuit : la fonction ne fait que ce que disent les réglages, une fois par jour, et ne renvoie que des compteurs.

**Ordre de mise en place.** 1) Kevin exécute `supabase_nettoyage_planifie_bloc4.sql` (sauvegarde du 2026-12-17 12:55 déjà faite), puis le fichier de vérification (9/9). 2) Sur « ok » de Kevin, Claude met en ligne la fonction (`supabase functions deploy nettoyage-stockage --no-verify-jwt`) et lance un premier passage à blanc. 3) Les nuits suivantes tournent seules.

**Lire le journal** (lecture seule) :
`select jour, mode, nb_candidats, nb_supprimes, round(octets_liberes/1048576.0,1) as mo, nb_erreurs, message from nettoyage_stockage_passages order by jour desc limit 30;`

**Activation du mode réel.** Pas avant que la phase à blanc ait montré de vrais fichiers repérés : il n'y a aucun PDF de fiche aujourd'hui, les premiers atteindront 30 jours vers le 16 janvier 2027. Kevin relit alors le journal ; Claude fournit la ligne d'activation à ce moment-là seulement (pas de commande d'activation prête à l'avance).

### Bloc 5 : logos, bannières et autres buckets
- Statut : en cours. Partie lecture seule faite (2026-12-17) ; suppression des 14 fichiers faite (14/14, stockage de 141 à 38,4 Mo). Kevin choisit (a) : retrait de l'ancien fichier à l'envoi, pas d'extension du nettoyage de nuit. SQL appliqué et vérifié, en production (d23f5c6, Vercel success, 2026-12-17). Fait ; reste le test du remplacement de logo par Kevin
- Modèle : opus · Effort : high · Coût : moyen
- Dépend de : bloc 0 (recensement complet) et bloc 4 validé
- Étapes : étendre le nettoyage planifié bucket par bucket, à blanc d'abord.

#### Résultat du bloc 5, partie lecture seule (prod, 2026-12-17)

**Méthode.** Chaque fichier du stockage (hors `documents/fiches/`, déjà couvert par le bloc 4) est cherché dans toutes les colonnes texte et JSON des tables de la base. Puis contrôle du code : qui écrit et qui lit chaque bucket.

**Bilan.** 77 fichiers, environ 141 Mo. 63 sont utilisés (environ 39 Mo). 14 ne sont référencés nulle part (102,1 Mo) :

| Bucket / dossier | Fichiers | Mo | Pourquoi personne ne les utilise |
|---|---|---|---|
| clips / 308a5dc7… (joueur C) | 5 | 57,6 | Clips de juin. L'app n'envoie plus rien vers `clips` ; son profil pointe aujourd'hui vers un lien Veo ; la table `clips` est vide. |
| videos / 47bd5898… (compte D) | 2 | 38,5 | Deux fois la même vidéo (juin). Compte sans profil, dernière connexion le 19/06. L'app n'envoie plus rien vers `videos`. |
| documents / sponsors/ (4 sponsors) | 6 | 4,8 | Anciens logos et bannières remplacés par un nouvel envoi : la fiche sponsor pointe vers le nouveau fichier, l'ancien reste. |
| proofs / prep_physique/e16c5cd5… | 1 | 0,3 | Preuve remplacée par une autre pour le même exercice. |

**Fichiers utilisés (confirmés, remplace les « à confirmer » du bloc 0).** `documents/sponsors/` → `sponsors.logo_url`, `sponsors.banniere_url` (aucun fichier pour `sponsors_club`, `stages_sponsors`, `tournois_sponsors` aujourd'hui) ; `documents/diplomes/` → `profil_educateur.diplome_url` ; `documents/logos-competition/` → `logos_competition.logo_championnat_url` ; `proofs/prep_physique/` → `soumissions_prep.proof_url` (50 fichiers) ; `planning-semaine` → `profiles.planning_semaine_url` ; `rapports` → `demandes.rapport_pdf_url`. Aucune affiche de composition ni preuve sponsor dans le stockage pour l'instant.

**Découverte hors périmètre.** Deux logos de sponsors pointent vers un fichier qui n'existe plus (adresse en 400) : sponsors « Digital Football » (fc6ad4dd…) et « Carrefour » (7fa6bc80…), même club (af8db5d3…). Leur logo s'affiche cassé.

**Ce que cela change pour la suite du bloc.**
1. Les 7 fichiers de `clips` et `videos` (96 Mo) ne se reproduiront pas : l'app n'écrit plus dans ces buckets. C'est un nettoyage unique (comme le bloc 3), pas un travail de nuit.
2. Ce qui s'accumule encore, ce sont les fichiers remplacés (logos, bannières, preuves) : quelques Mo par an. L'extension du nettoyage de nuit à ces dossiers garde un intérêt, mais faible.
3. Le vrai remède, comme pour les fiches (cfc5dc7) : retirer l'ancien fichier au moment où on en envoie un nouveau (sponsors, preuves).

### Bloc 6 : clôture
- Statut : fait (2026-12-17) côté Claude ; reste le contrôle de l'Usage Supabase par Kevin et le commit sur « ok »
- Modèle : sonnet · Effort : medium
- Étapes : contrôle de l'Usage Supabase avant le 16 janvier 2027, mise à jour de la mémoire, commit et push avec ton « ok ».

## Reste à finir
- Test écran par Kevin : compte testfinal, Mes séances, partager la fiche du 16/11 (séance 8c828c59) : un PDF léger (environ 1 Mo) doit être recréé.
- Contrôle de l'Usage Supabase par Kevin (tableau de bord, mise à jour avec quelques heures de retard) : attendu environ 40 Mo de stockage, bien sous 1,1 Go, avant le 16 janvier 2027. Lecture directe de la prod le 2026-12-17 (bloc 6) : 38,4 Mo de stockage (proofs 30,9 ; documents 5,6 ; planning-semaine 1,9), base 71 Mo.
- Commit de `supabase_nettoyage_fiches_bloc3.sql` et du plan, avec l'« ok » de Kevin.
- Bucket `documents-medicaux` lu par SanteJoueur et SanteEquipe mais absent de la prod : à vérifier (hors périmètre nettoyage).
- Bloc 4 : vérifier le 18/12 que la tâche de nuit a bien appelé la fonction : le journal doit montrer un passage du 2026-12-18 (requête « Lire le journal » ci-dessus). Relecture du journal vers le 20 janvier 2027 avant toute activation du mode réel.
- Commit des fichiers du bloc 4 (avec ceux du bloc 3) sur « ok » de Kevin.
- Bloc 5 : SQL `supabase_stockage_retrait_bloc5.sql` appliqué par Kevin et vérifié (règle `retirer_ses_fichiers` en place) ; mis en ligne sur « ok ». Test par Kevin : sur le club test, remplacer le logo d'un sponsor ; l'ancien fichier doit disparaître du dossier `documents/sponsors/<id>/`.
- Limite du bloc 5 : un ancien fichier envoyé par un autre compte (autre membre du staff) n'est pas retiré, la règle le refuse ; retrait d'un document sponsor de la liste et suppression d'un sponsor laissent encore leurs fichiers (petits volumes, à reprendre si besoin).
- Sécurité stockage : règles d'accès du stockage à revoir dans un chantier sécurité (détail gardé hors de ce dépôt public, dans la mémoire de Claude).
- Logos cassés des sponsors « Digital Football » et « Carrefour » (fichier absent du stockage) : à renvoyer depuis l'espace club (hors périmètre).
- `Journal :`
  - Bloc 0 : 2026-12-17, Sonnet 5.5, lecture seule uniquement. Découverte : 45 liens `fichier_url` morts, stockage déjà à environ 274 Mo.
  - Bloc 1 : 2026-12-17, Sonnet 5.5. DashboardEducateur.jsx seul : contrôle (requête HEAD, 400/404 = perdu) avant « Fichier », « Partager » de la liste et à l'ouverture de l'aperçu ; lien mort oublié, PDF léger régénéré au Partager. Pas de SQL sur les 45 liens morts (le code suffit). Build OK, absent du stockage = 400 vérifié. Club/joueur ne lisent pas fichier_url : rien à changer.
  - Bloc 2 : 2026-12-17, Opus 5.5, lecture seule. 8 PDF lourds (133,4 Mo), 1 seul orphelin ; les 15 orphelins de septembre cités plus haut n'existent plus. Statut du bloc 1 corrigé en « fait ».
  - Bloc 3 : 2026-12-17, Opus 5.5. Liste validée par Kevin. Bloc 1 mis en production (502b470, Vercel Ready). Copie des 8 PDF + correspondance séance/lien dans `~/Sauvegardes-DigitalFootball/fiches-pdf-avant-bloc3-2026-12-17/` (138 Mo ; le script de sauvegarde ne copie que la base). SQL `supabase_nettoyage_fiches_bloc3.sql` écrit, test à blanc = 7 séances. Choix : suppression des fichiers au tableau de bord (8 fichiers, 3 dossiers), pas de fonction serveur. SQL appliqué par Kevin (7/7 liens vidés, fiches présentes). Premier essai au tableau de bord sans effet ; suppression refaite par Kevin avec `supabase storage rm` : 8 PDF absents (adresses publiques en 400), `documents` de 144,9 à 11,4 Mo, stockage total d'environ 274 à environ 141 Mo. Reste dans `fiches/` un `.emptyFolderPlaceholder` de 0 Mo créé par le tableau de bord, sans importance.
  - Bloc 4 : 2026-12-17, Opus 5.5. Constats prod (lecture) : aucun PDF dans `fiches/`, pg_cron actif (2 tâches), pg_net disponible mais pas activé, aucun déclencheur sur `seances_uploadees`, `last_accessed_at` de storage non fiable comme signe d'usage (donc règle sur l'âge du fichier). Choix : fonction en ligne appelée par pg_cron + pg_net, sans clé (verrou un passage par jour), suppression par l'API Storage seulement. Tests : SQL appliqué sur un Postgres 17 local jetable avec copie de la structure Supabase utile (sélection exacte sur 10 cas : récent, orphelin, lié, fiche absente, deux séances, autre dossier, autre bucket, dossier vide, lien avec `?t=`, plafond), verrou du jour, détachement sans toucher un lien régénéré, refus pour anon/authenticated, second lancement refusé, vérification 8/9 en local (pg_net absent en local seulement). Fonction : `deno check` sans erreur, déroulé à blanc / réel / panne / déjà fait testé avec une fausse base. Sauvegarde `~/Sauvegardes-DigitalFootball/2026-12-17_1255`. Ensuite : SQL appliqué par Kevin (cron n° 3), vérification prod 9/9, fonction mise en ligne sur « ok » (`--no-verify-jwt`), premier passage à blanc réel : 0 fichier repéré, 0 erreur, passage n° 1 noté ; second appel du jour refusé (`deja_fait`), cible inconnue refusée. Non testé : l'appel par la tâche de nuit elle-même (première nuit le 18/12).
  - Bloc 5 (lecture seule) : 2026-12-17, Opus 5.5. Dépendance « bloc 4 validé » non remplie (nuit du 18/12 pas encore passée) : sur choix de Kevin, seule la partie lecture seule est faite. Recoupement de 77 fichiers avec toutes les colonnes texte et JSON de la base, plus contrôle du code : 15 fichiers non référencés (102 Mo), dont 96 Mo dans `clips` et `videos`, buckets que l'app n'utilise plus. 2 logos de sponsors cassés découverts. Rien n'a été modifié.
  - Bloc 5 (suppression) : 2026-12-17, Opus 5.5. Correction : 14 fichiers et non 15 (erreur d'addition, total 102,1 Mo exact). Kevin valide la suppression des 14, y compris clips du joueur C et vidéos du compte D. Liste revérifiée juste avant (toujours non référencés). Copie des 14 fichiers (tailles conformes, 105 Mo) dans `~/Sauvegardes-DigitalFootball/stockage-avant-bloc5-2026-12-17/` ; sauvegarde de la base `2026-12-17_1308`. Script `nettoyage_stockage_bloc5_suppression.sh` : 14 chemins nommés un par un, pas de suppression de dossier, contrôle des adresses après coup ; testé à blanc (syntaxe et chemins). Lancé par Kevin : 14/14 adresses en 400. Contrôle en base : 63 fichiers, 38,4 Mo (documents 5,6 ; proofs 30,9 ; planning-semaine 1,9 ; rapports 0), `clips` et `videos` vides ; les 62 fichiers hors fiches sont tous référencés.
  - Bloc 5 (retrait à l'envoi) : 2026-12-17, Opus 5.5. Kevin choisit (a). Découverte : aucune règle DELETE sur `storage.objects`, donc le retrait de l'ancien PDF de fiche (cfc5dc7) échouait sans bruit ; `owner_id` est rempli pour tous les envois (50/50 preuves au nom du joueur). Ajouts : `src/lib/stockage.js` (`retirerAncienFichier` : seulement après enregistrement réussi, seulement dans le dossier attendu, jamais le nouveau fichier, refus de `..`, échec silencieux) ; branché sur logo et bannière sponsor, preuve de contrepartie (`GestionSponsors.jsx`, `majContrepartieSuivi` renvoie maintenant vrai/faux) et preuve de prépa physique (`PrepPhysiqueJoueur.jsx`). SQL `supabase_stockage_retrait_bloc5.sql` : DELETE pour `authenticated`, buckets documents et proofs, fichiers dont le compte est propriétaire. Tests : 11/11 cas du garde-fou avec un faux stockage, build OK. Non testé : la suppression réelle (attend le SQL et la mise en ligne).
  - Bloc 5 (mise en ligne) : SQL appliqué par Kevin, règle vérifiée en base. Dépôt GitHub public : comptes du plan remplacés par des lettres, détail de la faille du stockage retiré du plan (gardé dans la mémoire de Claude). Commit d23f5c6 limité au chantier nettoyage (autres changements en cours laissés hors commit), version commitée construite seule avec succès, push, Vercel success.
  - Bloc 6 : 2026-12-17, Sonnet 5.5. Clôture : mémoire de Claude mise à jour, statut du plan à jour. Lecture prod : 38,4 Mo de stockage, base 71 Mo. Passage de nuit du 18/12 pas encore possible à vérifier. Commit en attente du « ok » de Kevin.
