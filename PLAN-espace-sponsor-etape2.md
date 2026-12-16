# PLAN : Espace sponsor, étape 2 (QR codes en caisse, comptes vendeurs, chiffres partagés)

Date : 2026-12-11 · Brief : `BRIEF-espace-sponsor.md` (sections « QR code en caisse », « Chiffres partagés », « Données et règles d'accès », « Secteurs sensibles », « Politique de confidentialité ») · Suite de `PLAN-espace-sponsor-etape1.md` (clos le 2026-12-11).
Commande de chaque bloc : `/bloc N PLAN-espace-sponsor-etape2.md`, une session neuve par bloc.

**Objectif.** Un sponsor crée une offre (avec ou sans remise), le club la publie, l'adhérent de 15 ans et plus l'active et reçoit une carte à QR renouvelé en arrière-plan, le commerçant (ou son vendeur) la scanne en caisse et saisit le montant : le chiffre d'affaires devient fiable et identique côté club et côté sponsor, sans jamais montrer un nom.
**Sécurité de départ.** Un interrupteur global, éteint par défaut en production : tant que Kevin ne l'a pas allumé (après la politique de confidentialité et l'avis du juriste), aucune carte, aucun scan, aucun achat enregistré.

Règles tenues pour tout le chantier (comme l'étape 1) : aucun commit, push ni déploiement sans ton « ok » ; aucune migration lancée par Claude (fichiers SQL relus et exécutés par toi, Claude lance seulement les SELECT de vérification) ; sauvegarde de chaque fichier existant dans `backups/espace-sponsor-etape2-AAAAMMJJ/` avant modification ; sauvegarde Supabase (`~/Sauvegardes-DigitalFootball/sauvegarder.sh`) avant le premier SQL.

---

## 1. Décisions déjà prises (tes réponses du 2026-12-11)

| Sujet | Décision |
|---|---|
| Moins de 15 ans | **Pas de carte avantage en dessous de 15 ans** dans cette étape. Aucun parcours d'accord parental. Date de naissance inconnue = pas de carte (on ne devine pas). |
| Espaces qui affichent la carte | **Espace joueur seulement** dans l'étape 2. Parent, éducateur et staff : bloc 15 optionnel, après. |
| Codes promo en ligne | **Reportés** après la mise en production (hors périmètre). |
| Mise en ligne | **Interrupteur d'activation** éteint par défaut (bloc 1 le crée, bloc 17 explique comment l'allumer). |
| Déjà décidé dans le brief | QR personnel renouvelé en arrière-plan ; une carte par club ; achat attribué au club de la carte présentée ; aucun plafond de remise ; seuil d'anonymat de 5 adhérents ; lien achat-adhérent effacé à la fin de la saison suivante ; annulation dans les 24 h ; commission Digital Football : gratuit pour l'instant. |

## 2. Règles par défaut que le brief ne tranche pas (à valider au bloc 0)

