# PLAN : Espace sponsor, étapes 3 et 4 (encarts publicitaires, clôture, reconduction, versions du contrat)

Date : 2026-12-29 · Brief : `BRIEF-espace-sponsor.md` (parcours sponsor 7 et 8, parcours club 2, 4, 5 et 6, « Chiffres partagés » pour l'audience, « Secteurs sensibles », découpage étapes 3 et 4) · Suite de `PLAN-espace-sponsor-etape1.md` (clos) et `PLAN-espace-sponsor-etape2.md` (code fait, en production, interrupteur des avantages éteint).
Commande de chaque bloc : `/bloc N PLAN-espace-sponsor-etape3.md`, une session neuve par bloc.

**Objectif.** Le sponsor modifie lui-même son encart du bandeau (logo, bannière, accroche, lien), le club le valide avant la mise en ligne, et les deux côtés voient la même audience (affichages et clics). Le club peut clôturer un partenariat en un geste, le reconduire d'une saison à l'autre sans réinvitation, et chaque modification des termes garde l'ancienne version visible des deux côtés.
**Sécurité de départ.** Rien ne change pour les clubs existants tant qu'ils n'allument pas l'interrupteur « Le sponsor gère ses encarts » sur une fiche (éteint par défaut). Le bandeau actuel continue de fonctionner tel quel.

Règles tenues pour tout le chantier (comme les étapes 1 et 2) : aucun commit, push ni déploiement sans ton « ok » (push sur `main` = production) ; aucune migration lancée par Claude (fichiers SQL relus et exécutés par toi, Claude lance seulement les SELECT de vérification) ; sauvegarde de chaque fichier existant dans `backups/espace-sponsor-etape3-AAAAMMJJ/` avant modification ; sauvegarde Supabase (`~/Sauvegardes-DigitalFootball/sauvegarder.sh`) avant chaque SQL ; jamais de retour arrière SQL prêt à lancer (fichier d'annulation verrouillé, comme aux étapes 1 et 2) ; toute fonction sponsor réservée au gérant passe par `sponsor_compte_gerant_id()`, jamais `sponsor_compte_actif_id()` (qui inclut les vendeurs).

---

## 1. Décisions déjà prises

| Sujet | Décision |
|---|---|
| Reconduction (tes réponses du 2026-12-29) | **Suite automatique, à reconfirmer.** Quand le club renouvelle, le sponsor reste rattaché à la nouvelle fiche sans nouvelle invitation ; il reconfirme les termes ; son offre QR est recopiée **en brouillon** et le club la republie ; les adhérents retrouvent la même carte. |
| Encarts payants | **Montant ajouté au contrat** : il entre dans le total dû et dans le suivi des paiements ; activer ou changer ce montant repasse les termes « à confirmer » côté sponsor. |
| Périmètre des encarts | **Bandeau du club seulement** (accueils joueur, éducateur et club, `SponsorsBar`). Bandeaux tournois et stages hors périmètre. |
| Versions du contrat | **Incluses** : à chaque modification après confirmation, l'ancienne version est gardée et montrée des deux côtés, avec ce qui a changé. |
| Déjà décidé dans le brief | Encart modifié par le sponsor, validé par le club ; l'ancien reste en ligne tant que le nouveau n'est pas validé ; refus avec motif ; option offerte ou payante par sponsor ; clôture : QR et encarts coupés aussitôt, chiffres gardés en lecture seule des deux côtés ; droits côté club = rôles déjà autorisés à gérer les sponsors. |

## 2. Règles par défaut que le brief ne tranche pas (à valider au bloc 0)

| # | Sujet | Règle proposée | Pourquoi |
|---|---|---|---|
| R1 | Contenu d'un encart | Logo, bannière, accroche (80 caractères au plus), lien (`https://` seulement, contrôlé côté base). Mêmes emplacements que le bandeau actuel. | Le bandeau existe déjà : on ne change pas sa forme, seulement qui le modifie. |
| R2 | Une version en attente | Un encart **en ligne** et au plus **un encart soumis** par fiche. Une nouvelle soumission remplace la précédente non encore validée. | File de validation simple pour le club. |
| R3 | Qui côté sponsor | **Gérant seul** (pas les vendeurs). | Brief : le vendeur n'a que la caisse. |
| R4 | Visuels envoyés par le sponsor | Un **dossier de stockage dédié** aux visuels des sponsors, écriture limitée au dossier de chaque compte sponsor, 2 Mo maximum, JPEG, PNG ou WebP, compression dans le navigateur (même méthode que les bannières d'équipe, compatible Safari). | Le sponsor ne doit pouvoir écrire que ses propres fichiers. |
| R5 | Secteur alcool | Case obligatoire « cet encart ne fait pas de publicité pour une boisson alcoolique » ; le club valide comme pour tous. Jeux d'argent et tabac : **aucun encart** géré par le sponsor. | Brief, art. L. 3323-2 : déclaratif, à relire par le juriste. |
| R6 | Interrupteur par fiche | « Le sponsor gère ses encarts » éteint par défaut. L'éteindre ne supprime rien : l'encart en ligne reste, le sponsor ne peut plus en soumettre. | Rien ne change pour les clubs qui ne s'en servent pas. |
| R7 | Mode payant | Colonne à part `encarts_montant` ; **total dû = montant du contrat + montant des encarts** partout (fiche club, fiche sponsor, restant dû, retour sur investissement). | Ta réponse ; on garde la trace de ce qui relève des encarts. |
| R8 | Affichages | Un compteur **par fiche et par jour**, sans aucune identité ; un même navigateur compte au plus un affichage par jour et par sponsor. S'applique à tout le bandeau, encart géré par le sponsor ou non. | Le brief demande les affichages, rien ne les compte aujourd'hui ; aucune donnée personnelle. |
| R9 | Audience partagée | Affichages, clics (bannière et bouton, table `sponsor_clics_log` existante), taux de clic, sur les mêmes périodes que l'étape 2 ; « contreparties livrées » (faites / prévues) ajoutées si le bloc 0 constate qu'elles manquent. | Brief, section « Chiffres partagés ». |
| R10 | Clôture | Bouton « Clôturer le partenariat » sur la fiche, confirmation en deux temps (on tape le nom de l'entreprise). **Pas d'annulation dans l'app** : en cas d'erreur, tu me le dis et je prépare la correction au cas par cas. | Effets immédiats et lourds (cartes, encarts, offre). |
| R11 | Après la clôture | Fiche en lecture seule des deux côtés (termes, sommes, chiffres, export CSV) ; offre QR retirée ; encarts archivés ; bandeau retiré ; scan refusé. Le sponsor garde l'accès en lecture (différent de « Retirer l'accès » de l'étape 1, qui coupe tout). | Brief. |
| R12 | Reconduction : encart | L'encart **en ligne** est recopié en ligne sur la nouvelle fiche (le club l'avait déjà validé) ; un encart soumis non validé n'est pas recopié. | Pas de trou dans le bandeau d'une saison à l'autre. |
| R13 | Reconduction : sans compte sponsor | Fiche sans compte sponsor rattaché : le renouvellement actuel ne change pas. | On ne touche pas à ce qui marche. |
| R14 | Versions | Une version est gardée quand le club modifie les termes **après** une confirmation du sponsor. Le sponsor voit « Version N, modifiée le … » et la liste des changements (avant / après). Termes suivis : ceux que l'étape 1 compte déjà dans `contrat_version` (relevé au bloc 0) plus le mode et le montant des encarts. | Brief, parcours club 2. |
| R15 | Alertes | Côté club : « 1 encart à valider » dans les alertes existantes de l'écran Sponsors. Côté sponsor : statut visible dans son espace (soumis, en ligne, refusé avec motif). Aucun e-mail automatique. | Même règle que l'étape 1 (pas d'envoi d'e-mail par la plateforme). |

---

## 3. Ce que je dois fournir

| Élément | Pourquoi | Où le trouver | Nécessaire avant |
|---|---|---|---|
| Validation de R1 à R15 | Le SQL les fige | Ce fichier | Bloc 1 |
| Un visuel de test (logo et bannière, une image quelconque) | Tester l'envoi par le sponsor | Ton ordinateur | Bloc 7 |
| Comptes de test : club test, gérant sponsor de test, joueur test (déjà utilisés à l'étape 2) | Tests de bout en bout | Déjà en place (voir mémoire du projet) | Bloc 6 |
| Avis du juriste sur R5 (alcool) | Je rédige, je ne tranche pas le droit | Ton juriste | Avant de proposer l'option aux clubs, pas avant le code |

## 4. Manipulations à faire moi-même

1. Bloc 0 : relire et valider R1 à R15.
2. Avant chaque bloc SQL (1 à 4) : lancer `~/Sauvegardes-DigitalFootball/sauvegarder.sh`, puis relire le fichier, le lancer dans l'éditeur SQL de Supabase et me dire « fait » ; Claude lance alors la vérification en lecture seule.
3. Après le bloc 5 : lancer `supabase_espace_sponsor_etape3_tests.sql`, résultat attendu « N tests sur N réussis ».
4. Avant le bloc 6 : donner ton « ok » pour commit et push des blocs SQL faits (ou laisser en local, au choix ; les écrans ne partent en production qu'avec ton « ok »).
5. Bloc 13 : passer la liste de tests sur ton téléphone et sur ordinateur.

## 5. Répartition suggérée (barre « 5h » sous 30 % au départ de chaque fenêtre)

Les blocs Opus coûtent le plus cher : au plus deux par fenêtre, sessions courtes.
- Jour 1 : bloc 0 (court), puis bloc 1 (Opus).
- Jour 2 : bloc 2 (Opus). Tu exécutes le bloc 1 avant.
- Jour 3 : blocs 3 et 4 (Opus), avec ton exécution SQL entre les deux.
- Jour 4 : bloc 5 (Opus, tests), puis bloc 6 (Sonnet).
- Jours 5 et 6 : blocs 7, 8, 9 (Sonnet, deux par fenêtre au plus).
- Jours 7 et 8 : blocs 10, 11, 12 (Sonnet).
- Jour 9 : bloc 13 (tests de bout en bout). Bloc 14 optionnel ensuite.
Rappel : `/clear` et une session neuve par bloc.

---

## 6. Schéma prévu (précisé et figé au bloc 1)

Même discipline que les étapes 1 et 2 : nouvelles tables avec RLS activée, **aucune policy**, `REVOKE ALL` pour `anon`, `public`, `authenticated` ; tout passe par des fonctions `SECURITY DEFINER`, `search_path = ''`, `REVOKE ALL FROM public, anon`, `GRANT EXECUTE TO authenticated`, commentaire de marqueur `digital-football:espace-sponsor-etape3`. Toute colonne de `sponsors` modifiable par le club en direct reçoit son GRANT par colonne dans le même SQL.

| Élément | Rôle |
|---|---|
| `sponsors` (existante) | + `encarts_autorises boolean default false`, `encarts_mode` (offert / payant), `encarts_montant numeric`, `cloture_le timestamptz`, `cloture_par uuid`, `reconduit_depuis uuid` (fiche de la saison précédente). |
| `sponsor_encarts` | `sponsor_id` (la fiche), `logo_url`, `banniere_url`, `accroche`, `lien_url`, `declaration_non_alcool`, `statut` (soumis / en_ligne / refuse / archive), `motif_refus`, `soumis_par`, `soumis_le`, `traite_par`, `traite_le`. Index uniques partiels : un `en_ligne` et un `soumis` au plus par fiche (R2). |
| `sponsor_affichages_jour` | `sponsor_id`, `club_id`, `jour`, `nombre` (R8). Clé unique (sponsor, jour). |
| `sponsor_contrat_versions` | `sponsor_id`, `version`, `termes jsonb` (photo des termes), `cree_le`, `cree_par`, `confirmee_le` (R14). |
| Stockage | Dossier dédié aux visuels sponsors, lecture publique (le bandeau en a besoin), écriture limitée au dossier du compte sponsor du gérant connecté (R4). |

Fonctions prévues (noms indicatifs) : encarts : `regler_encarts_sponsor` (club), `mon_encart_sponsor`, `soumettre_encart` (gérant), `encarts_a_valider`, `valider_encart`, `refuser_encart` (club) ; bandeau : `sponsors_bandeau` réécrite (encart en ligne s'il existe, sinon les colonnes actuelles ; fiches clôturées exclues), `compter_affichages` ; chiffres : audience ajoutée aux chiffres partagés (fonction de l'étape 2 complétée ou `stats_audience_partenariat` à part, choisi au bloc 2) ; clôture : `cloturer_partenariat` ; reconduction : `reconduire_partenariat` ; versions : déclencheur de photo des termes + `versions_contrat_fiche`.
Règle générale : aucune fonction ne renvoie `notes`, `acces_token`, `contact_*` du club, ni rien sur un adhérent. Contrôle automatique en fin de script, comme aux étapes 1 et 2.

---

## État réel (relevé au bloc 0, 2026-12-29, lecture seule sur la prod)

**Code des étapes 1 et 2** : commité et poussé (`main` = `origin/main`, rien de sponsor en attente ; derniers commits sponsor : `4ff4a32`, `fc654e4`, `da7b189`). Seul ce plan est non suivi par Git.
**Données** : 10 fiches `sponsors`, dont 3 rattachées à un compte sponsor et 5 affichées au bandeau.

| Sujet | Constat | Conséquence pour les blocs |
|---|---|---|
| Colonnes `sponsors` | Aucune des colonnes prévues n'existe (`encarts_*`, `cloture_*`, `reconduit_depuis`). `compte_sponsor_id`, `contrat_confirme_le`, `contrat_version` existent. | Bloc 1 : ajout simple. |
| Droits par colonne | `authenticated` a INSERT/UPDATE sur les colonnes du club, **pas** sur `compte_sponsor_id`, `contrat_confirme_le`, `contrat_version`. Une nouvelle colonne n'a aucun droit par défaut. | Les colonnes `encarts_*`, `cloture_*`, `reconduit_depuis` ne sont modifiables que par les fonctions (pas de GRANT). |
| Version du contrat | Déclencheur `sponsors_contrat_version` (avant UPDATE, fonction `sponsors_contrat_version_maj`) : +1 et remise à zéro de `contrat_confirme_le` si changent `montant_contrat`, `date_signature`, `date_fin`, `niveau_id` ou les contreparties (id, label, échéance). **Les paiements ne comptent pas.** | R14 : ajouter `encarts_mode` et `encarts_montant` à ce déclencheur (bloc 4), en plus de la photo des termes. |
| Droits du club | `sponsors_peut_acceder(p_club_id, p_edition)` : propriétaire du club (plan club), président, ou rôle avec droit « sponsors » (marketing et secrétaire par défaut). | À réutiliser tel quel pour toutes les fonctions côté club. |
| Gérant sponsor | `sponsor_compte_gerant_id()` existe (rôle gérant, compte actif). | À réutiliser (R3). |
| Bandeau | `sponsors_bandeau(p_club_id, p_saison)` renvoie id, entreprise, logo, bannière, lien, ordre ; filtre : membre du club, saison courante, `afficher_bandeau`. **Aucun test de date de fin.** Lue par `SponsorsBar.jsx` (accueils joueur, éducateur, club). Les clics sont insérés directement dans `sponsor_clics_log` (id, sponsor_id, club_id, type, created_at) depuis `SponsorsBar.jsx:70`. **Aucun compteur d'affichages.** | Bloc 2 : réécrire la fonction ; le compteur d'affichages (R8) est à créer. |
| Fonctions qui testent la fin du contrat (à compléter avec `cloture_le`) | `fiche_club_sponsor`, `mes_clubs_sponsor` (statut `termine` / `a_renouveler` / `actif`), `offre_qr_en_vigueur`, `offre_qr_de_fiche`, `offre_qr_verifier_regles`, `offres_qr_club`, `sauver_offre_qr`, `stats_partenariat`, `export_passages_partenariat`. Aussi `sponsor_portail` (portail par jeton, ancien) qui renvoie le montant. À vérifier au bloc 3 : que la caisse (`valider_passage`) passe bien par `offre_qr_en_vigueur`. | Bloc 3. |
| Regroupement des saisons | `mes_clubs_sponsor` garde **une fiche par club** : la saison courante d'abord, les autres dans `autres_saisons`. | La reconduction (nouvelle fiche, même club) s'y range toute seule. |
| Renouvellement actuel | Fait **dans le navigateur** : `proposerRenouvellement` (`GestionSponsors.jsx:1251`) insère une nouvelle fiche (contact, niveau, montant ; paiements vides). Il ne recopie **pas** `compte_sponsor_id` (pas de droit dessus). | Bloc 4 : fonction `reconduire_partenariat` ; ce bouton l'appelle quand un compte est rattaché, sinon comportement actuel (R13). |
| Total dû | Calculé à deux endroits. **SQL** : `fiche_club_sponsor` (`reste_du`), `stats_partenariat` (`montant_contrat`, `roi`). **Écrans** : `GestionSponsors.jsx` (lignes 94, 1417, 1447, 1655), `FicheSponsorMobile.jsx:43`, listes et accueils mobile et ordinateur, `PartenairePublic.jsx:47`, `espaceSponsor/FicheClubSponsor.jsx:132`, `espaceSponsor/Chiffres.jsx:153`. Le dossier commercial PDF ne l'utilise pas. | R7 : ajouter `encarts_montant` à ces 9 endroits (blocs 2, 6, 10 et suivants). |
| Contreparties livrées | **Déjà** dans `stats_partenariat` (`contreparties_faites`, `contreparties_prevues`). | R9 : rien à ajouter côté chiffres, seulement les affichages et clics. |
| Stockage | Le bucket `logos-sponsors` **existe déjà** (public, 2 Mo, PNG, JPEG, WebP). Droits : le gérant écrit seulement dans le dossier nommé d'après l'identifiant de son compte (`sponsor_dossier_logo_autorise`). | **Écart avec R4** : pas besoin d'un nouveau dossier de stockage. Les visuels d'encarts iraient dans le même bucket, sous-dossier `<compte>/encarts/`. Moins de SQL, même sécurité. |
| Écrans club | `GestionSponsors.jsx` (gros fichier), variantes `sponsors/mobile/` et `sponsors/ordinateur/`. Espace sponsor : `src/components/espaceSponsor/`. | Chaque bloc écran touche mobile et ordinateur. |

**Note hors périmètre** : le fichier `supabase_avantages_allumage.sql` est présent en local, non suivi par Git. La mémoire du projet dit que les avantages sont allumés depuis le 2026-12-17 ; l'en-tête de ce plan dit « interrupteur éteint ». Rien à faire ici, à garder en tête pour les tests.

---

## 7. Blocs

### Bloc 0 : validation et état réel
- Statut : fait (R1 à R15 validées le 2026-12-29, R4 : bucket `logos-sponsors` réutilisé)
- Objectif : tu valides R1 à R15 ; Claude relève l'état réel en lecture seule.
- Résultat testable : section « État réel » ajoutée à ce plan.
- Modèle : sonnet · Effort : low · Coût estimé : faible
- Pourquoi ce modèle : lecture et rédaction, aucune décision de sécurité.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort low`, puis `/bloc 0 PLAN-espace-sponsor-etape3.md`
- Dépend de : étape 2 en production.
- Prérequis : aucun.
- Étapes :
  - vérifier que le code des étapes 1 et 2 est commité et poussé (`git log`, `git status`) ;
  - SELECT sur la prod : colonnes de `sponsors`, champs renvoyés par `sponsors_bandeau`, liste exacte des fonctions des étapes 1 et 2 qui testent « contrat actif » (à compléter avec `cloture_le` au bloc 3), comment `contrat_version` augmente (déclencheur ? quelles colonnes ?), fonctions de droits du club (`sponsors_peut_acceder` ou autre) ;
  - code : où le total dû et le retour sur investissement sont calculés (`montant_contrat`) côté club, côté sponsor et dans le dossier PDF ; comment `mes_clubs_sponsor` regroupe plusieurs saisons d'un même club ; si « contreparties livrées » figure déjà dans les chiffres ; écrans club concernés en version mobile et ordinateur ;
  - noter les écarts dans ce plan.
- Ce que je teste pour valider : tu as lu R1 à R15 et corrigé ce qui ne va pas.
- Reste à finir : rien.
- Journal :
  - 2026-12-29 (Sonnet 5.5) : relevé en lecture seule fait, section « État réel » ajoutée. Un seul écart de fond : le bucket `logos-sponsors` existe déjà avec les bons droits, R4 se simplifie. Aucun fichier de code modifié, aucune écriture en base.
  - 2026-12-29 : Kevin valide R1 à R15 telles quelles, et R4 avec l'écart : visuels des encarts dans `logos-sponsors`, sous-dossier `<compte>/encarts/`.

### Bloc 1 : SQL schéma (colonnes, tables, stockage, droits)
- Statut : fait, en production (vérification 14/14 le 2026-12-29)
- Objectif : créer colonnes, tables, dossier de stockage et droits, sans fonction métier.
- Résultat testable : `supabase_espace_sponsor_etape3_bloc1_schema.sql` appliqué ; `supabase_espace_sponsor_etape3_verification.sql` partie 1 à N sur N.
- Modèle : opus · Effort : high · Coût estimé : élevé
- Pourquoi ce modèle : modifie `sponsors` (table de production avec droits par colonne) et les règles de stockage ; une erreur de droit expose des contrats.
- Lancement : `/clear`, puis `/model opus`, puis `/effort high`, puis `/bloc 1 PLAN-espace-sponsor-etape3.md`
- Dépend de : bloc 0 validé.
- Prérequis : sauvegarde Supabase faite.
- Étapes :
  - contrôles ARRÊT d'entrée (étapes 1 et 2 en place, rien du même nom) ;
  - colonnes de `sponsors` et GRANT par colonne pour celles que le club modifie en direct ;
  - tables `sponsor_encarts`, `sponsor_affichages_jour`, `sponsor_contrat_versions`, RLS, REVOKE ;
  - dossier de stockage et ses règles (R4) ;
  - contrôles finaux, rollback complet en cas d'échec ; fichier d'annulation verrouillé `supabase_espace_sponsor_etape3_ANNULATION_NE_PAS_EXECUTER.sql` ;
  - essai local sur Postgres jetable avec les vraies définitions copiées de la prod.
- Ce que je teste pour valider : tu lances le fichier, « Success » ; Claude lance la vérification et rapporte N sur N.
- Reste à finir :
  - Kevin : `~/Sauvegardes-DigitalFootball/sauvegarder.sh`, puis exécuter `supabase_espace_sponsor_etape3_bloc1_schema.sql` dans l'éditeur SQL de Supabase, puis dire « fait » ; Claude lance `supabase_espace_sponsor_etape3_verification.sql` (attendu 14 sur 14).
  - À reprendre au bloc 2 : `soumettre_encart` n'accepte que des visuels sous `https://%.supabase.co/storage/v1/object/public/logos-sponsors/<compte>/encarts/%` (même forme que `comptes_sponsors.logo_url`) ; `compter_affichages` limité (membre du club, plafond par appel) pour qu'on ne puisse pas gonfler les chiffres ; R5 : le secteur `tabac` n'existe pas dans `comptes_sponsors.secteur`, seuls `alcool` et `jeux_argent` sont concernés.
  - À reprendre au bloc 3 : le club garde ses droits directs sur 26 colonnes de `sponsors` ; la lecture seule après clôture (R11) demande donc un déclencheur qui refuse la modification d'une fiche clôturée, pas seulement des contrôles dans les fonctions.
  - À reprendre au bloc 4 : en recopiant un encart (R12), garder `traite_le >= soumis_le` (contrainte en base) et remplir `recopie_de`.
- Journal :
  - 2026-12-29 (Opus 5.5) : prod relue avant écriture (29 colonnes, droits du club 26 / 26, déclencheur des versions, règles du stockage `logos-sponsors`, empreintes). Trois fichiers écrits : `supabase_espace_sponsor_etape3_bloc1_schema.sql`, `supabase_espace_sponsor_etape3_verification.sql` (partie 1, 14 contrôles), `supabase_espace_sponsor_etape3_ANNULATION_NE_PAS_EXECUTER.sql` (verrouillé, couvre le bloc 1, complété au bloc 5).
  - Schéma figé, écarts avec la section 6 : `sponsor_affichages_jour` sans `club_id` (déduit de la fiche, pas de doublon qui pourrait diverger) ; `sponsor_encarts` gagne `archive_le` et `recopie_de` (trace de la reconduction) ; contraintes : encart jamais vide, liens et images en `https://` sans espace, accroche 1 à 80 caractères, refus avec motif, mode offert = montant 0, une fiche reconduite une seule fois.
  - Écart de sécurité sur R4 (bucket réutilisé, comme validé) : la règle actuelle laissait le gérant remplacer ou effacer ses fichiers, donc changer l'image d'un encart déjà validé sans nouvelle validation. Sous `<compte>/encarts/` : ajout seul (remplacer, déplacer, effacer refusés, majuscules et sous-dossiers compris). Logo d'identité à la racine du dossier : droits inchangés.
  - Essais : base locale Postgres 17 jetable, fonctions copiées de la prod (empreintes identiques), droits Supabase par défaut, droits par colonne et policies de `sponsors` à l'identique : script OK, second passage ARRÊT, vérification 14/14, **79 essais sur 79** (club : montant modifié et version +1, nouvelle fiche aux valeurs de départ, 6 colonnes et 2 ajouts refusés ; autre club, gérant, anon ; 3 tables fermées à tous ; 22 contraintes ; stockage : gérant, vendeur, autre gérant, club, anon, déplacement, majuscules, sous-dossier ; suppression de fiche en cascade). Contre-essais : remplacement rouvert sous `encarts/` = 7 essais en échec ; droit direct du club sur l'interrupteur = 1 en échec. Annulation : verrouillée = ARRÊT ; ouverte avec fiche clôturée, encarts payants ou fonction du bloc 2 = ARRÊT ; sinon état d'origine (règles du stockage à l'empreinte d'origine), relancée = ARRÊT, puis bloc 1 réappliqué : 14/14 et 79/79. Contrôles d'entrée rejoués en SELECT sur la prod : 12 sur 12.
  - 2026-12-29 (Opus 5.5) : Kevin a exécuté `supabase_espace_sponsor_etape3_bloc1_schema.sql` en production ; vérification partie 1 lancée par Claude en lecture seule : **14 sur 14**.

### Bloc 2 : SQL encarts, bandeau, affichages, audience
- Statut : fait, en production (vérification 27/27 le 2026-12-29) ; reste le contrôle du bandeau par Kevin
- Objectif : toutes les fonctions des encarts et de l'audience.
- Résultat testable : `supabase_espace_sponsor_etape3_bloc2_encarts.sql` appliqué ; vérification partie 2 à N sur N ; le bandeau actuel de tous les clubs s'affiche comme avant.
- Modèle : opus · Effort : high · Coût estimé : élevé
- Pourquoi ce modèle : réécrit `sponsors_bandeau`, lu sur les trois accueils en production ; règles de secteur (R5).
- Lancement : `/clear`, puis `/model opus`, puis `/effort high`, puis `/bloc 2 PLAN-espace-sponsor-etape3.md`
- Dépend de : bloc 1 en prod.
- Prérequis : sauvegarde Supabase faite.
- Étapes :
  - `regler_encarts_sponsor` (interrupteur, mode, montant ; payant modifié = termes « à confirmer », R7) ;
  - `mon_encart_sponsor`, `soumettre_encart` (gérant seul, lien `https://`, secteur, R2, R3, R5) ;
  - `encarts_a_valider`, `valider_encart` (ancien en ligne archivé, nouveau en ligne), `refuser_encart` (motif obligatoire) ;
  - `sponsors_bandeau` réécrite, mêmes colonnes renvoyées qu'aujourd'hui ; `compter_affichages` ;
  - audience dans les chiffres partagés, mêmes périodes et même résultat pour le club et le sponsor ;
  - essai local : bandeau identique avant et après pour une fiche sans encart géré.
- Ce que je teste pour valider : tu lances le fichier ; tu ouvres l'accueil du club test, le bandeau n'a pas changé ; Claude rapporte N sur N.
- Reste à finir :
  - Kevin : `~/Sauvegardes-DigitalFootball/sauvegarder.sh`, puis exécuter `supabase_espace_sponsor_etape3_bloc2_encarts.sql` dans l'éditeur SQL de Supabase, puis dire « fait » ; Claude lance `supabase_espace_sponsor_etape3_verification.sql` (attendu 27 sur 27 : partie 1 = 14, partie 2 = 13) ; Kevin ouvre l'accueil du club test : bandeau identique.
  - À reprendre au bloc 3 : `sponsors_bandeau` exclut déjà les fiches clôturées, `fiche_club_sponsor` renvoie déjà `cloture_le` et le statut `cloture`, et les fonctions d'encarts refusent déjà une fiche clôturée (`PARTENARIAT_CLOTURE`) : vérifier, ne pas refaire. Reste au bloc 3 : `mes_clubs_sponsor`, offres et caisse, `stats_partenariat` / export en lecture, déclencheur de lecture seule, et `sponsor_portail` (portail par lien) : son montant doit aussi devenir contrat + encarts (R7).
  - À reprendre au bloc 4 : le déclencheur des versions suit **déjà** `encarts_mode` et `encarts_montant` (nouvelle empreinte `7e1289aad2734b0d523c4d184eac401f`) ; il ne reste que la photo des termes.
  - À reprendre au bloc 5 : l'annulation doit remettre les 4 fonctions reprises (`sponsors_bandeau`, `fiche_club_sponsor`, `stats_partenariat`, `sponsors_contrat_version_maj`) depuis `backups/espace-sponsor-etape3-20261229/fonctions_avant_bloc2.sql` ; `sponsors_bandeau` et `fiche_club_sponsor` ont changé de colonnes : DROP puis CREATE, droits et commentaires d'origine notés dans le même fichier.
  - À reprendre au bloc 6 : la fiche sponsor du club lit `encarts_*` directement dans `sponsors` (lecture déjà permise) ; le réglage passe par `regler_encarts_sponsor(fiche, interrupteur, mode, montant)` (un paramètre vide garde la valeur). Côté sponsor, `fiche_club_sponsor` donne `total_du` et `encarts_montant`.
  - À reprendre au bloc 7 : envoi dans `logos-sponsors/<compte>/encarts/<nom>` (lettres, chiffres, `-`, `_`, `.` seulement, aucun sous-dossier, jamais de remplacement : nouveau nom à chaque envoi), **fichier envoyé avant** l'appel à `soumettre_encart` ; `mon_encart_sponsor` donne le dossier, le statut, le dernier refus, les soumissions restantes (10 par 24 h).
  - À reprendre au bloc 8 : `compter_affichages(club, saison, liste des fiches)` une fois par jour et par fiche dans un navigateur ; afficher la nouvelle colonne `accroche` du bandeau. [IDÉE] Faire passer aussi les clics par une fonction plafonnée : aujourd'hui le navigateur les écrit directement dans `sponsor_clics_log`, sans limite (existant, non modifié ici).
  - À reprendre au bloc 9 : `stats_audience_partenariat(fiche, période)` ; afficher « affichages comptés depuis le … » (`affichages_depuis`) car avant le bloc 8 rien n'est compté.
- Journal :
  - 2026-12-29 (Opus 5.5) : prod relue (définitions, droits, stockage, empreintes, appelants : aucune autre fonction n'appelle les 3 fonctions reprises). Définitions d'origine sauvegardées dans `backups/espace-sponsor-etape3-20261229/fonctions_avant_bloc2.sql`. Fichiers : `supabase_espace_sponsor_etape3_bloc2_encarts.sql` (8 fonctions appli + 4 internes, 4 reprises) et partie 2 de la vérification (13 contrôles).
  - Choix et écarts (à relire) : (1) le bandeau renvoie une **7e colonne `accroche`** à la fin (les 6 d'avant inchangées ; sans elle l'accroche n'aurait jamais été affichée) ; (2) à rang égal, ordre fixé : la fiche la plus ancienne d'abord (aujourd'hui l'ordre était au hasard ; un club a deux partenaires au même rang) ; (3) un champ laissé vide dans l'encart garde celui de la fiche ; (4) l'encart validé n'est montré que si la fiche a toujours un compte sponsor actif, hors jeux d'argent, avec la déclaration pour l'alcool, sinon le bandeau revient aux visuels du club ; (5) visuels acceptés seulement s'ils sont **déjà envoyés** dans le dossier `encarts/` de ce projet (sinon on pourrait faire valider une adresse vide et y déposer une autre image ensuite) ; (6) affichages plafonnés à 3 par personne du club et par jour, saison et bandeau vérifiés, 30 fiches par appel ; (7) 10 soumissions au plus par fiche et par 24 h ; (8) total dû = contrat + encarts dès ce bloc dans `fiche_club_sponsor` (`reste_du`, `total_du`) et `stats_partenariat` (`montant_contrat`, base du retour sur investissement), et déclencheur des versions complété dès ce bloc (prévu au bloc 4) : sans effet aujourd'hui, toutes les fiches sont à 0 € ; (9) audience dans une fonction à part, `stats_audience_partenariat`, mêmes droits et mêmes périodes ; taux de clic calculé sur les seuls jours où les affichages étaient comptés.
  - Essais : base locale Postgres 17 jetable, les 12 fonctions de départ aux empreintes de la prod. Script OK, second passage ARRÊT, **153 essais sur 153** (bandeau identique avant / après pour joueur, club, éducateur, parent, marketing ; réglages, droits, outil Finances fermé ; versions ; totaux ; 6 liens et 8 visuels piégés refusés ; soumission, remplacement, refus motivé, validation, archivage ; alcool, jeux d'argent, compte suspendu, accès retiré, interrupteur éteint, clôture ; affichages et plafond ; audience identique club / sponsor ; limite de soumissions ; fonctions internes fermées). Contre-essais : 5 fautes volontaires, 5 détectées. Vérification locale 27 sur 27. Annulation du bloc 1 : refuse bien de tourner après le bloc 2. Contrôles d'entrée rejoués en lecture sur la prod : tous bons (12 empreintes sur 12). Banc d'essai rangé dans `backups/espace-sponsor-etape3-20261229/banc-essai/`.
  - 2026-12-29 (Opus 5.5) : Kevin a exécuté `supabase_espace_sponsor_etape3_bloc2_encarts.sql` en production ; 12 fonctions marquées étape 3 présentes ; vérification parties 1 et 2 lancée par Claude en lecture seule : **27 sur 27**.

### Bloc 3 : SQL clôture
- Statut : fait, en production (vérification 37/37 le 2026-12-29)
- Objectif : `cloturer_partenariat` et prise en compte de la clôture partout.
- Résultat testable : `supabase_espace_sponsor_etape3_bloc3_cloture.sql` appliqué ; vérification partie 3 à N sur N ; une fiche clôturée en essai local refuse le scan, sort du bandeau et de la carte de l'adhérent, reste lisible par le sponsor.
- Modèle : opus · Effort : high · Coût estimé : élevé
- Pourquoi ce modèle : modifie des fonctions de caisse et de carte déjà en production (liste du bloc 0) ; un oubli laisserait un QR valide après clôture.
- Lancement : `/clear`, puis `/model opus`, puis `/effort high`, puis `/bloc 3 PLAN-espace-sponsor-etape3.md`
- Dépend de : bloc 2 en prod.
- Prérequis : sauvegarde Supabase faite.
- Étapes :
  - `cloturer_partenariat` : date, auteur, offre retirée, encarts archivés, bandeau coupé, en une opération (R10, R11) ;
  - ajout du test « non clôturé » dans chaque fonction listée au bloc 0 (scan, carte, offres, bandeau, mes clubs) ;
  - écriture refusée sur une fiche clôturée (termes, offre, encart) ; lecture et export gardés ;
  - contrôle automatique : aucune fonction de l'étape 2 testant « contrat actif » n'a été oubliée.
- Ce que je teste pour valider : tu lances le fichier ; Claude rapporte N sur N.
- Reste à finir :
  - Kevin : `~/Sauvegardes-DigitalFootball/sauvegarder.sh`, puis exécuter `supabase_espace_sponsor_etape3_bloc3_cloture.sql` dans l'éditeur SQL de Supabase, puis dire « fait » ; Claude lance `supabase_espace_sponsor_etape3_verification.sql` (attendu 37 sur 37 : partie 1 = 14, partie 2 = 13, partie 3 = 10).
  - À reprendre au bloc 4 : le verrou `sponsors_verrou_cloture` doit rester le dernier déclencheur BEFORE de `sponsors` (ordre alphabétique) : un nouveau déclencheur qui modifie la ligne doit avoir un nom avant `sponsors_verrou_cloture`, et la photo des termes doit ignorer une fiche clôturée (rien ne change sur elle). Décider si une fiche clôturée peut être reconduite (proposition : non, `PARTENARIAT_CLOTURE`). La reconduction crée deux fiches du même sponsor dans le même club : `offre_qr_en_vigueur` coupe déjà l'ancienne saison si une fiche plus récente est clôturée ; il faudra aussi décider si l'offre de l'ancienne saison est retirée quand la nouvelle est publiée.
  - À reprendre au bloc 5 : l'annulation doit remettre les 7 fonctions reprises depuis `backups/espace-sponsor-etape3-20261229/fonctions_avant_bloc3.sql` (signatures inchangées : CREATE OR REPLACE suffit), supprimer le déclencheur et les 2 fonctions, et refuser de tourner s'il existe une fiche clôturée. Tests SQL à reprendre dans `backups/espace-sponsor-etape3-20261229/banc-essai/bloc3/`.
  - À reprendre au bloc 10 (écrans) : codes d'erreur `PARTENARIAT_CLOTURE` et `CONFIRMATION_INVALIDE` ; appel `cloturer_partenariat(fiche, nom tapé)` qui renvoie le nombre d'offres retirées, d'encarts archivés, d'invitations annulées ; ajouter le statut `cloture` à `STATUTS_CONTRAT` (`espaceSponsor/formatSponsor.js`, sinon « Actif » s'affiche) ; masquer modifier, supprimer, inviter, paiements et documents sur une fiche clôturée (la base les refuse) ; sur le portail par lien (`PartenairePublic.jsx`), « Demander le renouvellement » renvoie une erreur après clôture : masquer le bouton.
- Journal :
  - 2026-12-29 (Opus 5.5) : prod relue en lecture (40 fonctions qui lisent les fiches ou les offres, déclencheurs, clés étrangères, droits, policies). Constat : caisse, vérification de carte et carte de l'adhérent passent toutes par `offre_qr_en_vigueur` ; enregistrer, envoyer et publier une offre passent toutes par `offre_qr_verifier_regles`. Définitions d'origine sauvegardées dans `backups/espace-sponsor-etape3-20261229/fonctions_avant_bloc3.sql`. Fichiers : `supabase_espace_sponsor_etape3_bloc3_cloture.sql` (2 fonctions créées, 7 reprises) et partie 3 de la vérification (10 contrôles) ; partie 2 corrigée pour ne compter que les fonctions du bloc 2.
  - Choix et écarts (à relire) : (1) lecture seule assurée par un **déclencheur** sur `sponsors` (prévu au bloc 1) : l'appli ne peut plus rien modifier ni supprimer sur une fiche clôturée ; « Retirer l'accès » reste possible (R11 : il coupe tout), ainsi que les effacements faits par la base (niveau, compte ou utilisateur supprimés, compte du club supprimé) ; une fiche clôturée garde sa version et sa confirmation ; (2) **suppression d'une fiche clôturée refusée** au club (ses chiffres restent au sponsor) ; (3) correction d'une clôture par erreur : seulement dans l'éditeur SQL, avec un réglage à poser (`digital_football.correction_cloture`), sans effet depuis l'appli ; (4) confirmation côté base : le nom tapé doit être celui de l'entreprise (majuscules, espaces en trop et apostrophe du téléphone acceptés) ; double clic sans effet ; (5) la clôture annule aussi les **liens d'invitation encore ouverts** ; (6) **cas ajouté** : clôturer coupe aussi l'offre d'une saison précédente du même sponsor dans ce club (sans quoi la caisse l'accepterait encore ; cas absent aujourd'hui, créé par la reconduction) ; une nouvelle fiche créée après la clôture repart normalement ; (7) l'annulation d'un achat du jour par le vendeur reste possible après clôture (correction d'une erreur de caisse, pas un terme du contrat) ; (8) chiffres, export, audience et portail par lien restent lisibles ; le portail affiche désormais contrat + encarts payants (R7, identique aujourd'hui) ; (9) le bandeau, l'encart, les affichages et les fonctions d'encarts excluaient déjà les fiches clôturées depuis le bloc 2 : vérifié, pas refait.
  - Essais : base locale Postgres 17 jetable, état « après bloc 2 » complété par les tables et fonctions de caisse et de carte copiées de la prod (35 fonctions aux empreintes de la prod ; âge et ouverture des avantages simulés). Script OK, second passage ARRÊT, **113 essais sur 113** (refus : anonyme, éducateur, gérant, vendeur, autre club, adhérent, fiche inconnue, nom mal tapé, outil Finances fermé ; clôture : offre retirée, 2 encarts archivés, invitation annulée, termes intacts, double clic ; après : caisse « pas d'offre » au code court et au code long, achat refusé et QR non consommé, carte de l'adhérent sans l'offre, autre sponsor intact, bandeau, clic et affichage refusés, file « à valider » vide ; lecture club et sponsor, chiffres, export, audience, portail ; 10 modifications directes, suppression, réouverture, encarts, offre, publication, envoi, confirmation, invitation, renouvellement refusés ; correction par réglage ; niveau et compte supprimés en cascade ; fiche ouverte inchangée ; nouvelle fiche après clôture ; retrait d'accès). Contre-essais : 7 fautes volontaires, 7 détectées ; fonction oubliée retirée du script : ARRÊT du contrôle automatique, rien gardé. Vérification locale 37 sur 37. Sur la prod en lecture : contrôles d'entrée tous bons (26 empreintes sur 26, un seul déclencheur, aucune fiche clôturée), contrôle automatique « fonction oubliée » sans résultat, vérification parties 1 et 2 toujours à 27 sur 27. Banc rangé dans `backups/espace-sponsor-etape3-20261229/banc-essai/bloc3/`.
  - 2026-12-29 (Opus 5.5) : bloc 3 constaté en production (fonction `cloturer_partenariat` et déclencheur `sponsors_verrou_cloture` présents) ; vérification parties 1 à 3 lancée par Claude en lecture seule : **37 sur 37**.

### Bloc 4 : SQL reconduction et versions du contrat
- Statut : fait, en production (vérification 47/47 le 2026-12-29)
- Objectif : `reconduire_partenariat` et photo des termes à chaque modification après confirmation.
- Résultat testable : `supabase_espace_sponsor_etape3_bloc4_reconduction_versions.sql` appliqué ; vérification partie 4 à N sur N.
- Modèle : opus · Effort : high · Coût estimé : élevé
- Pourquoi ce modèle : touche au contrat (montants, confirmation) et recopie des offres liées aux cartes des adhérents.
- Lancement : `/clear`, puis `/model opus`, puis `/effort high`, puis `/bloc 4 PLAN-espace-sponsor-etape3.md`
- Dépend de : bloc 3 en prod.
- Prérequis : sauvegarde Supabase faite.
- Étapes :
  - `reconduire_partenariat` : nouvelle fiche de la saison suivante, compte sponsor gardé, confirmation remise à zéro, réglages encarts recopiés, encart en ligne recopié (R12), offre QR recopiée en brouillon, lien `reconduit_depuis` ;
  - fiches sans compte sponsor : rien ne change (R13) ;
  - déclencheur de versions (R14) et `versions_contrat_fiche` (club et sponsor, mêmes données) ;
  - essai local : reconduction, puis carte de l'adhérent retrouvée après republication de l'offre.
- Ce que je teste pour valider : tu lances le fichier ; Claude rapporte N sur N.
- Reste à finir :
  - Kevin : `~/Sauvegardes-DigitalFootball/sauvegarder.sh`, puis exécuter `supabase_espace_sponsor_etape3_bloc4_reconduction_versions.sql` dans l'éditeur SQL de Supabase, puis dire « fait » ; Claude lance `supabase_espace_sponsor_etape3_verification.sql` (attendu 47 sur 47 : parties 1 à 4 = 14, 13, 10, 10). Avant exécution, la prod donne 41 sur 47 (seuls les 6 contrôles de présence du bloc 4 sont faux) : c'est normal.
  - À reprendre au bloc 5 : l'annulation doit remettre `publier_offre_qr` depuis `backups/espace-sponsor-etape3-20261229/fonctions_avant_bloc4.sql` (signature inchangée : CREATE OR REPLACE suffit), supprimer le déclencheur `sponsors_versions_photo` et les 4 fonctions, et refuser de tourner s'il existe une fiche reconduite ou une version gardée. Banc et essais dans `backups/espace-sponsor-etape3-20261229/banc-essai/bloc4/`.
  - À reprendre au bloc 11 (écrans) : le bouton « Renouveler » appelle `reconduire_partenariat(fiche)` quand un compte sponsor est rattaché, sinon l'insertion actuelle (R13). Codes : `SANS_COMPTE_SPONSOR`, `PARTENARIAT_CLOTURE`, `SAISON_DEJA_PRESENTE`, `SAISON_INVALIDE`, `OUTIL_FERME` ; retour `sponsor_id`, `saison`, `encart_recopie`, `offre_recopiee`, `deja_reconduit`. Publication d'offre : nouveau code `OFFRE_SAISON_SUIVANTE`. Côté sponsor, `mes_clubs_sponsor` n'indique pas « à confirmer » pour les autres saisons : appeler `fiche_club_sponsor` sur la nouvelle saison (ou petit ajout SQL à décider). **Défaut existant repéré** : `proposerRenouvellement` (`GestionSponsors.jsx:1253`) propose la même saison pour une fiche de la saison la plus récente de la liste `SAISONS` (2026-2027 donne 2026-2027) ; à corriger au bloc 11.
  - À reprendre au bloc 12 (écrans) : `versions_contrat_fiche(fiche)` renvoie, version la plus récente d'abord : `version`, `actuelle`, `termes` (montant_contrat, date_signature, date_fin, niveau_id, niveau_nom, encarts_mode, encarts_montant, contreparties), `confirmee_le`, `modifiee_le`, `remplacee_le`, `changements` (liste `terme`, `avant`, `apres` ; `terme` vaut `niveau` avec les noms du niveau). Mêmes droits que les chiffres partagés (club et gérant ; vendeur refusé).
  - [IDÉE] À la reconduction, remettre à « non » la demande de renouvellement de l'ancienne fiche (aujourd'hui l'alerte resterait affichée côté club). Non fait : l'ancienne fiche n'est pas modifiée.
- Journal :
  - 2026-12-29 (Opus 5.5) : bloc 3 constaté en prod (37/37). Prod relue en lecture (tables, contraintes, déclencheurs, renouvellement actuel `GestionSponsors.jsx:1251`, offres, caisse, carte, accès aux chiffres ; 10 fiches, 3 rattachées et confirmées, toutes en 2026-2027, aucune version gardée). Définition d'origine sauvegardée dans `backups/espace-sponsor-etape3-20261229/fonctions_avant_bloc4.sql`. Fichiers : `supabase_espace_sponsor_etape3_bloc4_reconduction_versions.sql` (4 fonctions créées, 1 reprise, 1 déclencheur) et partie 4 de la vérification (10 contrôles) ; parties 2 et 3 corrigées pour ne compter que leurs propres fonctions et déclencheurs.
  - Choix et écarts (à relire) : (1) **offre recopiée « à publier » et non en brouillon** : dans le circuit actuel le club ne peut publier qu'une offre envoyée par le sponsor ; une offre publiée ou envoyée arrive donc « à publier » chez le club, qui la republie d'un clic ; un brouillon reste un brouillon ; (2) dates de l'offre recopiée : début aujourd'hui (ou plus tard si prévu), fin un an après l'ancienne fin (sans fin si elle reste passée) ; l'ancienne offre reste valable jusqu'à la publication de la nouvelle : **pas de trou** pour l'adhérent ; (3) à la publication, l'offre des saisons précédentes du même sponsor dans ce club est retirée (une seule offre par sponsor sur la carte), et publier une offre d'une saison plus ancienne que celle déjà publiée est refusé ; (4) recopiés : contact, rôle, niveau, montant, réglages et montant des encarts, visuels et place au bandeau (sans eux, pas de bandeau à la saison suivante, R12) ; repartent vides : paiements, documents, dates, suivi des contreparties, notes, demande de renouvellement ; nouveau lien partenaire ; l'ancienne fiche n'est pas modifiée ; (5) refus : fiche sans compte (R13), **fiche clôturée** (proposition du bloc 3 retenue), fiche déjà existante pour la saison suivante ou plus récente (même compte, ou même nom d'entreprise), saison illisible ; double clic : renvoie la fiche déjà créée ; (6) versions : déclencheur « après modification » (aucun conflit d'ordre avec le verrou de clôture), seulement si la version précédente était confirmée et la fiche non clôturée ; la photo ne contient que les termes (aucune note, aucun contact, aucun paiement) ; les versions jamais confirmées ne sont pas gardées (R14), donc « modifiée le » donne la date de la première modification après la dernière confirmation ; (7) un sponsor ne voit que les versions confirmées par son propre compte (cas d'un accès retiré puis donné à un autre compte) ; le club voit tout l'historique ; (8) pas de reprise des fiches déjà confirmées : la première version gardée apparaîtra à leur prochaine modification.
  - 2026-12-29 (Opus 5.5) : Kevin a exécuté `supabase_espace_sponsor_etape3_bloc4_reconduction_versions.sql` en production ; vérification parties 1 à 4 lancée par Claude en lecture seule : **47 sur 47**.
  - Essais : base locale Postgres 17 jetable, état « après bloc 3 » (16 fonctions de départ aux empreintes de la prod, vérification 37/37). Script OK, second passage ARRÊT, **113 essais sur 113** (versions : confirmation, modification directe, double modification, paiement sans effet, niveau, encarts, contreparties, mêmes données club / marketing / gérant, refus vendeur, autre sponsor, autre club, éducateur, adhérent, anonyme, table et fonctions internes fermées ; reconduction : 8 refus de droits, outil Finances, sans compte, saison déjà présente, même nom, saisons illisibles, réussite par le marketing, champs recopiés et remis à zéro, ancienne fiche intacte, encart en ligne recopié et soumis non recopié, offre « à publier », carte inchangée, double clic, sponsor qui reconfirme, bandeau des deux saisons ; publication : ancienne offre retirée, carte avec une seule offre, achat compté sur la nouvelle fiche, ancienne saison non publiable ; secteur alcool, brouillon expiré, fiche clôturée, renouvellement habituel inchangé, niveau supprimé sur fiche clôturée et ouverte, changement de compte, suppression de l'ancienne fiche). Contre-essais : **10 fautes volontaires, 10 détectées** (6 par les essais, 1 par le contrôle automatique du script, 3 par les contraintes de la base ou l'arrêt du banc). Essais du bloc 3 rejoués avec le bloc 4 en place : 113 sur 113. Vérification locale : 47 sur 47 après le script et après les essais. Sur la prod en lecture : contrôles d'entrée tous bons (15 empreintes sur 15, 2 empreintes de groupe, déclencheurs, aucune reconduction ni version, une seule offre en vigueur par sponsor et par club), vérification 41 sur 47 comme prévu.

### Bloc 5 : tests SQL, vérification complète, annulation
- Statut : fait côté Claude (2026-12-29) ; reste : Kevin lance le fichier de tests (attendu 13 tests sur 13)
- Objectif : fichier de tests rejouable sur la prod, chaque test annulé.
- Résultat testable : `supabase_espace_sponsor_etape3_tests.sql` (figurants = comptes de test de l'étape 2) ; « N tests sur N réussis » chez toi ; vérification partie 5 : rien de test resté.
- Modèle : opus · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : les tests doivent essayer de contourner les droits (vendeur, autre sponsor, autre club, fiche clôturée).
- Lancement : `/clear`, puis `/model opus`, puis `/effort medium`, puis `/bloc 5 PLAN-espace-sponsor-etape3.md`
- Dépend de : blocs 1 à 4 en prod.
- Prérequis : aucun.
- Étapes : tests encarts (soumission, validation, refus, vendeur refusé, autre sponsor refusé, lien non https refusé, secteur) ; tests clôture (scan refusé, bandeau vide, lecture gardée, écriture refusée) ; tests reconduction et versions ; contre-essais volontaires pour prouver que les tests détectent une faute ; essai local avant de te le donner.
- Ce que je teste pour valider : tu lances le fichier, tu me colles le TOTAL.
- Reste à finir :
  - Kevin : ouvrir l'éditeur SQL de Supabase, coller tout `supabase_espace_sponsor_etape3_tests.sql`, lancer, coller ici la ligne TOTAL (attendu « 13 tests sur 13 réussis »). Aucune sauvegarde nécessaire : chaque test s'annule, R00 le prouve. Claude relance ensuite la vérification (attendu 49 sur 49, partie 5 : rien de test resté).
  - Fichier d'annulation : couvre maintenant les blocs 1 à 4, toujours verrouillé. À compléter si un bloc écran ajoute du SQL (bloc 11 : petit ajout possible sur `mes_clubs_sponsor`) : sinon il refusera de tourner (liste exacte des 18 fonctions contrôlée).
  - Avant le bloc 6 (§4, point 4) : ton « ok » pour commiter et pousser les fichiers SQL et le plan (rien de l'appli ne change ; un push sur main déclenche un déploiement Vercel).
- Journal :
  - 2026-12-29 (Opus 5.5) : bloc 4 constaté en prod (47/47). Fichiers : `supabase_espace_sponsor_etape3_tests.sql` (12 tests, 140 contrôles, + R00), partie 5 de la vérification (2 contrôles, total 49), `supabase_espace_sponsor_etape3_ANNULATION_NE_PAS_EXECUTER.sql` complété (blocs 4, 3, 2 puis 1 ; 12 fonctions remises depuis les sauvegardes, empreintes et droits d'origine contrôlés).
  - Tests : réglage des encarts (droits, mode, payant = version 2, total dû 1 100), soumission (interrupteur, gérant seul, liens http / javascript / espace, visuel hors dossier, accroche trop longue, encart vide, une seule en attente), autre sponsor tenu à l'écart, validation et refus (motif, bandeau, ancien en ligne jusqu'à validation, archivage), secteurs alcool et jeux d'argent, affichages (plafond par fiche et par jour) et audience identique club / sponsor, clôture (droits, nom tapé, double clic) et après clôture (carte, caisse « pas d'offre », QR non consommé, bandeau, affichages, lecture gardée, 7 écritures refusées), reconduction (8 refus, réussite, recopies, ancienne fiche intacte, double clic, offre « à publier » sans trou pour l'adhérent, publication qui retire l'ancienne, même carte en caisse, reconfirmation), versions (non confirmée non gardée, notes et paiements sans effet, double modification, mêmes données club / gérant, rien de privé, 4 refus, table fermée, encarts payants), fonctions internes et tables fermées. Figurants : les 5 comptes de test de l'étape 2, relus en prod.
  - Essais : base locale Postgres 17 (état après bloc 4) : **13 tests sur 13**. Deux attentes de mes tests corrigées après le premier passage (pas la base) : le plafond d'affichages vaut par fiche et par jour (3 par membre du club), et une fiche d'un autre sponsor renvoie une réponse vide plutôt qu'une erreur. Contre-essais : **13 fautes volontaires, 13 détectées** (11 par les tests, 2 par le contrôle d'entrée F0). Annulation : verrouillée = ARRÊT ; fiche clôturée, version gardée, fonction ajoutée = ARRÊT ; ouverte = OK, relancée = ARRÊT ; puis blocs 1 à 4 réappliqués par-dessus : vérification 49/49 et tests 13/13 (les contrôles d'entrée des blocs, qui comparent aux empreintes de la prod, sont passés). Sur la prod en lecture : vérification 49/49, figurants et contraintes de la carte relus, liste des 18 fonctions conforme à l'annulation. Banc dans `backups/espace-sponsor-etape3-20261229/banc-essai/bloc5/`.

### Bloc 6 : club, interrupteur et mode des encarts
- Statut : fait côté Claude (2026-12-29) ; reste le parcours écran par Kevin (390 px et ordinateur)
- Objectif : sur la fiche sponsor (mobile et ordinateur), l'interrupteur « Le sponsor gère ses encarts », le choix offert ou payant et le montant ; total dû mis à jour partout (R7).
- Résultat testable : sur le club test, allumer en payant 200 € : le total dû et le restant dû augmentent de 200 € côté club et côté sponsor, et le sponsor voit « termes à confirmer ».
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : écran et branchement sur des fonctions déjà prêtes.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 6 PLAN-espace-sponsor-etape3.md`
- Dépend de : bloc 5 validé.
- Prérequis : sauvegarde de `GestionSponsors.jsx` et des écrans mobile et ordinateur concernés.
- Étapes : réglage dans la fiche sponsor ; total dû recalculé aux endroits relevés au bloc 0 (fiche club, fiche sponsor, retour sur investissement, dossier PDF) ; message clair quand l'interrupteur est éteint ; build et lint.
- Ce que je teste pour valider : le parcours du résultat testable, à 390 px et sur ordinateur.
- Reste à finir :
  - Kevin : sur le club test, fiche d'un sponsor rattaché : allumer « Le sponsor gère ses encarts », Payants, 200 €, Enregistrer ; le total dû monte de 200 € (fiche, liste, accueil Sponsors) ; côté sponsor test, « Reste dû » monte de 200 € et les termes sont « à confirmer ». Puis repasser en Offerts : retour au montant d'avant. À faire à 390 px et sur ordinateur.
  - Non touché (pas de montant à ces endroits) : dossier PDF (`DossierSponsorPDF.jsx`) et `StatsSponsors.jsx` ; la valorisation et le retour sur investissement club viennent de la base (`stats_partenariat`, déjà à jour au bloc 2).
  - [IDÉE] Les 2 erreurs de lint de `GestionSponsors.jsx` (setState dans un effet, lignes 983-984) existent avant ce bloc.
- Journal :
  - 2026-12-29 (Sonnet 5.5) : sauvegardes dans `backups/espace-sponsor-etape3-20261229/ecrans-avant-bloc6/`. Nouveau `src/lib/encartsSponsor.js` (`totalDu` = contrat + encarts, même calcul que `total_du` en base) et `src/components/sponsors/EncartsReglage.jsx` (case à cocher, Offerts / Payants, montant, message clair quand éteint, lecture seule si clôturé ou sans droit d'édition ; appelle `regler_encarts_sponsor`). Branché dans la fiche (mobile et panneau ordinateur) ; `totalDu` utilisé dans la fiche, les listes, les accueils mobile et ordinateur, le budget total, le total par niveau, l'export CSV (colonne « Total dû »). Libellé « Contrat » devient « Total dû » avec le détail quand des encarts payants existent. Build OK, lint : aucune erreur nouvelle. Pas de test navigateur connecté (pas de session club) : vérification par lecture du code et build.
  - Hypothèse : bloc 5 considéré validé puisque tu as lancé le bloc 6 (je n'ai pas vu ton « 13 tests sur 13 »).


### Bloc 7 : sponsor, éditer et soumettre son encart
- Statut : fait côté Claude (2026-12-29) ; reste le parcours écran par Kevin (390 px)
- Objectif : dans la fiche club de l'espace sponsor, une rubrique « Mon encart » : envoi du logo et de la bannière, accroche, lien, case alcool si besoin, aperçu, soumission, statut.
- Résultat testable : le gérant de test envoie un visuel et soumet ; il voit « En attente de validation par le club », l'encart actuel reste affiché sur l'accueil du joueur test.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : formulaire et envoi d'image, logique déjà en base.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 7 PLAN-espace-sponsor-etape3.md`
- Dépend de : bloc 6.
- Prérequis : un visuel de test.
- Étapes : formulaire et envoi (compression, JPEG si WebP absent) ; [IDÉE] aperçu « comme le verra un joueur sur téléphone » (le vrai bandeau en miniature), pour que le sponsor juge son visuel avant de soumettre ; statuts soumis, en ligne, refusé avec motif ; rubrique absente pour un vendeur et quand l'interrupteur est éteint ; build et lint.
- Ce que je teste pour valider : soumission depuis le téléphone, refus d'une image trop lourde, lien sans `https://` refusé.
- Reste à finir :
  - Kevin : sur le club test, allumer « Le sponsor gère ses encarts » sur une fiche rattachée (bloc 6). Puis compte sponsor gérant de test, fiche du club, onglet « Mon encart » : envoyer un logo et une bannière, saisir accroche et lien, vérifier l'aperçu, « Soumettre au club » → « En attente de validation par le club ». Essais de refus : image de plus de 10 Mo, fichier PDF, lien `http://…` ou sans `https://`. Vérifier que l'accueil du joueur test affiche encore le bandeau d'avant. À faire à 390 px.
  - Les visuels envoyés puis abandonnés restent dans le stockage (règle R4 : ajout seul, pas d'effacement). À regarder au nettoyage de stockage.
  - Le bandeau n'affiche pas encore l'encart validé ni l'accroche (bloc 8). L'aperçu montre l'accroche à côté du logo à titre indicatif.
  - Le vendeur n'a pas accès à cette fiche (la lecture est réservée au gérant) ; si l'accès est refusé, l'onglet affiche un message.
- Journal :
  - 2026-12-29 (Sonnet 5.5) : sauvegardes dans `backups/espace-sponsor-etape3-20261229/ecrans-avant-bloc7/`. Nouveau `src/lib/encartVisuels.js` (contrôle du fichier, réduction logo 512 px et bannière 1600 px en PNG, WebP ou JPEG, envoi dans `<compte>/encarts/`, contrôle du lien identique à la base, messages d'erreur) et `src/components/espaceSponsor/EncartSponsor.jsx` (état soumis / refusé avec motif / en ligne, formulaire, case alcool si secteur alcool, aperçu bandeau 390 px, plafond de 10 envois par jour affiché). Onglet « Mon encart » dans `FicheClubSponsor.jsx`, visible seulement si l'interrupteur est allumé et le partenariat non clôturé. `chargerImage` exportée dans `identiteSponsor.js`. Build OK, lint propre sur les fichiers touchés, regex du lien testée (7 cas). Pas de test navigateur connecté (pas de session sponsor) : vérification par lecture du code et build. Aucun SQL touché.


### Bloc 8 : club, file « À valider » et bandeau
- Statut : fait côté Claude (2026-12-29) ; reste le parcours écran par Kevin
- Objectif : file des encarts à valider avec aperçu avant / après, accepter ou refuser avec motif ; alerte dans l'écran Sponsors (R15) ; le bandeau affiche l'encart validé et compte les affichages (R8).
- Résultat testable : le club valide l'encart du bloc 7 : il apparaît sur les accueils joueur, éducateur et club ; un refus avec motif est visible côté sponsor.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : écran et branchement.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 8 PLAN-espace-sponsor-etape3.md`
- Dépend de : bloc 7.
- Prérequis : sauvegarde de `SponsorsBar.jsx`.
- Étapes : file et aperçu (mobile et ordinateur) ; alerte « N encarts à valider » ; appel `compter_affichages` dans `SponsorsBar` (au plus une fois par jour et par sponsor dans un même navigateur) ; aucun changement visuel du bandeau pour les fiches sans encart géré ; build et lint.
- Ce que je teste pour valider : valider, puis refuser une seconde soumission ; ouvrir l'accueil joueur test.
- Reste à finir :
  - Kevin : avec l'encart soumis au bloc 7, ouvrir Finance > Sponsors (accueil ou liste) : bandeau « 1 encart à valider », « voir », comparer « Affiché aujourd'hui » et « Après validation », puis Valider ; ouvrir l'accueil joueur, éducateur et club : l'encart (et l'accroche à côté du logo) s'affiche. Faire une seconde soumission côté sponsor, la refuser avec motif : le sponsor voit le motif. Vérifier un club sans encart géré : bandeau inchangé. À faire à 390 px et sur ordinateur.
  - Contrôle des affichages (SELECT, Claude) : après ouverture d'un accueil, une ligne dans `sponsor_affichages_jour` pour la fiche du jour ; rouvrir la page le même jour ne l'augmente pas.
  - Sur une bannière large, l'accroche n'est pas affichée (la bannière remplit tout le bandeau) ; elle apparaît à côté du logo ou du nom.
  - [IDÉE] Clics encore écrits directement dans `sponsor_clics_log` sans plafond (existant, noté au bloc 2).
- Journal :
  - 2026-12-29 (Sonnet 5.5) : sauvegardes dans `backups/espace-sponsor-etape3-20261229/ecrans-avant-bloc8/`. Nouveau `src/components/sponsors/EncartsAValider.jsx` (alerte repliable, aperçus avant / après, valider, refuser avec motif obligatoire, messages d'erreur traduits) placé dans `GestionSponsors.jsx` au-dessus de l'accueil et de la liste Sponsors, masqué en consultation seule. `SponsorsBar.jsx` : `compter_affichages` appelé au chargement, au plus une fois par fiche et par jour dans le navigateur (mémorisé après succès seulement), échec silencieux ; accroche affichée à côté du logo. Build OK, lint propre sur les 2 fichiers. Pas de test navigateur connecté : vérification par lecture du code et build. Aucun SQL touché.

### Bloc 9 : audience des encarts dans les chiffres partagés
- Statut : fait côté Claude (2026-12-29) ; reste la comparaison des deux écrans par Kevin
- Objectif : affichages, clics, taux de clic (et contreparties livrées si absentes) dans les chiffres de l'étape 2, côté sponsor et côté club, mêmes valeurs ; colonnes ajoutées à l'export CSV ; audience dans la comparaison des clubs du sponsor.
- Résultat testable : après quelques affichages et clics sur le club test, les deux côtés affichent les mêmes nombres sur la même période.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : affichage de chiffres déjà calculés en base.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 9 PLAN-espace-sponsor-etape3.md`
- Dépend de : bloc 8.
- Prérequis : aucun.
- Étapes : tuiles audience côté sponsor et côté club ; même composant des deux côtés si possible ; export ; build et lint.
- Ce que je teste pour valider : comparer les deux écrans, ouvrir le CSV dans Excel.
- Reste à finir :
  - Kevin : sur le club test, ouvrir une fiche sponsor rattachée (côté club : Finance > Sponsors > fiche > Chiffres) et la même fiche côté compte sponsor (Chiffres) : même période, même « Audience du bandeau » (affichages, clics, taux de clic). Cliquer « Exporter l'audience (CSV) » et l'ouvrir dans Excel. Puis « Comparer mes clubs » côté sponsor : ligne « Bandeau : N affichages, N clics ». Avant tout affichage compté, le message « pas encore comptés » doit apparaître.
  - Contrôle Claude possible après tes essais : SELECT sur `sponsor_affichages_jour` pour confirmer les nombres.
  - Les contreparties livrées étaient déjà affichées (étape 2), rien ajouté.
  - Export : l'export des achats est inchangé (une ligne par achat, l'audience n'a pas de sens à l'achat) ; l'audience a son propre CSV, un mois par ligne, avec total et date de début du comptage.
  - Comparaison : un appel d'audience par club (quelques clubs au plus), un échec n'empêche pas l'affichage des ventes.
- Journal :
  - 2026-12-29 (Sonnet 5.5) : sauvegardes dans `backups/espace-sponsor-etape3-20261229/ecrans-avant-bloc9/`. `Chiffres.jsx` (composant déjà partagé club et sponsor, donc mêmes valeurs par construction) appelle `stats_audience_partenariat` avec les mêmes paramètres que `stats_partenariat` : trois tuiles (Affichages, Clics, Taux de clic), phrase « comptés depuis le … », bouton d'export de l'audience. `ComparaisonClubs.jsx` : ligne d'audience par club. `chiffresSponsor.js` : `construireCsvAudience`, `nomFichierCsvAudience`, `formatTauxClic` (protection contre les formules Excel conservée). Build OK, lint propre, CSV et taux testés en Node. Pas de test navigateur connecté. Aucun SQL touché.


### Bloc 10 : clôture, écrans
- Statut : fait côté Claude (2026-12-29) ; reste le parcours écran par Kevin sur une fiche de test dédiée
- Objectif : bouton « Clôturer le partenariat » avec confirmation en deux temps (R10) ; côté sponsor, carte « Clôturé » et fiche en lecture seule ; côté joueur, la carte avantage de ce sponsor disparaît.
- Résultat testable : sur une fiche de test : clôture, puis scan refusé en caisse, bandeau sans ce sponsor, chiffres toujours visibles des deux côtés.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : écrans, la logique est en base.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 10 PLAN-espace-sponsor-etape3.md`
- Dépend de : bloc 9.
- Prérequis : une fiche de test dédiée (ne pas clôturer la fiche utilisée pour les autres tests).
- Étapes : bouton et confirmation (mobile et ordinateur) ; statut « Clôturé » dans « Mes clubs » ; boutons d'écriture masqués sur une fiche clôturée ; texte qui explique la différence avec « Retirer l'accès » ; build et lint.
- Ce que je teste pour valider : le parcours du résultat testable.
- Reste à finir :
  - Kevin : sur une fiche de test **dédiée** (pas celle des autres essais), côté club : ouvrir la fiche > menu « ... » > « Clôturer le partenariat » > taper le nom > confirmer ; vérifier le bandeau sans ce sponsor, le scan refusé en caisse, la carte avantage absente chez le joueur ; côté sponsor : « Mes clubs » affiche « Clôturé », la fiche est lisible avec son encadré, chiffres et export gardés. Contrôler à 390 px et sur ordinateur.
  - Hors périmètre noté : `PartenairePublic.jsx` garde une erreur de lint déjà là (Date.now pendant le rendu), non touchée.
  - Le dossier commercial et les statistiques globales (`StatsSponsors.jsx`) comptent encore les fiches clôturées comme des fiches normales : à décider (les exclure ou non) au bloc 13.
- Journal :
  - 2026-12-29 (Sonnet 5.5) : sauvegardes dans `backups/espace-sponsor-etape3-20261229/ecrans-avant-bloc10/`. Club : `ModalCloture` dans `GestionSponsors.jsx` (nom de l'entreprise à retaper, messages des erreurs de la base, compte rendu « N offres retirées, N encarts archivés, N invitations annulées », texte sur la différence avec « Retirer l'accès »), action dans le menu de la fiche (`FicheSponsorMobile.jsx`, partagée mobile et panneau ordinateur), fiche clôturée en lecture seule (encadré daté, plus de modifier, supprimer, paiement, lien, renouvellement, contreparties, invitation, offre QR ; chiffres et export gardés), mention « Clôturé » dans les deux listes, plus d'alerte de fin ou de retard pour une fiche clôturée. Sponsor : statut « Clôturé » (`formatSponsor.js`), encadré daté et bouton de confirmation des termes bloqué (`FicheClubSponsor.jsx`). Portail par lien : la demande de renouvellement refusée par la base affiche un message au lieu de « envoyée » (`PartenairePublic.jsx`). Aucun SQL touché. Build OK ; lint : seules les erreurs déjà présentes avant le bloc. Pas de test navigateur connecté.


### Bloc 11 : reconduction, écrans
- Statut : fait côté Claude (2026-12-29) ; reste le parcours écran par Kevin sur une fiche de test
- Objectif : le bouton de renouvellement existant passe par `reconduire_partenariat` quand un compte sponsor est rattaché ; le sponsor voit la nouvelle saison et reconfirme ; le club republie l'offre recopiée.
- Résultat testable : renouveler la fiche de test : le sponsor la voit sans invitation, « termes à confirmer » ; offre en brouillon ; après republication, le joueur test retrouve sa carte ; l'encart reste en ligne.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : branchement d'un bouton existant et affichage par saison.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 11 PLAN-espace-sponsor-etape3.md`
- Dépend de : bloc 10.
- Prérequis : aucun.
- Étapes : branchement du renouvellement (ancien comportement gardé sans compte sponsor, R13) ; « Mes clubs » montre la saison en cours, les saisons passées restent consultables depuis la fiche club (selon le relevé du bloc 0) ; message côté club « offre à republier » ; build et lint.
- Ce que je teste pour valider : le parcours du résultat testable.
- Reste à finir :
  - Kevin : sur une fiche de test rattachée à un compte sponsor (pas une fiche réelle) : côté club, ouvrir la fiche > Renouveler > lire le texte > confirmer ; passer sur la saison 2027-2028 (nouveau choix dans le sélecteur de saisons) ; côté sponsor : Clubs > ouvrir la fiche > sélecteur de saison > 2027-2028 > « termes à confirmer » > confirmer ; côté club : republier l'offre recopiée ; côté joueur test : la carte retrouve l'avantage ; le bandeau garde l'encart. Contrôler à 390 px et sur ordinateur. Pour une fiche sans compte sponsor : l'ancienne proposition doit se créer comme avant.
  - Limite connue : la liste « Clubs » du sponsor montre la saison en cours (2026-2027) tant qu'on n'est pas en juillet 2027 ; la nouvelle saison s'ouvre par le sélecteur de saison de la fiche, sans pastille « À confirmer » sur la liste (`mes_clubs_sponsor` ne la porte pas). Petit ajout SQL possible (Opus) si tu veux cette pastille : à décider.
  - [IDÉE] toujours non fait : remettre à « non » la demande de renouvellement de l'ancienne fiche après reconduction.
- Journal :
  - 2026-12-29 (Sonnet 5.5) : sauvegardes dans `backups/espace-sponsor-etape3-20261229/ecrans-avant-bloc11/`. `GestionSponsors.jsx` : `proposerRenouvellement` appelle `reconduire_partenariat` quand `compte_sponsor_id` est présent (texte de confirmation, messages par code d'erreur, compte rendu : encart gardé, offre à republier, double clic reconnu, bascule sur la nouvelle saison) ; sans compte, ancienne insertion gardée (R13). Défaut corrigé : la saison suivante se calcule (2026-2027 donne 2027-2028 au lieu de 2026-2027) ; 2027-2028 ajoutée au sélecteur de saisons (l'écran s'ouvre toujours sur la saison de la prop). Aucun SQL touché. Build OK ; lint : mêmes 4 problèmes qu'avant le bloc. Pas de test navigateur connecté.

### Bloc 12 : versions du contrat, écrans
- Statut : fait côté Claude (2026-12-29) ; reste : tests Kevin
- Objectif : des deux côtés, « Version N, modifiée le … » et la liste des changements (avant / après) ; le sponsor confirme la nouvelle version.
- Résultat testable : le club change le montant d'une fiche confirmée : le sponsor voit « Montant : 1 500 € puis 1 800 € », confirme, la version passe « confirmée » des deux côtés.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : affichage de données déjà enregistrées.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 12 PLAN-espace-sponsor-etape3.md`
- Dépend de : bloc 11.
- Prérequis : aucun.
- Étapes : historique dans la fiche club (sponsor) et la fiche sponsor (club) ; libellés lisibles des termes (pas de noms de colonnes) ; build et lint.
- Ce que je teste pour valider : le parcours du résultat testable, puis une seconde modification.
- Reste à finir :
  - Kevin : sur une fiche de test rattachée à un compte sponsor et confirmée : côté club, changer le montant (1 500 puis 1 800 €) ; côté sponsor, Clubs > fiche > Contrat : « Termes à confirmer » et, plus bas, « Version 1 ... Montant du contrat : 1 500 € puis 1 800 € » ; confirmer ; côté club, la fiche affiche « version 2 confirmée par le sponsor ». Refaire une seconde modification (nouvelle version 3). Contrôler à 390 px et sur ordinateur.
  - Kevin : sur une fiche de test rattachée à un compte sponsor (pas une fiche réelle) : côté club, ouvrir la fiche > Renouveler > lire le texte > confirmer ; passer sur la saison 2027-2028 (nouveau choix dans le sélecteur de saisons) ; côté sponsor : Clubs > ouvrir la fiche > sélecteur de saison > 2027-2028 > « termes à confirmer » > confirmer ; côté club : republier l'offre recopiée ; côté joueur test : la carte retrouve l'avantage ; le bandeau garde l'encart. Contrôler à 390 px et sur ordinateur. Pour une fiche sans compte sponsor : l'ancienne proposition doit se créer comme avant.
  - Limite connue : la liste « Clubs » du sponsor montre la saison en cours (2026-2027) tant qu'on n'est pas en juillet 2027 ; la nouvelle saison s'ouvre par le sélecteur de saison de la fiche, sans pastille « À confirmer » sur la liste (`mes_clubs_sponsor` ne la porte pas). Petit ajout SQL possible (Opus) si tu veux cette pastille : à décider.
  - [IDÉE] toujours non fait : remettre à « non » la demande de renouvellement de l'ancienne fiche après reconduction.
- Journal :
  - 2026-12-29 (Sonnet 5.5) : sauvegardes dans `backups/espace-sponsor-etape3-20261229/ecrans-avant-bloc11/`. `GestionSponsors.jsx` : `proposerRenouvellement` appelle `reconduire_partenariat` quand `compte_sponsor_id` est présent (texte de confirmation, messages par code d'erreur, compte rendu : encart gardé, offre à republier, double clic reconnu, bascule sur la nouvelle saison) ; sans compte, ancienne insertion gardée (R13). Défaut corrigé : la saison suivante se calcule (2026-2027 donne 2027-2028 au lieu de 2026-2027) ; 2027-2028 ajoutée au sélecteur de saisons (l'écran s'ouvre toujours sur la saison de la prop). Aucun SQL touché. Build OK ; lint : mêmes 4 problèmes qu'avant le bloc. Pas de test navigateur connecté.
  - 2026-12-29 (Sonnet 5.5) : sauvegardes dans `backups/espace-sponsor-etape3-20261229/ecrans-avant-bloc12/`. Nouveau composant `HistoriqueContrat.jsx` (lit `versions_contrat_fiche`, libellés lisibles : « Montant du contrat : 1 500 € puis 1 800 € », contreparties détaillées ajoutées / retirées, état confirmée / en attente, 3 versions visibles puis « voir les plus anciennes »). Côté sponsor : fiche club > onglet Contrat, sous les versements. Côté club : fiche sponsor (mobile et panneau ordinateur) via `blocVersions`, seulement si un compte sponsor est rattaché ; rien si la lecture est refusée. Aucun SQL touché. Build OK ; lint : mêmes 4 problèmes qu'avant. Pas de test navigateur connecté. Limite : une fiche déjà confirmée n'a pas de version gardée avant sa prochaine modification (choix du bloc 4).

### Bloc 13 : tests de bout en bout et clôture du chantier
- Statut : fait côté Claude (2026-12-29) ; reste : tests SQL et liste d'écran par Kevin, puis ton « ok » pour commit et push
- Objectif : liste de tests pour toi, régressions, mise à jour du plan et de la mémoire.
- Résultat testable : liste passée sur téléphone et ordinateur ; vérification SQL complète N sur N ; bandeau de tous les clubs inchangé pour ceux qui n'ont rien allumé.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : passage de liste et corrections courtes.
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 13 PLAN-espace-sponsor-etape3.md`
- Dépend de : blocs 0 à 12.
- Prérequis : aucun.
- Étapes : liste écrite d'après l'état réel ; build, lint, vérification SQL ; régressions (écran Sponsors du club, caisse, carte joueur, portail partenaire par lien privé) ; commit et push seulement avec ton « ok » ; mise à jour de ce plan et de la mémoire.
- Ce que je teste pour valider : la liste.
- Reste à finir :
  - Kevin, SQL : lancer `supabase_espace_sponsor_etape3_tests.sql` (sauvegarde avant), attendu « 13 tests sur 13 réussis » (si 16 annoncés dans le fichier, lire le total affiché) ; puis me dire « fait », je relance la vérification (49 sur 49 attendu, partie 5 = rien ne reste).
  - Kevin, liste d'écran (club test, gérant sponsor test, joueur test ; une fiche rattachée pour 1 à 6, une fiche dédiée pour 7) à passer à 390 px et sur ordinateur :
    1. Club : Sponsors > Réglages encarts : allumer, choisir le mode (inclus ou payant), enregistrer.
    2. Sponsor : envoyer son encart (logo + bannière), le soumettre ; statut « soumis ».
    3. Club : « À valider » (alerte « 1 encart à valider »), valider ; vérifier le bandeau du dashboard : l'encart apparaît ; refuser un autre encart avec motif, le sponsor voit le motif.
    4. Audience : ouvrir le dashboard puis cliquer le bandeau ; fiche > Chiffres côté club et côté sponsor : mêmes affichages, clics, taux ; export CSV ouvert dans Excel ; « Comparer mes clubs ».
    5. Montant modifié sur une fiche confirmée : sponsor voit « Montant : X puis Y » et confirme ; seconde modification = version 3.
    6. Renouveler la fiche : sponsor voit 2027-2028 « termes à confirmer » ; club republie l'offre ; carte du joueur test retrouvée ; encart toujours en ligne. Sans compte sponsor : ancien comportement.
    7. Fiche dédiée : clôturer (taper le nom) ; bandeau sans ce sponsor, scan refusé en caisse, carte avantage absente chez le joueur, sponsor voit « Clôturé » avec chiffres et export.
    8. Régressions : écran Sponsors du club (liste, ajout d'une fiche, paiement), caisse (scan d'un sponsor non clôturé), carte avantage du joueur, portail partenaire par lien privé (ouvre, demande de renouvellement).
  - Décision à prendre (non bloquante) : `StatsSponsors.jsx` et le dossier commercial comptent encore les fiches clôturées comme des fiches normales. Recommandation : les garder comptées dans les chiffres de la saison (elles ont bien généré du chiffre) mais les marquer « Clôturé ». À confirmer ; aucun code touché.
  - Limites connues : pas de pastille « À confirmer » sur la liste « Clubs » du sponsor pour une nouvelle saison (petit SQL Opus possible) ; [IDÉE] non faite : remettre à « non » la demande de renouvellement de l'ancienne fiche après reconduction ; erreur de lint de `PartenairePublic.jsx` (Date.now) déjà là avant le chantier.
  - Commit et push : seulement avec ton « ok » (le push sur main déploie en production).
- Journal :
  - 2026-12-29 (Sonnet 5.5, suite) : tests SQL lancés par Kevin : 13 sur 13 réussis (après correction de 2 défauts du fichier de test : contrôle F0 sur l'interrupteur, secteur `commerce_detail`). Vérification complète en prod relancée : voir ci-dessous.
  - 2026-12-29 (Sonnet 5.5) : build OK. Lint sur les fichiers du chantier : 5 erreurs, toutes déjà présentes avant (CatalogueOffres, ValorisationClub, GestionSponsors lignes 1060-1061 d'anciens commits, PartenairePublic) ; rien de nouveau. Vérification SQL en prod (lecture seule) : 49 contrôles sur 49 ok. Régression bandeau : aucune fiche n'a les encarts allumés (0 sur 10), aucune clôture, aucun encart, aucun affichage compté : le bandeau de tous les clubs est donc inchangé. Pas de test navigateur connecté. Aucun SQL touché, aucun commit.

### Bloc 14 (optionnel) : bilan de fin de partenariat
- Statut : fait côté Claude (2026-12-29) ; reste : test écran par Kevin, puis ton « ok » pour commit et push
- Objectif : [IDÉE] à la clôture ou avant un renouvellement, un bilan d'une page (CA généré, passages, audience, contreparties livrées, retour sur investissement) que le club télécharge et envoie au sponsor. C'est l'argument le plus fort pour faire signer la saison suivante.
- Résultat testable : un PDF d'une page depuis la fiche sponsor, mêmes chiffres que l'écran.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen
- Pourquoi ce modèle : mise en page de chiffres existants (le dossier PDF sponsor existe déjà).
- Lancement : `/clear`, puis `/model sonnet`, puis `/effort medium`, puis `/bloc 14 PLAN-espace-sponsor-etape3.md`
- Dépend de : bloc 13.
- Prérequis : ton accord pour le faire.
- Étapes : réutiliser `DossierSponsorPDF.jsx` ; aucun chiffre inventé, « moins de 5 » gardé ; build et lint.
- Ce que je teste pour valider : ouvrir le PDF, comparer à l'écran.
- Reste à finir :
  - Kevin : sur une fiche de test rattachée à un compte sponsor (pas une fiche réelle) : côté club, ouvrir la fiche > Renouveler > lire le texte > confirmer ; passer sur la saison 2027-2028 (nouveau choix dans le sélecteur de saisons) ; côté sponsor : Clubs > ouvrir la fiche > sélecteur de saison > 2027-2028 > « termes à confirmer » > confirmer ; côté club : republier l'offre recopiée ; côté joueur test : la carte retrouve l'avantage ; le bandeau garde l'encart. Contrôler à 390 px et sur ordinateur. Pour une fiche sans compte sponsor : l'ancienne proposition doit se créer comme avant.
  - Limite connue : la liste « Clubs » du sponsor montre la saison en cours (2026-2027) tant qu'on n'est pas en juillet 2027 ; la nouvelle saison s'ouvre par le sélecteur de saison de la fiche, sans pastille « À confirmer » sur la liste (`mes_clubs_sponsor` ne la porte pas). Petit ajout SQL possible (Opus) si tu veux cette pastille : à décider.
  - [IDÉE] toujours non fait : remettre à « non » la demande de renouvellement de l'ancienne fiche après reconduction.
- Journal :
  - 2026-12-29 (Sonnet 5.5) : nouveau `espaceSponsor/BilanPartenariatPDF.jsx` (page A4 : retombées en caisse, contrat, audience du bandeau ; « moins de 5 » gardé via `libelleAdherents`) ; bouton « Télécharger le bilan (PDF) » dans `Chiffres.jsx`, visible côté club seulement (`peutExporter`), mêmes données que l'écran (aucun nouvel appel SQL, aucun SQL touché), même méthode de capture que le dossier sponsor. Sauvegarde dans `backups/espace-sponsor-etape3-20261229/ecrans-avant-bloc14/`. Build OK, lint propre sur les 2 fichiers. Pas de test navigateur connecté. Écart : le bilan suit la période choisie à l'écran (choisir « Depuis le début du contrat » pour un bilan complet), pas de PDF séparé à la clôture.
  - 2026-12-29 (Sonnet 5.5) : sauvegardes dans `backups/espace-sponsor-etape3-20261229/ecrans-avant-bloc11/`. `GestionSponsors.jsx` : `proposerRenouvellement` appelle `reconduire_partenariat` quand `compte_sponsor_id` est présent (texte de confirmation, messages par code d'erreur, compte rendu : encart gardé, offre à republier, double clic reconnu, bascule sur la nouvelle saison) ; sans compte, ancienne insertion gardée (R13). Défaut corrigé : la saison suivante se calcule (2026-2027 donne 2027-2028 au lieu de 2026-2027) ; 2027-2028 ajoutée au sélecteur de saisons (l'écran s'ouvre toujours sur la saison de la prop). Aucun SQL touché. Build OK ; lint : mêmes 4 problèmes qu'avant le bloc. Pas de test navigateur connecté.

---

## 8. Risques

| Risque | Mesure |
|---|---|
| Réécriture de `sponsors_bandeau`, affiché sur trois accueils en production | Mêmes colonnes renvoyées ; essai local avant / après ; contrôle de l'accueil du club test juste après l'exécution (bloc 2). |
| Un QR reste valide après clôture | Liste exacte des fonctions relevée au bloc 0 ; contrôle automatique au bloc 3 ; test au bloc 5. |
| Visuel ou lien trompeur ou contraire aux règles d'un secteur | Validation du club obligatoire, lien `https://` seulement, case alcool, aucun encart pour jeux d'argent et tabac ; avis du juriste avant de proposer l'option. |
| Envoi de fichiers par les sponsors | Dossier dédié, écriture limitée au compte, taille et types contrôlés (R4). |
| Total dû différent entre club et sponsor | Un seul calcul en base, repris par les deux écrans (R7). |
| Gros fichiers de production (`GestionSponsors.jsx`, `DashboardJoueur.jsx`) | Sauvegarde avant chaque modification, composants à part, un seul point de montage. |
| Clôture faite par erreur | Confirmation en deux temps ; correction au cas par cas par Claude, sur ta demande. |
| Stockage de l'offre gratuite Supabase | Images compressées à 2 Mo maximum, encarts archivés sans copie de fichier ; compteur d'affichages par jour (quelques lignes par sponsor). |

## 9. Hors périmètre (rien n'est codé)
Encarts des pages tournoi et stage, commission Digital Football, codes promo en ligne, envoi d'e-mails automatiques, accord parental pour les moins de 15 ans, allumage des avantages de l'étape 2 (voir `FICHE-allumage-avantages.md`).

## 10. Journal d'avancement
- 2026-12-29 : plan écrit (Opus 5.5) à partir de `BRIEF-espace-sponsor.md`, de l'état du code (bandeau `SponsorsBar` et `sponsors_bandeau`, clics sans affichages, renouvellement par nouvelle fiche, pas de colonne de clôture) et de tes quatre réponses (suite automatique à reconfirmer, payant ajouté au contrat, bandeau du club seul, versions incluses). Aucun code, aucun SQL écrit.