| # | Sujet | Règle proposée | Pourquoi |
|---|---|---|---|
| E1 | Offres par contrat | **Une seule offre active** (brouillon ou publiée) par fiche sponsor (= par club et par saison). Modifier une offre publiée la repasse en brouillon : le club relit avant de republier. | Évite qu'un sponsor change une remise sans que le club la voie. |
| E2 | Qui peut quoi côté sponsor | Gérant : offres, vendeurs, chiffres, annulation. Vendeur : mode caisse seulement, il voit « valide · club · remise », jamais les contrats ni les montants cumulés. | Brief. |
| E3 | Annulation d'un achat | Dans les 24 h, par le **gérant** ou par le **vendeur qui l'a saisi**. L'achat reste tracé (« annulé »), il sort des chiffres. | Le vendeur est celui qui voit l'erreur de saisie. |
| E4 | Âge | Carte : 15 ans et plus. Offre « réservée aux majeurs » : 18 ans et plus, **forcée** pour les secteurs alcool et jeux. Source de l'âge : `equipe_joueurs.date_naissance` (la plus récente connue pour ce joueur) ; absente = pas de carte. | `profiles` n'a pas la date de naissance : elle vit dans `equipe_joueurs`. |
| E5 | Consentement | L'adhérent **active lui-même** les avantages partenaires (case à cocher claire, date enregistrée) et peut les désactiver à tout moment : la carte disparaît et le scan est refusé aussitôt. | Politique de confidentialité : base légale = consentement. |
| E6 | Secteur jeux d'argent | **Aucune offre QR** possible tant que tu n'as pas l'avis d'un juriste (public d'écoles de foot = mineurs). Refus côté base. | Brief : « refusé par défaut ». |
| E7 | Secteur alcool | Offre autorisée seulement avec la case « cette offre ne porte pas sur de l'alcool » cochée par le sponsor, et réservée aux majeurs (forcé). Déclaratif, validation du club à la relecture. | Brief, art. L. 3323-2 : à relire par un juriste. |
| E8 | Valeur du QR | Le QR contient un jeton aléatoire **valable 5 minutes, à usage unique à la validation**. L'écran du joueur le renouvelle seul. Sous le QR, un **code court** (8 caractères) équivalent, pour la caisse si la caméra ne marche pas. | Une capture d'écran partagée meurt vite ; un scan ne se rejoue pas. |
| E9 | Contrôles du scan | Valide seulement si : fonction activée, jeton valable, avantages activés par l'adhérent, âge, offre publiée et dans ses dates, contrat actif non clôturé (date de fin non dépassée), club du jeton = club de l'offre, compte sponsor actif. Réponse en caisse : « valide, club X, remise Y » ou un refus **sans motif détaillé sensible** (« carte non valable »). | Brief : aucune identité ne sort. |
| E10 | Chiffres : périodes | 30 jours, 6 mois, 12 mois, saison en cours, depuis le début du contrat, dates libres. Graphique mensuel du CA, export **CSV** (le PDF est un bloc optionnel). Audience des encarts : étape 3. | Brief ; les encarts n'existent pas encore. |
| E11 | Anonymat | Tant que la période compte moins de 5 adhérents différents, « moins de 5 ». En dessous de 5 aussi, **le CA et les passages restent affichés** (ils ne désignent personne) ; seul le nombre d'adhérents est masqué. | Brief ; à confirmer : tu peux préférer masquer aussi le CA. |
| E12 | Fin de saison | Une fonction `purger_liens_passages()` efface le lien achat-adhérent des achats de la saison précédente (les montants restent, sans nom). **Je ne la programme pas** : tu la lances toi-même (un rappel est dans le bloc 17). | Pas de tâche planifiée dans le projet à ce jour ; je ne promets pas un automatisme que je n'ai pas testé. |
| E13 | Vendeurs | Le gérant saisit l'e-mail du vendeur, partage un lien (copie, e-mail, WhatsApp, comme l'étape 1). Le vendeur crée un compte simple (sans SIRET) et accepte. Un vendeur n'appartient qu'à un compte sponsor. Le gérant peut le retirer. | Réutilise le mécanisme d'invitation de l'étape 1. |
| E14 | Scan par caméra | Bibliothèque légère **jsQR** (à installer) sur la caméra du téléphone, plus saisie du code court. Pas de `BarcodeDetector` seul : absent sur iPhone. La caméra exige HTTPS : le test sur téléphone se fait sur une version de test Vercel (avec ton « ok »). | Un scan qui ne marche pas sur iPhone casserait l'étape. |
| E15 | CGU sponsor | Courte page de CGU sponsor (pas d'identification des adhérents, montants réels, respect du secteur) acceptée par le gérant avant sa première offre. Texte à relire par ton juriste. | Brief, section politique de confidentialité. |

---

## 3. Ce que je dois fournir

| Élément | Pourquoi | Où le trouver | Nécessaire avant |
|---|---|---|---|
| Validation de E1 à E15 | Le SQL les fige | Ce fichier | Bloc 1 |
| Étape 1 en production (push validé par toi) | Les écrans de l'étape 2 s'accrochent à ceux de l'étape 1 | Ton « commit et push » | Bloc 8 (test réel) |
| Avis d'un juriste sur : politique de confidentialité, CGU sponsor, alcool, jeux d'argent, tabac, âge de 15 ans | Je rédige, je ne tranche pas le droit | Ton juriste | Allumage de l'interrupteur (bloc 17), pas avant |
| 2 comptes de test sponsor (gérant + vendeur) et 1 compte joueur de test de 15 ans ou plus avec date de naissance connue | Tests de bout en bout | Alias e-mail sur ta boîte ; joueur de test déjà rattaché au club de test | Bloc 8 |
| 1 iPhone et 1 Android | Tester la caméra en caisse | Tes téléphones | Bloc 11 |

## 4. Manipulations à faire moi-même

1. Avant le bloc 1 : valider E1 à E15 (bloc 0) puis lancer `~/Sauvegardes-DigitalFootball/sauvegarder.sh`.
2. Après chaque bloc SQL (1 à 5) : relire le fichier, le lancer dans l'éditeur SQL de Supabase, me dire « fait » ; Claude lance alors la vérification en lecture seule.
3. Après le bloc 6 : lancer `supabase_espace_sponsor_etape2_tests.sql`, résultat attendu = « N tests sur N réussis ».
4. Avant le bloc 11 : donner ton « ok » pour une version de test Vercel (caméra impossible sans HTTPS).
5. Avant le bloc 17 : envoyer les textes à ton juriste. L'interrupteur reste éteint tant qu'il n'a pas répondu.
6. Chaque fin de saison : lancer `purger_liens_passages()` (E12).
7. Toute nouvelle colonne modifiable de `sponsors` ou des nouvelles tables : GRANT par colonne dans le même SQL (règle déjà tenue).

## 5. Répartition suggérée (fenêtres de 5 h, barre « 5h » sous 30 % au départ)

Les blocs Opus coûtent le plus cher : au plus deux par fenêtre, sessions courtes.
- Jour 1 : bloc 0 (court), puis bloc 1.
- Jour 2 : blocs 2 et 3 (Opus). Tu exécutes le SQL entre les deux.
- Jour 3 : blocs 4 et 5 (Opus).
- Jour 4 : bloc 6 (Opus, tests) puis bloc 7 (Sonnet, textes juridiques).
- Jours 5 à 7 : blocs 8, 9, 10 (Sonnet, un par session, deux possibles par fenêtre).
- Jours 8 à 10 : blocs 11 (Sonnet high, seul dans sa fenêtre), 12, 13, 14.
- Jour 11 : bloc 17 (test de bout en bout). Blocs 15 et 16 optionnels, après validation.
Rappel : `/clear` et une session neuve par bloc.

---

## 6. Schéma prévu (précisé et figé au bloc 1)

Tables nouvelles, RLS activée, **aucune policy**, `REVOKE ALL` pour `anon`, `public`, `authenticated` : tout passe par des fonctions `SECURITY DEFINER`, `search_path = ''`, `REVOKE ALL FROM public, anon`, `GRANT EXECUTE TO authenticated`, commentaire de marqueur `digital-football:espace-sponsor-etape2`.

| Table | Rôle |
|---|---|
| `sponsor_reglages` | Une ligne : `avantages_actifs boolean default false` (l'interrupteur). Modifiable seulement par toi en SQL. |
| `sponsor_offres_qr` | `sponsor_id` (la fiche), `type_remise` (aucune / pourcentage / montant), `valeur`, `conditions`, `date_debut`, `date_fin`, `statut` (brouillon / publiee / retiree), `reservee_majeurs`, `declaration_non_alcool`, dates de publication et de retrait. Index unique partiel : une offre active par fiche (E1). |
| `avantages_consentements` | `user_id` unique, `actif`, `active_le`, `desactive_le`. |
| `cartes_avantage` | Une carte par adhérent et par club : `user_id`, `club_id`, `code_carte` stable (jamais affiché). |
| `jetons_carte` | Jeton aléatoire court (E8) : `carte_id`, `jeton`, `code_court`, `expire_le`, `utilise_le`. Nettoyés par la fonction qui en crée un nouveau. |
| `sponsor_passages` | `offre_id`, `sponsor_id`, `club_id`, `montant`, `remise_appliquee`, `saisi_par`, `cree_le`, `annule_le`, `annule_par`, `adherent_id` (jamais lisible par un sponsor, effaçable : E12). |
| `sponsor_invitations_vendeurs` | `compte_sponsor_id`, `email`, `jeton`, `statut`, `expire_le`, `cree_par`. |
| `sponsor_membres_compte` (existante) | Le rôle `vendeur` est ajouté à la contrainte de rôle. |
| `comptes_sponsors` (existante) | + `cgu_acceptees_le`. |

Fonctions prévues (noms indicatifs) : `avantages_actifs()` ; offres : `sauver_offre_qr`, `soumettre_offre_qr`, `publier_offre_qr`, `retirer_offre_qr`, `offre_qr_de_fiche` ; adhérent : `activer_avantages`, `desactiver_avantages`, `mes_avantages` (offres publiées de ses clubs + éligibilité âge), `jeton_carte` ; caisse : `verifier_carte`, `valider_passage`, `annuler_passage`, `mes_passages_recents` ; vendeurs : `inviter_vendeur`, `apercu_invitation_vendeur`, `accepter_invitation_vendeur`, `retirer_vendeur`, `lister_vendeurs` ; chiffres : `stats_partenariat` (club et sponsor, seuil de 5), `stats_comparaison_clubs` (sponsor seul), `export_passages_sponsor` ; `purger_liens_passages`.
Règle générale : aucune fonction ne renvoie `adherent_id`, un nom, une photo, `notes`, `acces_token`, `contact_*` du club. Contrôle automatique en fin de script, comme à l'étape 1.

---

## État réel de la production (relevé le 2026-12-11, lecture seule)

- **`sponsor_membres_compte`** : colonnes `id, compte_id, user_id, role, created_at`. `user_id` unique (un utilisateur = un compte, compatible E13). Contrainte `sponsor_membres_compte_role_check` : `role = 'gerant'` seulement. Le bloc 1 doit la **remplacer** (la supprimer puis la recréer avec `gerant` et `vendeur`).
- **`comptes_sponsors`** : id, raison_sociale, siret, secteur, adresse, contact_*, statut, cree_par, created_at, statut_modifie_le. Pas encore de `cgu_acceptees_le` (à ajouter au bloc 1). Secteurs `alcool` et `jeux_argent` déjà présents dans la contrainte.
- **Fonctions de l'étape 1** présentes en prod (marqueur `espace-sponsor-etape1`) : accepter_invitation_sponsor, apercu_invitation_sponsor, confirmer_contrat_sponsor, creer_compte_sponsor, creer_invitation_sponsor, etats_acces_sponsors, fiche_club_sponsor, mes_clubs_sponsor, mon_compte_sponsor, retirer_acces_sponsor, sponsor_compte_actif_id, sponsor_secteur_regle (liste coupée à 12, la suite n'a pas été relevée).
- **Rien de l'étape 2 n'existe** : sponsor_offres_qr, sponsor_reglages, cartes_avantage, sponsor_passages absents. Le bloc 1 peut démarrer proprement.
- **Âge (E4)** : `equipe_joueurs.date_naissance` existe (type date), lié par `joueur_id`. Seulement **71 lignes sur 189** ont une date : environ 60 % des joueurs n'auraient pas de carte (« date inconnue = pas de carte »). Conséquence à connaître : le jour de l'allumage, la majorité des joueurs ne verra rien. Piste hors périmètre : demander la date de naissance au joueur.
- **pg_cron est installé** et 2 tâches tournent déjà (`rappel-fin-forfait-club` à 7 h, `conservation-evaluations` à 3 h 30). **Écart avec E12** : le plan dit « pas de tâche planifiée dans le projet ». On pourrait donc programmer `purger_liens_passages()` une fois par an. À décider (je propose de le laisser manuel jusqu'à ce que tu valides).
- **Espace joueur** : l'écran réellement utilisé est le « Dashboard principal » de `DashboardJoueur.jsx` (à partir de la ligne 3672, branche `isPro` / accueil avec `estAffilieAccueil`). La branche `estAffilie` (ligne 2393, plan fan) est abandonnée et ne sera pas touchée. La carte avantage se montera dans cet accueil, au bloc 8 ou suivant.

---

## 7. Blocs

### Bloc 0 : validation et état réel (toi, puis Sonnet 5.5, effort low)
- Statut : fait (E11 validé tel quel, E12 purge manuelle validée, le 2026-12-11)
- Objectif : tu valides E1 à E15 ; Claude relève l'état réel de la prod en lecture seule.
- Résultat testable : section « État réel » ajoutée à ce plan (colonnes de `sponsor_membres_compte`, contrainte de rôle, présence éventuelle de pg_cron, où est montée la carte dans l'espace joueur).
- Modèle : sonnet · Effort : low · Coût estimé : faible · Pourquoi : lecture et rédaction, aucune décision de sécurité.
- Lancement : `/clear`, `/model sonnet`, `/effort low`, `/bloc 0 PLAN-espace-sponsor-etape2.md`
- Dépend de : étape 1 close.
- Étapes : relire E1 à E15 avec toi ; SELECT sur la prod (contraintes, fonctions de l'étape 1, `equipe_joueurs.date_naissance`, extensions) ; repérer dans `DashboardJoueur.jsx` la branche réellement utilisée (la branche `estAffilie` est abandonnée, ne pas la rouvrir) ; noter les écarts dans ce plan.
- Ce que je teste pour valider : tu as lu E1 à E15 et corrigé ce qui ne va pas.
- Reste à finir : ta validation de E1 à E15 (surtout E11 : masquer aussi le CA sous 5 adhérents ?). · Journal : 2026-12-11, Sonnet 5.5, relevé en lecture seule fait (voir « État réel » ci-dessous), aucune écriture.

### Bloc 1 : SQL schéma, interrupteur, droits (Opus 5.5, effort high)
- Statut : fait (appliqué en prod le 2026-12-11, vérification partie 1 : 12/12 relevée par Kevin)
- Objectif : créer tables, interrupteur, contraintes, droits, sans aucune fonction métier.
- Résultat testable : `supabase_espace_sponsor_etape2_bloc1_schema.sql` appliqué ; vérification partie 1 à true ; interrupteur à `false`.
- Modèle : opus · Effort : high · Coût estimé : élevé · Pourquoi : tables de données personnelles (achats liés à des adhérents), une erreur de droit expose des données de mineurs.
- Lancement : `/clear`, `/model opus`, `/effort high`, `/bloc 1 PLAN-espace-sponsor-etape2.md`
- Dépend de : bloc 0 validé, sauvegarde Supabase faite.
- Étapes : contrôles ARRÊT d'entrée (étape 1 en place, rien du même nom) ; tables, RLS, `REVOKE` ; contrainte de rôle `vendeur` ; colonne `cgu_acceptees_le` avec son GRANT ; une ligne `sponsor_reglages` à `false` ; contrôles finaux, rollback complet en cas d'échec ; fichier `supabase_espace_sponsor_etape2_verification.sql` (partie 1) ; essai local sur Postgres jetable comme à l'étape 1.
- Ce que je teste pour valider : tu lances le fichier, « Success » ; Claude lance la vérification et rapporte N sur N.
- Reste à finir : relancer `sauvegarder.sh` (celle de 18 h 38 le 2026-12-11 est vide, celle de 17 h 57 est complète), exécuter `supabase_espace_sponsor_etape2_bloc1_schema.sql`, puis Claude lance la vérification (12 contrôles attendus). E1 à E10 et E13 à E15 pris tels quels (pas de correction signalée).
- Journal : 2026-12-11, Opus 5.5. Prod relue avant écriture (rien de l'étape 2, contrainte de rôle = gerant seul, 0 membre, pgcrypto dans `extensions`). Écarts au schéma de la section 6 : statut d'offre `soumise` ajouté (pour `soumettre_offre_qr`) ; `sponsor_passages` gagne `compte_sponsor_id` (chiffres par sponsor quand la fiche change de saison) et `saison` (purge E12) ; fiche, offre ou compte supprimés = montants gardés (set null) ; une seule invitation vendeur en attente par e-mail ; `cgu_acceptees_le` sans GRANT car `comptes_sponsors` est fermée à tout accès direct (seule une fonction l'écrira). Essai local Postgres 17 jetable avec droits Supabase par défaut simulés : script OK, second passage ARRÊT, vérification 12/12, 29 essais de contraintes et droits sur 29.

### Bloc 2 : SQL offres, publication, consentement, carte (Opus 5.5, effort high)
- Statut : fait (appliqué en prod le 2026-12-12, vérification parties 1 et 2 : 19/19 relevée par Claude)
- Objectif : tout ce qui précède la caisse.
- Résultat testable : fichier `supabase_espace_sponsor_etape2_bloc2_offres_cartes.sql` appliqué ; vérification partie 2.
- Modèle : opus · Effort : high · Coût estimé : élevé · Pourquoi : règles d'âge, de secteur et de consentement, jeton de carte.
- Lancement : `/clear`, `/model opus`, `/effort high`, `/bloc 2 PLAN-espace-sponsor-etape2.md`
- Dépend de : bloc 1 appliqué.
- Étapes : `avantages_actifs()` ; offres (E1, E6, E7, CGU E15) ; publication et retrait par le club (droit d'édition sur l'écran Sponsors, verrou outil comme à l'étape 1) ; `activer_avantages` / `desactiver_avantages` ; `mes_avantages` (offres publiées des clubs du joueur, éligibilité calculée côté base : 15 ans, 18 ans, date inconnue) ; `jeton_carte` (E8) ; codes d'erreur en français dans `detail` ; essai local.
- Ce que je teste pour valider : tu lances le fichier ; vérification parties 1 et 2 à true.
- Reste à finir : ta validation des écarts 1 à 3 ci-dessous (correction des liens club, liste de testeurs, offres préparables interrupteur éteint). Remplir `testeurs` au moment des tests réels (bloc 8 ou 10), le vider avant l'allumage (bloc 17).
- Journal : 2026-12-11, Opus 5.5. Fonctions pour l'appli (12) : `avantages_actifs`, `accepter_cgu_sponsor`, `offre_qr_de_fiche`, `sauver_offre_qr`, `soumettre_offre_qr`, `offres_qr_club`, `publier_offre_qr`, `retirer_offre_qr`, `activer_avantages`, `desactiver_avantages`, `mes_avantages`, `jeton_carte`. Fonctions internes (6, aucun droit pour l'appli) : `avantages_aujourdhui`, `avantages_ouverts_pour`, `avantages_tranche_age`, `avantages_clubs_de`, `offre_qr_en_vigueur` (resservira au bloc 3), `offre_qr_verifier_regles`. Écarts et décisions :
  1. **Correction du bloc 1** : `cartes_avantage.club_id` et `sponsor_passages.club_id` pointaient vers la table `clubs`, une ancienne table (1 ligne, aucun vrai club). Les clubs de l'appli sont des profils (`sponsors.club_id` → `profiles`). Liens refaits vers `profiles(id)` dans ce script (tables vides, contrôlé à l'entrée). Cause : la maquette locale du bloc 1 était trop simple ; celle du bloc 2 reprend les vraies définitions de la prod.
  2. **Liste de testeurs** : `sponsor_reglages.testeurs` (vide, 20 au plus). Les comptes listés voient la fonction ouverte pendant que l'interrupteur reste éteint pour tous ; sans ça, les blocs 8 à 11 ne pourraient pas être testés en prod sans tout allumer. Ajout par toi en SQL au bloc 8 ou 10 : `update public.sponsor_reglages set testeurs = array['id1','id2']::uuid[];` (les identifiants des comptes de test). À vider avant l'allumage (bloc 17).
  3. **Interrupteur** : il bloque tout ce qui touche un adhérent (activation, carte, QR, et au bloc 3 le scan). Les offres (sponsor et club) peuvent se préparer et se publier éteint : aucun joueur ne les voit. Conséquence pour le bloc 9 : « bloc masqué si l'interrupteur est éteint » n'est plus utile, le club peut relire et publier à l'avance.
  4. Âge (E4) confirmé sur `equipe_joueurs` : `profiles.date_naissance` existe mais est vide pour les 43 joueurs affiliés et modifiable par le joueur lui-même, donc non retenue. Date future ou de plus de 100 ans = inconnue.
  5. Clubs d'un joueur : affiliation acceptée chez un éducateur accepté dans le club (même règle que `secu_joueur_affilie`). 0 joueur dans deux clubs aujourd'hui, mais une carte par club est prévue.
  6. Le **gérant peut aussi retirer** son offre (pour couper une remise tout de suite) ; le club aussi, sans verrou d'outil. Publier exige l'outil Finances, comme l'étape 1.
  7. Offre réservée aux majeurs : invisible pour un 15-17 ans (pas seulement grisée). Désactiver efface les cartes et tous les QR (rien à garder). Au plus 3 QR vivants par carte ; les QR expirés de tous sont effacés à chaque nouveau QR. Code court sans I, O, 0, 1.
  8. Dates d'offre jugées à l'heure de Paris. Renvoyer à l'identique une offre publiée ne la dépublie pas.
  - Essais : base locale Postgres 17 jetable avec les vraies définitions de `sponsors_peut_acceder`, `outil_ferme`, `sponsor_compte_actif_id` et les droits Supabase par défaut : bloc 1 puis bloc 2 OK, second passage ARRÊT, **99 essais sur 99** (âges 14/15 pile/16/20/inconnu, alcool, jeux, CGU, vendeur, lecture seule, autre club, outil fermé, contrat terminé, compte refusé, E1, QR, désactivation, anon, tables fermées), vérification 19/19.

### Bloc 3 : SQL caisse (Opus 5.5, effort high)
- Statut : fait (appliqué en prod le 2026-12-16, vérification parties 1 à 3 : 24/24 relevée par Claude)
- Objectif : `verifier_carte`, `valider_passage`, `annuler_passage`, `mes_passages_recents`.
- Résultat testable : fichier `supabase_espace_sponsor_etape2_bloc3_caisse.sql` appliqué ; vérification partie 3.
- Modèle : opus · Effort : high · Coût estimé : élevé · Pourquoi : c'est la fonction qui produit le chiffre d'affaires et la seule qui touche l'identité d'un adhérent ; un défaut ici fausse tout ou expose des données.
- Lancement : `/clear`, `/model opus`, `/effort high`, `/bloc 3 PLAN-espace-sponsor-etape2.md`
- Dépend de : bloc 2 appliqué.
- Étapes : contrôles E9 dans l'ordre ; verrou de ligne sur le jeton (pas de double validation, deux caisses en même temps) ; montant borné (strictement positif, plafond de sécurité contre la faute de frappe, valeur à fixer avec toi) ; remise calculée côté base ; réponse sans identité ; annulation E3 ; vendeur limité à ses propres achats récents ; essai local.
- Ce que je teste pour valider : tu lances le fichier ; vérification parties 1 à 3 à true.
- Reste à finir : sauvegarde (`sauvegarder.sh`), exécution de `supabase_espace_sponsor_etape2_bloc3_caisse.sql` dans l'éditeur SQL, puis Claude lance `supabase_espace_sponsor_etape2_verification.sql` (24 contrôles attendus). Avant l'appli (2026-12-16, lecture seule) : 19/19 sur les parties 1 et 2, partie 3 à false comme prévu.
- Journal : 2026-12-16, Opus 5.5. Décisions de Kevin : montant saisi = **ticket avant remise** (la base calcule remise et reste à payer) ; **confirmation au-dessus de 500 €, refus au-dessus de 10 000 €**. Fonctions pour l'appli (4) : `verifier_carte(code)`, `valider_passage(code, montant, confirmer)`, `annuler_passage(achat)`, `mes_passages_recents()` ; interne (1) : `caisse_analyser`. Écarts et décisions :
  1. **Ajout au schéma** : `jetons_carte.passage_id`. Si le même vendeur renvoie le même QR avec le même montant (réseau coupé, double appui), l'achat déjà fait est renvoyé (`deja_enregistre`) au lieu d'un refus qui pousserait à refaire un QR et à compter deux fois.
  2. Réponses en caisse : `valide`, `code_illisible`, `qr_expire` (expiré ou déjà servi), `carte_non_valable` (tout motif lié à l'adhérent, y compris âge et offre réservée aux majeurs, sans détail), `pas_d_offre` (club non nommé). Le message français est fourni par la base.
  3. Le code accepte le QR complet (64 caractères) ou le code court, en minuscules, avec espaces ou tirets.
  4. Interrupteur éteint : vendeur **et** adhérent doivent être testeurs pour scanner. L'annulation et la liste restent possibles éteint (corriger une erreur).
  5. On ne peut pas scanner sa propre carte. Un adhérent qui a quitté le club, retiré son consentement ou n'a plus 15 ans connus : refus.
  6. Liste des achats : vendeur = les siens des 24 h ; gérant = tout le compte sur 7 jours (200 lignes au plus) ; jamais de total, jamais d'identité.
  7. Plusieurs fiches du même compte pour le même club (deux saisons) : l'offre en vigueur la plus récente s'applique.
  - Essais : base locale Postgres 17 jetable reconstruite avec les vraies définitions de la prod (`sponsors_peut_acceder`, `outil_ferme`, `sponsor_secteur_regle`, `sponsor_compte_actif_id`) et les droits Supabase par défaut : blocs 1, 2, 3 OK, second passage du bloc 3 ARRÊT, **70 essais sur 70** (montants, confirmation, 64 caractères, expiré, déjà utilisé, second envoi, 14/16/20 ans/inconnu, majeurs, propre carte, club sans offre, offre retirée/future, contrat fini, quitte le club, consentement retiré, testeurs, annulation 24 h et droits, listes vendeur/gérant, anon, tables fermées), **deux caisses simultanées sur le même QR : la seconde attend puis reçoit « QR expiré », un seul achat**. Vérification locale 24/24 (hors interrupteur allumé par les essais).
  - Pour le bloc 11 (écran caisse) : sur `MONTANT_A_CONFIRMER`, afficher le montant et rappeler `valider_passage` avec `p_confirmer = true` ; le QR n'est consommé qu'à l'achat enregistré.

### Bloc 4 : SQL vendeurs (Opus 5.5, effort medium)
- Statut : fait (appliqué en prod le 2026-12-16, vérification parties 1 à 4 : 29/29 relevée par Claude au début du bloc 5)
- Objectif : invitation, acceptation, retrait, liste des vendeurs.
- Résultat testable : `supabase_espace_sponsor_etape2_bloc4_vendeurs.sql` appliqué ; vérification partie 4.
- Modèle : opus · Effort : medium · Coût estimé : moyen · Pourquoi : droits d'accès sur la caisse ; la mécanique copie l'étape 1, donc effort medium.
- Lancement : `/clear`, `/model opus`, `/effort medium`, `/bloc 4 PLAN-espace-sponsor-etape2.md`
- Dépend de : bloc 3 appliqué.
- Étapes : fonctions E13 ; `mon_compte_sponsor` renvoie déjà le rôle (à vérifier) ; un vendeur sans compte actif ne scanne rien ; essai local.
- Ce que je teste pour valider : tu lances ; vérification partie 4.
- Reste à finir : sauvegarde (`sauvegarder.sh`), exécution de `supabase_espace_sponsor_etape2_bloc4_vendeurs.sql` dans l'éditeur SQL, puis Claude lance `supabase_espace_sponsor_etape2_verification.sql` (29 contrôles attendus). Si la CLI refuse (« Access token not provided ») : `supabase login` d'abord. Bloc 5 : les chiffres seront réservés au gérant (utiliser `sponsor_compte_gerant_id()`, pas `sponsor_compte_actif_id()`). Bloc 12 : inscription vendeur = compte `plan: 'sponsor'` **sans** `entreprise_sponsor` dans les métadonnées, avec l'adresse invitée ; l'écran sponsor doit envoyer un vendeur vers la caisse et ne pas lui proposer « créer mon entreprise ».
- Journal : 2026-12-16, Opus 5.5. Bloc 3 vérifié en prod avant de commencer : 24/24. Fonctions pour l'appli (6) : `inviter_vendeur(email)`, `apercu_invitation_vendeur(jeton)`, `accepter_invitation_vendeur(jeton)`, `annuler_invitation_vendeur(invitation)`, `retirer_vendeur(membre)`, `lister_vendeurs()` ; interne (1) : `sponsor_compte_gerant_id()`. Écarts et décisions :
  1. **Faille trouvée dans l'étape 1** : `mes_clubs_sponsor`, `fiche_club_sponsor`, `confirmer_contrat_sponsor` et `accepter_invitation_sponsor` acceptaient tout membre du compte. Un vendeur aurait vu contrats, versements et documents (contraire à E2). Elles sont désormais réservées au gérant ; seules les lignes du rôle changent (empreinte de la prod contrôlée à l'entrée, écart vérifié ligne à ligne en local). `mon_compte_sponsor` masque SIRET, adresse et contacts au vendeur. Sans effet aujourd'hui : 0 membre en prod.
  2. **Lien lié à l'adresse e-mail** saisie par le gérant : il ne s'accepte qu'avec un compte de type sponsor ouvert avec cette adresse, confirmée. Un lien transféré (groupe WhatsApp) ne donne pas la caisse. L'aperçu dit seulement si l'adresse correspond, sans la montrer.
  3. **20 vendeurs et invitations en cours** au plus par compte (une invitation expirée ne compte plus). Réinviter une adresse annule son lien précédent.
  4. Un gérant ne peut pas devenir vendeur ailleurs, ni un vendeur appartenir à deux commerces (table déjà unique par utilisateur). Le gérant ne peut pas être retiré.
  5. Retrait = suppression de l'appartenance : plus de scan aussitôt ; les achats saisis restent. Un vendeur retiré peut être réinvité.
  6. Compte sponsor non actif : le gérant ne gère plus ses vendeurs, les vendeurs ne scannent plus.
  7. Pas de fonction « quitter » pour le vendeur : c'est le gérant qui retire.
  - Essais : base locale Postgres 17 jetable avec les 5 fonctions de l'étape 1 copiées de la prod (empreintes identiques), blocs 1 à 4 OK, second passage du bloc 4 ARRÊT, **87 essais sur 87** (droits par profil, adresse invalide, réinvitation, aperçu, lien transféré, compte joueur, adresse non confirmée, gérant d'un autre compte, lien expiré/annulé/utilisé, compte inactif, second appel, étape 1 côté vendeur et côté gérant, caisse du vendeur, retrait immédiat, limite de 20, anon, table fermée). Vérification locale 29/29.

### Bloc 5 : SQL chiffres, export, purge (Opus 5.5, effort high)
- Statut : fait et EN PROD (vérifié 34/34 le 2026-12-16, résultat collé par Kevin)
- Objectif : `stats_partenariat`, `stats_comparaison_clubs`, `export_passages_sponsor`, `purger_liens_passages`.
- Résultat testable : `supabase_espace_sponsor_etape2_bloc5_chiffres.sql` appliqué ; vérification partie 5.
- Modèle : opus · Effort : high · Coût estimé : moyen · Pourquoi : le seuil de 5 doit résister (un adhérent seul ne doit pas pouvoir être déduit, y compris par différence entre deux périodes proches).
- Lancement : `/clear`, `/model opus`, `/effort high`, `/bloc 5 PLAN-espace-sponsor-etape2.md`
- Dépend de : bloc 3 appliqué.
- Étapes : indicateurs du brief (CA, remises, passages, adhérents, panier moyen, ROI, contreparties livrées) ; périodes E10 ; seuil E11 ; mêmes chiffres pour le club (droit lecture) et le sponsor ; comparaison réservée au sponsor ; export sans identité ; purge E12 ; essai local avec jeux de données.
- Ce que je teste pour valider : tu lances ; vérification partie 5.
- Reste à finir : ta validation des décisions 1 à 4 ci-dessous ; sauvegarde (`sauvegarder.sh`), exécution de `supabase_espace_sponsor_etape2_bloc5_chiffres.sql` dans l'éditeur SQL, puis Claude lance `supabase_espace_sponsor_etape2_verification.sql` (34 contrôles attendus). Bloc 13/14 (écrans) : appeler `export_passages_partenariat` (et non `export_passages_sponsor`) ; à l'écriture du CSV, neutraliser les cellules qui commencent par `=`, `+`, `-`, `@` (noms de club et d'entreprise saisis par des utilisateurs) ; afficher « entre X et X+4 » à partir de `adherents_au_moins`, « moins de 5 » sinon, et une mention « achats anciens sans adhérent » si `adherents_partiel`. Bloc 17 : rappel purge = `select * from public.purger_liens_passages();` (simulation, ne change rien) puis, seulement après avoir lu le nombre, `select * from public.purger_liens_passages(false);`.
- Journal : 2026-12-16, Opus 5.5. Bloc 4 vérifié en prod avant de commencer : 29/29. Fonctions pour l'appli (3) : `stats_partenariat(fiche, periode, debut, fin)`, `stats_comparaison_clubs(periode, debut, fin)`, `export_passages_partenariat(fiche, periode, debut, fin)` ; internes (2) : `stats_bornes`, `stats_fiche_acces` ; réservée à l'éditeur SQL (1) : `purger_liens_passages(simulation)`. Aucune table modifiée. Décisions (à valider) :
  1. **Adhérents par tranche de 5** : jamais un nombre exact. « Moins de 5 », sinon « entre 5 et 9 », « entre 10 et 14 »… Raison : avec des dates libres et « 30 jours » qui glisse chaque jour, un nombre exact permettrait de voir, jour après jour, qu'un nouvel adhérent est passé tel jour pour tel montant. Avec la tranche, le chiffre ne bouge qu'au passage d'une tranche, sans dire qui. Pas de nombre d'adhérents par mois, ni dans la comparaison, ni dans l'export. Limite assumée (E11) : CA et passages restent affichés sous 5.
  2. **Chiffres d'un partenariat = tous les achats de ce sponsor dans ce club**, toutes saisons confondues, sur la période choisie. Le ROI se rapporte au montant du contrat de la fiche ouverte (sur « 30 jours », il paraît donc petit : c'est normal, il a du sens sur « saison » ou « contrat »).
  3. **Côté club : droit de lecture sur l'écran Sponsors suffit** (même règle que `offres_qr_club`), sans verrou d'outil Finances. Vendeur : rien.
  4. **Export : une ligne par achat** avec jour et heure (heure de Paris), montant, remise, encaissé, annulé, offre. Mêmes lignes pour le club et le gérant, 20 000 au plus. Ni adhérent, ni vendeur.
  5. Périodes calculées par la base (`30j`, `6m`, `12m`, `saison`, `contrat`, `libre`), dates de Paris : club et sponsor ont exactement les mêmes chiffres. 10 ans au plus ; une date de fin future est ramenée à aujourd'hui. « Contrat » = de la signature (sinon 1er juillet de la saison de la fiche, sinon jour de création) à la fin du contrat ou à aujourd'hui. La comparaison refuse « contrat » (chaque club a le sien).
  6. Comparaison : une ligne par club, fiche de la saison en cours sinon la plus récente (même choix que `mes_clubs_sponsor`), triée par CA.
  7. Purge E12 : efface le lien achat-adhérent des achats d'avant le 1er juillet de la saison précédente, et les QR reliés à ces achats (le QR relie aussi l'achat à la carte). **Simulation par défaut** : sans argument, elle compte et ne touche à rien. Sans SECURITY DEFINER, aucun droit pour l'appli.
  8. Renommage : `export_passages_sponsor` devient `export_passages_partenariat` (le club exporte aussi). Audience des encarts : étape 3, comme prévu (E10).
  - Essais : base locale Postgres 17 jetable (maquette du bloc 4), blocs 1 à 5 OK, second passage du bloc 5 ARRÊT, vérification locale 34/34, **83 essais sur 83** (droits : vendeur, autre sponsor, autre club, staff avec et sans droit, marketing par défaut, joueur, fiche inconnue, compte refusé, anon, fonctions internes ; club et gérant identiques ; 30j, 6m, 12m, saison, contrat, contrat terminé, sans signature, pas commencé ; annulés hors chiffres ; ancienne fiche du même sponsor comprise, autre sponsor exclu ; achat à 0 h 30 heure de Paris compté le bon jour ; 9 périodes refusées ; 322 périodes glissantes jamais en dessous d'une tranche de 5 ; comparaison ; export ; purge simulée, réelle, relancée). Contre-essai : une version qui compte les adhérents exactement est bloquée par le script (ARRÊT) et fait échouer 4 essais.

### Bloc 6 : tests SQL, vérification, annulation (Opus 5.5, effort medium)
- Statut : fait côté fichiers (2026-12-16) ; bloc 5 en prod (34/34 le 2026-12-16) ; fichier de tests à lancer par Kevin
- Objectif : prouver les règles.
- Résultat testable : `supabase_espace_sponsor_etape2_tests.sql` : « N tests sur N réussis » ; `..._verification.sql` complet ; `..._ANNULATION_NE_PAS_EXECUTER.sql` verrouillé.
- Modèle : opus · Effort : medium · Coût estimé : moyen · Pourquoi : même méthode que l'étape 1 (blocs terminés par une erreur volontaire, rien ne reste).
- Lancement : `/clear`, `/model opus`, `/effort medium`, `/bloc 6 PLAN-espace-sponsor-etape2.md`
- Dépend de : blocs 1 à 5 appliqués.
- Étapes : tests minimum : interrupteur éteint = tout refusé ; moins de 15 ans, date inconnue, majeurs ; consentement retiré ; jeton expiré, rejoué, de la carte d'un autre club ; offre non publiée, hors dates, contrat terminé ; sponsor A ne voit rien de B ; vendeur sans accès aux contrats ; `anon` ne peut rien exécuter ; seuil de 5 ; aucun champ d'identité renvoyé ; annulation 24 h et au-delà ; jeux d'argent refusés ; clôture manuelle simulée (date de fin dépassée) coupe le scan.
- Ce que je teste pour valider : tu lances le fichier de tests, tout est vert, rien ne reste en base.
- Reste à finir, dans l'ordre : 1) `sauvegarder.sh` ; 2) exécuter `supabase_espace_sponsor_etape2_bloc5_chiffres.sql` (relevé en prod le 2026-12-16 juste après ta réponse « exécuté » : fonctions du bloc 5 absentes, vérification 29/34, parties 1 à 4 vertes) ; 3) Claude lance `supabase_espace_sponsor_etape2_verification.sql` (34 attendus) ; 4) tu lances `supabase_espace_sponsor_etape2_tests.sql` dans l'éditeur SQL : dernière ligne attendue « TOTAL · true · 16 tests sur 16 réussis » ; 5) Claude relance la vérification (toujours 34/34, interrupteur éteint). Si la CLI Supabase reste muette : une fenêtre macOS « trousseau » attend un clic (« Toujours autoriser »). Le fichier d'annulation ne se lance pas.
- Journal : 2026-12-16, Opus 5.5. Trois fichiers :
  1. `supabase_espace_sponsor_etape2_tests.sql` : 15 tests + contrôle final R00, **198 contrôles**, chaque test annulé par l'erreur volontaire FIN_TEST (méthode de l'étape 1). Figurants relevés en prod (lecture seule) : club de test, second club de test (« asclubtest »), joueur de test (adhérent), éducateur de test du club (gérant A), second éducateur de test (vendeur A ou gérant B). Le test les rattache, leur donne un âge, allume l'interrupteur, puis tout est annulé ; R00 compare 13 empreintes avant/après (interrupteur, offres, cartes, QR, achats, comptes, fiches, membres, invitations, liens et effectif de l'adhérent, plans). Couvre la liste minimale du bloc, plus : 15 ans pile, date future, âge et consentement relus au scan, code court en minuscules avec tiret, second envoi identique (achat renvoyé, pas recompté), QR rejoué avec un autre montant, propre carte, CGU absentes, compte non actif, retrait d'offre immédiat, lien vendeur transféré refusé, retrait vendeur immédiat, montants (bornes, 500 €, remise en € plafonnée au ticket), parcours d'offre et E1, purge simulée puis réelle. Aucune donnée ni e-mail réel ne sort : l'invitation vendeur ne fait qu'écrire une ligne annulée.
  2. `supabase_espace_sponsor_etape2_ANNULATION_NE_PAS_EXECUTER.sql` : verrouillé (s'arrête dès la 1re ligne). Ouvert, il retire les 36 fonctions et les 7 tables de l'étape 2, la colonne CGU, remet la contrainte de rôle « gerant » et le texte d'origine des 5 fonctions de l'étape 1 retouchées au bloc 4 (empreintes contrôlées avant et après). Il refuse s'il reste un vendeur ou si l'une de ces 5 fonctions a changé depuis le bloc 4. L'étape 1 reste en place.
  3. `supabase_espace_sponsor_etape2_verification.sql` : déjà complet (34 contrôles, parties 1 à 5) ; le bloc 6 ne crée aucun objet en base, rien à ajouter.
  - Essais : base locale Postgres 17 jetable (maquette du bloc 5 + les 5 figurants avec leurs vrais identifiants et la vraie structure de `affiliations`, `club_educateurs`, `equipe_joueurs`) : tests **16 sur 16**, deux fois de suite dans la même session. **Contre-essais** (faille introduite volontairement, puis annulée) : anon autorisé, annulation à 48 h, âge non relu au scan, jeux d'argent en vigueur, renvoi accepté pour un autre montant, consentement non relu au scan, contrat terminé ignoré, vendeur voyant tout le compte, ligne oubliée en base : **9 sur 9 détectées**. Le contre-essai « consentement » avait d'abord échappé aux tests (la désactivation efface déjà la carte) : contrôle T03.12 ajouté. Annulation : verrouillée = rien ne bouge (34/34 ensuite) ; ouverte avec un vendeur = refus ; ouverte sans vendeur = état d'avant l'étape 2, puis les blocs 1 à 5 se réappliquent proprement (34/34) ; relancée = ARRÊT.

### Bloc 7 : politique de confidentialité et CGU sponsor (Sonnet 5.5, effort medium)
- Statut : fait côté code (2026-12-16) ; relecture juridique à faire par Kevin
- Objectif : écrire les textes du brief dans l'app, prêts pour ton juriste.
- Résultat testable : `/politique-confidentialite` montre les cinq sections complétées et la date mise à jour ; page CGU sponsor ; acceptation par le gérant avant la première offre.
- Modèle : sonnet · Effort : medium · Coût estimé : faible · Pourquoi : rédaction à partir de textes déjà proposés dans le brief ; aucun chiffre ni article inventé.
- Lancement : `/clear`, `/model sonnet`, `/effort medium`, `/bloc 7 PLAN-espace-sponsor-etape2.md`
- Dépend de : décisions E5, E12, E15.
- Étapes : sauvegarde de `PolitiqueConfidentialite.jsx` ; reprendre les cinq textes du brief en alignant la durée de conservation sur E12 et la limite de 15 ans sur la décision ci-dessus ; page CGU et case d'acceptation (`cgu_acceptees_le`) ; texte sans tiret long, vouvoiement ; liste « à vérifier par le juriste » dans le compte rendu.
- Ce que je teste pour valider : tu lis les pages à voix haute ; tu les envoies à ton juriste.
- Reste à finir : relecture juridique (liste ci-dessous) ; mention dans le registre des traitements (hors app, à faire par Kevin) ; la case d'acceptation est écrite mais montée au bloc 8 (avec le formulaire d'offre) ; pas de nouvelle acceptation demandée si les CGU sponsor changent (une seule date `cgu_acceptees_le`, pas de version) ; propositions faites à l'écran, pas encore poussées en production.
- Journal : 2026-12-16, Sonnet 5.5. Écart : la politique est à `/confidentialite` (le plan écrivait `/politique-confidentialite`). Sauvegardes dans `backups/espace-sponsor-etape2-20261216/` (`*.avant-bloc7.*`).
  - `PolitiqueConfidentialite.jsx` : date « décembre 2026 » ; sections 2, 3, 4, 5, 7 et 8 complétées (avantages partenaires, comptes sponsors, consentement, sponsors et commerçant comme destinataires, durée, 15 ans). Alignement sur ce que fait la base : nombre d'adhérents « moins de 5 » puis tranches de 5 (pas « jamais en dessous de 5 » comme le brief), purge au début de la saison suivante lancée par Digital Football (E12), 15 ans et plus sans accord parental (décision du 2026-12-11, donc le texte du brief sur l'accord parental pour les moins de 15 ans n'est pas repris), date de naissance venant du club, date d'accord et de retrait conservées.
  - `CGUSponsor.jsx` (route `/cgu-sponsor`, ajoutée dans `App.jsx`) : 10 sections, vouvoiement, sans tiret long.
  - `AcceptationCgu.jsx` : case + bouton, appelle `accepter_cgu_sponsor()` (déjà en prod, gérant seul, première date gardée), erreurs traduites ; à monter au bloc 8.
  - Vérifications : build OK, ESLint sans erreur sur les 3 fichiers, pages ouvertes en navigateur (rendu correct à 800 px ; la capture à 390 px est coupée à l'identique sur l'ancienne page `/cgu`, donc limite de l'outil de capture, pas un défaut).
  - **À faire relire par le juriste** : (1) base légale « consentement » pour les avantages partenaires et seuil de 15 ans sans accord parental ; (2) publication de chiffre d'affaires et nombre d'achats même sous 5 adhérents (E11, seuls les adhérents sont masqués) : un seul adhérent actif = ses achats visibles en total ; (3) durée « fin de la saison suivante », la purge étant manuelle (rappel au bloc 17) ; (4) alcool : « l'offre ne porte pas sur de l'alcool », réservée aux majeurs, et article L. 3323-2 jamais cité dans les textes ; (5) jeux d'argent : refus des offres en caisse ; tabac refusé ; (6) CGU sponsor : engagements d'identification interdite, annulation 24 h, suspension, mention « aucune commission à ce jour » (engagement d'information avant changement), montants déclaratifs sans valeur de preuve comptable ; (7) effacement à la demande des achats déjà liés au compte après désactivation, traité à la main par `CONTACT_EMAIL` ; (8) conservation du compte sponsor et des vendeurs à la fermeture (texte général 30 jours, non précisé) ; (9) mention au registre des traitements.

### Bloc 8 : offre QR dans l'espace sponsor (Sonnet 5.5, effort medium)
- Statut : fait côté code (2026-12-16) ; test réel à faire par Kevin
- Objectif : le sponsor crée et soumet son offre depuis la fiche club.
- Résultat testable : sur `/sponsor?fiche=ID`, bloc « Offre QR » : formulaire (type de remise, valeur, conditions, dates, case majeurs forcée selon le secteur, case alcool), états brouillon / à relire / publiée / retirée ; secteur jeux : message clair.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen · Pourquoi : écran de formulaire sur fonctions déjà prêtes.
- Lancement : `/clear`, `/model sonnet`, `/effort medium`, `/bloc 8 PLAN-espace-sponsor-etape2.md`
- Dépend de : blocs 2 et 7 ; étape 1 poussée pour le test réel.
- Étapes : sauvegarde de `FicheClubSponsor.jsx` ; composant `OffreQr.jsx` dans `src/components/espaceSponsor/` ; traduction des codes d'erreur dans `secteursSponsor.js` ; CGU avant la première offre ; emplacement « Bientôt » de la fiche remplacé.
- Ce que je teste pour valider : créer une offre sur le sponsor de test, la voir en brouillon.
- Reste à finir : test réel avec le compte gérant de test (étape 1 pas encore poussée, donc rien à tester en ligne ; en local avec `npm run dev` si connexion à la prod voulue) ; vérifier à l'écran à 390 px ; l'écran n'enregistre rien dans la boutique réelle (aucun email envoyé par ces fonctions).
- Journal : 2026-12-16, Sonnet 5.5. Sauvegardes dans `backups/espace-sponsor-etape2-20261216/` (`*.avant-bloc8.*`).
  - `OffreQr.jsx` (nouveau) : appelle `offre_qr_de_fiche` (masqué si aucune ligne = vendeur ou fiche non rattachée), `sauver_offre_qr`, `soumettre_offre_qr`, `retirer_offre_qr` (confirmation en deux temps). Cas : jeux d'argent = message clair, pas de formulaire ; CGU non acceptées = `AcceptationCgu` à la place du formulaire ; alcool = case majeurs cochée et verrouillée + case « ne porte pas sur de l'alcool » obligatoire (bouton bloqué) ; contrat terminé = pas de nouvelle offre ; offre retirée = nouveau formulaire. Modifier une offre publiée la repasse en brouillon (texte explicatif à l'écran).
  - `FicheClubSponsor.jsx` : l'emplacement « QR codes et offres, Bientôt » est remplacé par `<OffreQr />` ; « Chiffres et retombées » reste.
  - `secteursSponsor.js` : 14 codes d'erreur de l'offre traduits.
  - Vérifications : ESLint sans erreur sur les 3 fichiers, `vite build` OK. Pas de test à l'écran : aucun compte gérant de test connecté dans cette session et fonctions non relues en prod (la CLI Supabase n'a pas répondu en 60 s, probable fenêtre « trousseau » macOS).


### Bloc 9 : le club relit et publie (Sonnet 5.5, effort medium)
- Statut : fait côté code (2026-12-16) ; test réel à faire par Kevin
- Objectif : publication et retrait depuis l'écran Sponsors.
- Résultat testable : sur la fiche sponsor de `GestionSponsors.jsx`, bloc « Offre QR du sponsor » : lecture de l'offre, boutons « Publier » et « Retirer » avec confirmation ; invisible en lecture seule.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen · Pourquoi : un bloc d'écran dans un fichier existant et sensible (déjà modifié à l'étape 1).
- Lancement : `/clear`, `/model sonnet`, `/effort medium`, `/bloc 9 PLAN-espace-sponsor-etape2.md`
- Dépend de : bloc 8.
- Étapes : sauvegarde de `GestionSponsors.jsx` ; un seul appel de lecture par chargement ; bloc masqué si l'interrupteur est éteint ou si la lecture est refusée ; rien d'autre dans le fichier ne change.
- Ce que je teste pour valider : publier l'offre de test, puis la retirer.
- Reste à finir : test réel (offre de test soumise par le sponsor de test, puis Publier et Retirer sur l'écran Sponsors du club) ; contrôle à 390 px.
- Journal : 2026-12-16, Sonnet 5.5. Sauvegarde `backups/espace-sponsor-etape2-20261216/GestionSponsors.avant-bloc9.jsx`. Nouveau composant `src/components/sponsors/OffreQrClub.jsx` (lecture de l'offre : remise, conditions, dates, majeurs, déclaration alcool, statut ; boutons Publier si offre soumise et droit de publier, Retirer si pas déjà retirée, chacun avec confirmation). `GestionSponsors.jsx` : un seul appel `offres_qr_club` par chargement (comme `etats_acces_sponsors`), 4 petites insertions, rien d'autre ne change. Bloc masqué en lecture seule, sans offre sur la fiche, ou si la lecture est refusée. Écart avec le plan : pas de masquage « interrupteur éteint », devenu inutile (décision 3 du bloc 2 : le club prépare et publie à l'avance). Un membre sans droit d'édition ou sans outil Finances voit l'offre mais pas le bouton Publier (explication affichée). Vérifications : `vite build` OK ; ESLint : 5 alertes, toutes déjà présentes avant (même nombre sur la sauvegarde), aucune nouvelle. Pas de test à l'écran (aucun compte club connecté dans cette session).

### Bloc 10 : l'adhérent active et voit sa carte (Sonnet 5.5, effort medium)
- Statut : fait côté code (2026-12-16) ; test réel à faire par Kevin
- Objectif : section « Avantages partenaires » dans l'espace joueur.
- Résultat testable : offres publiées de son club ; case « Activer » avec texte clair et lien vers la politique ; carte avec QR (`qrcode.react`) renouvelé seul toutes les ~2 minutes et code court en dessous ; messages distincts : « réservé à partir de 15 ans », « date de naissance manquante, voyez votre éducateur », « fonction pas encore ouverte ».
- Modèle : sonnet · Effort : medium · Coût estimé : moyen · Pourquoi : `DashboardJoueur.jsx` fait près de 6000 lignes : l'ajout se fait dans un composant à part, monté en un point.
- Lancement : `/clear`, `/model sonnet`, `/effort medium`, `/bloc 10 PLAN-espace-sponsor-etape2.md`
- Dépend de : bloc 2.
- Étapes : composant `src/components/avantages/CarteAvantage.jsx` ; montage dans la branche vraiment utilisée (relevée au bloc 0) ; sauvegarde du dashboard ; nettoyage du minuteur au démontage ; aucun emoji (règle du projet).
- Ce que je teste pour valider : avec le joueur de test, activer, voir le QR changer, désactiver.
- Reste à finir : test réel (le joueur de test doit avoir une date de naissance de 15 ans ou plus dans `equipe_joueurs`, être dans la liste `sponsor_reglages.testeurs`, et son club doit avoir une offre publiée ; sans offre publiée la carte s'affiche quand même avec « Aucune offre en cours ») ; contrôle à 390 px ; QR lu par une vraie caméra au bloc 11.
- Journal : 2026-12-16, Sonnet 5.5. Sauvegarde `backups/espace-sponsor-etape2-20261216/DashboardJoueur.avant-bloc10.jsx`. Nouveau composant `src/components/avantages/CarteAvantage.jsx` (un appel `mes_avantages`, puis `activer_avantages`, `desactiver_avantages`, `jeton_carte` ; QR de `qrcode.react` renouvelé toutes les 2 minutes et au retour sur l'onglet, minuteur nettoyé au démontage ; code court en dessous ; case de consentement avec lien vers `/confidentialite` ; choix du club si plusieurs). `DashboardJoueur.jsx` : 2 lignes (import + montage dans l'accueil, juste avant « Saisir un match »), masqué en vue parent ou lecture seule. Écart avec le plan : l'état `fonction_fermee` (et `sans_club`) n'affiche rien du tout au lieu de « pas encore ouvert », pour qu'aucun joueur ne voie une section vide avant l'allumage ; les messages « 15 ans » et « date manquante » restent affichés. Vérifications : `vite build` OK, ESLint sans alerte sur le nouveau fichier ; pas de test à l'écran (aucun compte joueur de test connecté dans cette session).

### Bloc 11 : mode caisse et scanner (Sonnet 5.5, effort high)
- Statut : fait côté code (2026-12-16) ; essai sur iPhone et Android à faire par Kevin sur une version de test Vercel (pas encore déployée)
- Objectif : écran `/caisse` utilisable sur téléphone par le gérant et le vendeur.
- Résultat testable : scan de la carte (jsQR) ou saisie du code court, écran « valide, club X, remise Y » ou « carte non valable », saisie du montant, validation, liste des achats récents avec annulation (E3), aucun nom affiché.
- Modèle : sonnet · Effort : high · Coût estimé : élevé · Pourquoi : caméra, permissions, iPhone et Android, flux en caisse rapide : le bloc le plus difficile côté écran.
- Lancement : `/clear`, `/model sonnet`, `/effort high`, `/bloc 11 PLAN-espace-sponsor-etape2.md`
- Dépend de : blocs 3, 8, 10 ; ton « ok » pour une version de test Vercel.
- Étapes : installer `jsqr` ; `src/pages/Caisse.jsx` et `src/components/caisse/Scanner.jsx` ; arrêt propre de la caméra ; refus de permission : bascule sur le code court ; gros boutons, clavier numérique ; route `/caisse` et aiguillage ; version de test Vercel puis essai sur iPhone et Android.
- Ce que je teste pour valider : scanner la carte du joueur de test sur ton téléphone, valider un montant, l'annuler.
- Reste à finir : (1) ton « ok » pour une version de test Vercel, puis essai sur iPhone ET Android (la caméra exige HTTPS, rien n'a été déployé) ; (2) pour tester en réel : joueur de test avec date de naissance de 15 ans ou plus, présent dans `sponsor_reglages.testeurs`, avantages activés, offre publiée sur son club ; le compte gérant de test doit aussi être dans `testeurs` (tant que l'interrupteur est éteint, vendeur ET adhérent doivent l'être) ; (3) un vendeur qui ouvre `/sponsor` voit encore « Vos clubs n'ont pas pu être chargés » : l'arrivée directe sur `/caisse` et l'aiguillage par rôle sont au bloc 12 ; (4) contrôle à 390 px à faire sur téléphone.
- Journal : 2026-12-16, Sonnet 5.5. Sauvegardes dans `backups/espace-sponsor-etape2-20261216/` (`*.avant-bloc11.*` : App, DashboardSponsor, secteursSponsor, package.json, package-lock.json, ce plan). Nouveaux fichiers : `src/pages/Caisse.jsx`, `src/components/caisse/Scanner.jsx`. Dépendance ajoutée : `jsqr@1.4.0`.
  - `Scanner.jsx` : caméra arrière (`getUserMedia`, `playsInline` et `muted` pour iPhone), lecture d'environ 8 images par seconde réduites à 480 px, vibration à la lecture, caméra coupée à la lecture, au retrait de l'écran et si la page se ferme avant l'autorisation. Page non sécurisée, autorisation refusée, aucune caméra, caméra occupée : message précis et bascule automatique sur la saisie du code court.
  - `Caisse.jsx` (route `/caisse`) : étapes scan, montant, confirmation, fait, refus. `verifier_carte` ne consomme pas le QR ; le montant saisi est le ticket avant remise (décision du bloc 3) ; `valider_passage` renvoie remise et reste à payer, affichés en gros ; au-dessus de 500 € écran « montant élevé » puis rappel avec `p_confirmer = true` (`MONTANT_A_CONFIRMER`) ; `deja_enregistre` affiché « Achat déjà enregistré » ; refus sans motif sensible, texte fourni par la base ; liste `mes_passages_recents` (gérant : 7 jours ; vendeur : ses achats des 24 h) avec « Annuler cet achat » en deux temps, visible seulement si la base dit `annulable`. Aucun nom d'adhérent, aucun total cumulé. Boutons de 44 à 64 px, clavier numérique (`inputMode="decimal"`), virgule ou point acceptés, deux décimales au plus. Un seul appel à la fois (double appui sans effet).
  - `DashboardSponsor.jsx` : bouton « Ouvrir la caisse » en haut de l'espace sponsor (compte actif). `App.jsx` : route `/caisse`. `secteursSponsor.js` : 5 codes d'erreur de caisse traduits.
  - Vérifications : ESLint sans erreur sur les 4 fichiers, `vite build` OK. **Lecture du QR prouvée en local** : le QR de la carte du joueur (le même composant `qrcode.react`, jeton de 64 caractères) est rastérisé puis relu par jsQR, résultat identique au jeton. Non testé : caméra réelle, écran avec un vrai compte (aucun compte de test connecté dans cette session), 390 px.


### Bloc 12 : comptes vendeurs, écrans (Sonnet 5.5, effort medium)
- Statut : fait côté code (2026-12-16) ; parcours complet à essayer par Kevin avec 2 comptes de test (gérant + vendeur)
- Objectif : le gérant invite et retire ses vendeurs ; le vendeur s'inscrit et arrive en caisse.
- Résultat testable : liste des vendeurs dans l'espace sponsor, lien à copier avec boutons e-mail et WhatsApp (même façon que l'étape 1), inscription vendeur simplifiée, acceptation, arrivée directe sur `/caisse` ; le vendeur ne voit aucun contrat.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen · Pourquoi : reprend les écrans de l'étape 1.
- Lancement : `/clear`, `/model sonnet`, `/effort medium`, `/bloc 12 PLAN-espace-sponsor-etape2.md`
- Dépend de : blocs 4 et 11.
- Étapes : sauvegardes des fichiers touchés (`App.jsx`, `DashboardSponsor.jsx`) ; composant `Vendeurs.jsx` ; page `RegisterVendeur.jsx` et `InvitationVendeur.jsx` ; aiguillage par rôle.
- Ce que je teste pour valider : inviter un vendeur de test, il scanne, il n'accède à rien d'autre.
- Reste à finir : (1) parcours réel à essayer : gérant de test (compte actif) invite l'adresse du vendeur de test, copie le lien, le vendeur crée son compte via ce lien, confirme son e-mail, se connecte, accepte, arrive sur `/caisse`, scanne ; puis le gérant le retire et le scan est refusé aussitôt ; (2) le lien d'invitation n'est affiché qu'à la création (la base ne le renvoie pas dans la liste) : pour en obtenir un autre, réinviter la même adresse (l'ancien lien est annulé) ; (3) contrôle à 390 px sur téléphone des écrans gérant et vendeur ; (4) tant que l'interrupteur est éteint, vendeur ET adhérent doivent être dans `sponsor_reglages.testeurs` pour que la caisse réponde ; (5) un vendeur qui se déconnecte depuis la caisse : aucun bouton « Se déconnecter » dans `/caisse` (seulement dans `/sponsor`, qu'un vendeur ne voit jamais) : à ajouter si tu le veux (petit ajout dans `Caisse.jsx`).
- Journal : 2026-12-16, Sonnet 5.5. Sauvegardes dans `backups/espace-sponsor-etape2-20261216/` (`*.avant-bloc12.*` : App, DashboardSponsor, secteursSponsor, ce plan). Nouveaux fichiers : `src/components/espaceSponsor/Vendeurs.jsx` (gérant : formulaire d'invitation, liste des vendeurs avec « Retirer », invitations en cours avec « Annuler » ; lien affiché une fois, boutons Copier / e-mail / WhatsApp comme l'étape 1 ; confirmations avant retrait et annulation ; un seul appel à la fois), `src/pages/RegisterVendeur.jsx` (route `/register-vendeur`, plan `sponsor` **sans** `entreprise_sponsor`, pas de SIRET), `src/pages/InvitationVendeur.jsx` (route `/sponsor/vendeur/:jeton` : non connecté = lien gardé + boutons créer un compte ou se connecter ; connecté = aperçu, bouton accepter, puis `/caisse` ; mauvaise adresse = message + bouton « Me déconnecter » ; messages propres au vendeur), `src/lib/invitationVendeur.js` (lien gardé dans `localStorage`, pas `sessionStorage` : le lien de confirmation d'e-mail s'ouvre souvent dans un autre onglet). `DashboardSponsor.jsx` : vendeur redirigé vers `/caisse` ; lien vendeur en attente et pas encore de compte = retour sur la page d'invitation ; section « Mes vendeurs » pour le gérant (sous « Mes clubs ») ; texte « compte introuvable » reformulé. `secteursSponsor.js` : 5 messages d'erreur vendeur. `App.jsx` : 2 routes. Écart avec le plan : pas de page séparée de liste, la liste est dans l'espace sponsor du gérant (composant `Vendeurs`). Vérifications : ESLint sans alerte sur les 7 fichiers, `vite build` OK, pages publiques `/register-vendeur` et `/sponsor/vendeur/:jeton` rendues en navigateur sans erreur (captures à largeur de navigateur sans écran téléphone réel). Non testé : écrans connectés (gérant, vendeur), aucun compte de test connecté dans cette session ; base non interrogée (CLI Supabase non connectée), les 6 fonctions du bloc 4 sont données en production par le journal du bloc 4.

### Bloc 13 : chiffres côté sponsor (Sonnet 5.5, effort medium)
- Statut : fait côté code (2026-12-16) ; test réel avec des achats de test à faire par Kevin
- Objectif : tableau de chiffres par club, comparaison, graphique, export.
- Résultat testable : onglet « Chiffres » dans l'espace sponsor : indicateurs E10, sélecteur de période, graphique mensuel du CA, comparaison de ses clubs, « moins de 5 » correctement affiché, export CSV.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen · Pourquoi : affichage de résultats déjà calculés en base.
- Lancement : `/clear`, `/model sonnet`, `/effort medium`, `/bloc 13 PLAN-espace-sponsor-etape2.md`
- Dépend de : blocs 5 et 11.
- Étapes : composant `Chiffres.jsx` ; graphique en SVG simple (ou la bibliothèque déjà dans le projet si elle existe, à vérifier avant d'en ajouter une) ; accessibilité des couleurs ; téléphone.
- Ce que je teste pour valider : quelques achats de test, les chiffres correspondent à ce que tu as saisi.
- Reste à finir : (1) test réel avec des achats de test : passer 3 ou 4 achats en caisse (bloc 11), puis comparer l'écran « Chiffres et retombées » de la fiche aux montants saisis (tester aussi une annulation : elle sort des chiffres et apparaît dans « annulés ») ; (2) vérifier « Moins de 5 » avec le peu d'adhérents de test (le joueur de test seul = « Moins de 5 ») ; (3) ouvrir le CSV dans Excel ou Numbers (colonnes séparées par « ; », accents corrects) ; (4) comparaison : visible seulement avec au moins 2 clubs rattachés au compte ; (5) contrôle sur ton téléphone ; (6) le composant `Chiffres` est prêt pour le bloc 14 (`peutExporter` masque le bouton d'export).
- Journal : 2026-12-16, Sonnet 5.5. Bloc 5 vérifié en prod avant de commencer : les 6 fonctions de chiffres existent. Sauvegardes dans `backups/espace-sponsor-etape2-20261216/` (`*.avant-bloc13.*` : FicheClubSponsor, DashboardSponsor, secteursSponsor, ce plan). Nouveaux fichiers : `src/lib/chiffresSponsor.js` (périodes, libellés « Moins de 5 » / « Entre X et X+4 », CSV, neutralisation des cellules commençant par `=`, `+`, `-`, `@`), `src/components/espaceSponsor/Chiffres.jsx` (sélecteur de période, indicateurs, graphique mensuel en SVG avec texte alternatif et tableau mois par mois, export CSV), `src/components/espaceSponsor/ComparaisonClubs.jsx` (une ligne par club, triée par chiffre d'affaires, clic = ouvre la fiche). `FicheClubSponsor.jsx` : l'emplacement « Chiffres et retombées, Bientôt » est remplacé par `<Chiffres />`. `DashboardSponsor.jsx` : la comparaison s'affiche sous « Mes clubs » pour le gérant quand il a au moins 2 clubs. Écart avec le plan : pas d'onglet séparé, les chiffres sont une section de la fiche du club (même logique que l'offre QR) ; aucune bibliothèque de graphique ajoutée (il n'y en avait pas dans le projet). Choix d'affichage : « Chiffre d'affaires » = tickets avant remise ; « Ventes pour 1 € de contrat » à la place du mot « ROI » (c'est un rapport ventes sur contrat, pas un vrai retour sur investissement) ; adhérents jamais en nombre exact (décision 1 du bloc 5).
  - Vérifications : ESLint sans alerte, `vite build` OK ; fonctions de mise en forme et CSV testées à part (8 contrôles : tranches, formules neutralisées, virgule décimale, nom de fichier) ; écrans rendus dans Chrome à 390 px avec des données simulées (page d'essai temporaire, supprimée ensuite) : aucun débordement, graphique et comparaison lisibles. Non testé : vrais chiffres de la base (aucun compte sponsor connecté dans cette session ; la fonction exige un utilisateur connecté), export CSV réel.



### Bloc 14 : mêmes chiffres côté club (Sonnet 5.5, effort medium)
- Statut : fait côté code (2026-12-16) ; comparaison des deux écrans sur des achats de test à faire par Kevin
- Objectif : le club voit les mêmes chiffres, sans la comparaison.
- Résultat testable : sur la fiche sponsor de `GestionSponsors.jsx`, vue des chiffres identiques à celle du sponsor ; export réservé au droit d'édition.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen · Pourquoi : réutilise le composant du bloc 13.
- Lancement : `/clear`, `/model sonnet`, `/effort medium`, `/bloc 14 PLAN-espace-sponsor-etape2.md`
- Dépend de : bloc 13.
- Étapes : sauvegarde du fichier ; composant partagé ; contrôle croisé : mêmes valeurs des deux côtés.
- Ce que je teste pour valider : comparer les deux écrans sur les mêmes achats de test.
- Reste à finir : (1) comparer, sur les mêmes achats de test et la même période, la fiche côté club (Sponsors, bouton « Voir les chiffres des achats en caisse ») et l'écran du sponsor : les valeurs doivent être identiques ; (2) vérifier avec un éducateur en lecture seule : chiffres visibles, bouton d'export absent ; (3) contrôle sur téléphone. Les 3 erreurs ESLint de GestionSponsors.jsx (l. 255, 1096, 1097) existaient avant ce bloc.
- Journal : 2026-12-16, Sonnet 5.5. Sauvegardes : `backups/espace-sponsor-etape2-20261216/*.avant-bloc14.*`. `GestionSponsors.jsx` : nouveau petit composant `ChiffresClub` en bas de chaque fiche sponsor (bouton qui déplie, appel chargé seulement à l'ouverture pour éviter un appel par fiche) qui affiche le composant partagé `Chiffres` du bloc 13 (même fonction `stats_partenariat` en base, donc mêmes valeurs). Pas de comparaison côté club. Export : `peutExporter={!readOnly}`. Droit de lecture suffisant pour voir les chiffres (décision 3 du bloc 5). `vite build` OK. Non testé en vrai : aucun compte club connecté dans cette session. Incident : un `git stash` lancé par erreur a été annulé aussitôt (`stash pop`), rien de perdu ; l'ancien stash « reste du travail avant merge » est intact.


### Bloc 15 : carte dans les espaces parent, éducateur, staff (optionnel, Sonnet 5.5, effort medium)
- Statut : optionnel
- Objectif : monter le composant du bloc 10 dans les trois autres espaces. À lancer seulement après validation de l'étape en réel. Pour un parent : tant que l'accord parental n'existe pas, la carte d'un enfant de moins de 15 ans reste interdite.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen · Lancement : `/clear`, `/model sonnet`, `/effort medium`, `/bloc 15 PLAN-espace-sponsor-etape2.md`
- Dépend de : bloc 17 validé. Reste à finir : · Journal :

### Bloc 16 : notification à la publication et export PDF (optionnel, Sonnet 5.5, effort medium)
- Statut : optionnel
- Objectif : prévenir les membres quand le club publie une offre (via le mécanisme de notification existant, à inspecter d'abord ; aucun envoi réel sans ton « ok ») ; export PDF des chiffres pour la comptabilité.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen · Lancement : `/clear`, `/model sonnet`, `/effort medium`, `/bloc 16 PLAN-espace-sponsor-etape2.md`
- Dépend de : blocs 9 et 13. Reste à finir : · Journal :

### Bloc 17 : tests de bout en bout, mode d'emploi d'allumage, clôture (Sonnet 5.5, effort medium)
- Statut : fait côté Claude (2026-12-16) ; liste de tests à passer par Kevin, puis avis du juriste avant allumage
- Objectif : passer le parcours complet, régressions, fiche d'allumage.
- Résultat testable : parcours validé : offre, publication, activation, carte, scan, montant, chiffres identiques des deux côtés, annulation, retrait de l'accès, vendeur ; régression inscription joueur, éducateur, recruteur, sponsor ; écran Sponsors du club intact ; interrupteur éteint = tout refusé en production.
- Modèle : sonnet · Effort : medium · Coût estimé : moyen · Pourquoi : passage de liste et corrections courtes.
- Lancement : `/clear`, `/model sonnet`, `/effort medium`, `/bloc 17 PLAN-espace-sponsor-etape2.md`
- Dépend de : blocs 0 à 14.
- Étapes : liste de tests à écrire au démarrage du bloc d'après l'état réel ; build, lint, vérification SQL complète ; fiche « Allumer les avantages » (la ligne SQL, quoi contrôler avant, comment éteindre en cas de problème) ; rappel de la purge de fin de saison ; mise à jour de ce plan et de la mémoire du projet.
- Ce que je teste pour valider : tu passes la liste sur ton téléphone avec les comptes de test.
- Reste à finir : (1) commit, push et version de test Vercel avec ton « ok » (rien n'est commité) ; (2) tu passes la liste ci-dessous avec les comptes de test ; (3) avis du juriste (9 points du bloc 7) ; (4) allumage avec `FICHE-allumage-avantages.md` ; (5) rappel de purge chaque fin de saison.
- Liste de tests pour Kevin (comptes : gérant, vendeur, joueur de 15 ans et plus, éducateur du club ; tous les trois premiers dans `testeurs`) : 1) sponsor crée une offre QR, la soumet ; 2) club la relit et la publie ; 3) joueur active ses avantages, voit son QR changer, le désactive puis réactive ; 4) gérant scanne (ou code court), saisit un montant, valide ; 5) même achat renvoyé deux fois : « déjà enregistré » ; 6) achat de plus de 500 € : écran de confirmation ; 7) annulation d'un achat ; 8) chiffres : fiche du sponsor et fiche du club affichent les mêmes valeurs ; « Moins de 5 » avec peu d'adhérents ; export CSV ouvert dans Excel ; 9) vendeur : invitation, inscription, arrivée sur `/caisse`, scan OK, aucune autre page ; gérant le retire, scan refusé aussitôt ; 10) joueur de moins de 15 ans ou sans date : message, pas de carte ; 11) régression : inscription joueur, éducateur, recruteur, sponsor ; écran Sponsors du club comme avant ; 12) tout à 390 px.
- Journal : 2026-12-16, Sonnet 5.5. `vite build` OK ; ESLint sans alerte sur tous les fichiers de l'étape 2 (hors les 3 erreurs anciennes de `GestionSponsors.jsx`) ; **vérification SQL en prod (lecture seule) : 34 contrôles sur 34 vrais** ; interrupteur éteint, 0 testeur. Nouveau fichier `FICHE-allumage-avantages.md` (contrôles avant, ligne d'allumage, extinction d'urgence, testeurs, purge de fin de saison avec simulation d'abord, pièges connus). Non fait par Claude, faute de comptes de test connectés : le parcours à l'écran, les essais iPhone et Android, les régressions d'inscription en navigateur. `supabase_espace_sponsor_etape2_tests.sql` (16 tests) : pas encore lancé par toi à ma connaissance.
  - Essai réel du 2026-12-16 au soir (Kevin, local + iPhone sur le Wi-Fi) : invitation club, compte sponsor créé et invitation acceptée, termes confirmés, offre QR 5 % soumise puis publiée par le club, joueur test avec carte et QR affichés sur iPhone, 2 achats passés en caisse, chiffres côté sponsor cohérents (175 €, remise 8,75 €, « Moins de 5 »). Préparation : adresse du joueur test renommée en `kenza.harroudsilva+joueur@gmail.com` (l'adresse d'origine sert au sponsor), date de naissance fictive 2005-06-15 posée sur sa ligne d'équipe, testeurs = joueur + gérant sponsor. Reste de la liste : annulation, vendeur, côté club, régressions. Retour de Kevin : refonte visuelle du dashboard sponsor et rubrique avantages côté joueur, chantier séparé `BRIEF-dashboards-avantages.md`.

---

## 8. Risques

| Risque | Mesure |
|---|---|
| Données personnelles de mineurs (achats liés à un adhérent) | Interrupteur éteint, 15 ans et plus, consentement actif, aucune lecture directe par un sponsor, purge E12, tests du bloc 6. |
| Âge introuvable ou faux (la date vit dans `equipe_joueurs`) | Date absente = pas de carte ; message qui renvoie vers l'éducateur ; jamais de devinette. |
| Capture d'écran du QR partagée | Jeton de 5 minutes à usage unique (E8). |
| Montant faux saisi en caisse | Plafond de sécurité, annulation 24 h tracée, CGU sponsor. Le chiffre reste déclaratif côté commerçant : je ne le présente jamais comme une preuve comptable. |
| Caméra qui ne marche pas sur iPhone | jsQR plus code court (E14), test réel avant de clore le bloc 11. |
| Défaut dans `GestionSponsors.jsx` ou `DashboardJoueur.jsx` (gros fichiers de production) | Sauvegarde avant chaque modification, composants à part, un seul point de montage. |
| Étape 1 pas encore en production | Le test réel de l'étape 2 s'appuie dessus : push validé par toi avant le bloc 8. |
| Textes juridiques erronés | Je rédige sans citer d'article que je n'ai pas lu ; l'interrupteur reste éteint jusqu'à l'avis du juriste. |
| Purge de fin de saison oubliée | Rappel dans le bloc 17 ; engagement de la politique aligné sur ce que l'app fait réellement. |

## 9. Hors périmètre (rien n'est codé)
Encarts publicitaires (étape 3), clôture en un geste et archives (étape 4), accord parental pour les moins de 15 ans, codes promo en ligne, commission Digital Football, carte dans les espaces parent, éducateur et staff (bloc 15 optionnel), tâche planifiée de purge.

## 10. Journal d'avancement
- 2026-12-11 : plan écrit (session Sonnet 5.5, alors que /plan se lance normalement en Opus) à partir de `BRIEF-espace-sponsor.md` et de tes quatre réponses (15 ans et plus, joueur d'abord, codes promo plus tard, interrupteur). Aucun code, aucun SQL écrit.
