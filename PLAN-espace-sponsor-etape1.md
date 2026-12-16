# PLAN — Espace sponsor, étape 1 (compte gratuit, « Mes clubs », fiche club, confirmation du contrat)

Rédigé le 2026-12-11. Source : `BRIEF-espace-sponsor.md` + lecture du code et du schéma réel de la production (SELECT seulement).
Commande de chaque bloc : `/bloc N PLAN-espace-sponsor-etape1.md` (session neuve par bloc).

**Aucun code n'est écrit tant que tu n'as pas validé la section 1.**

Règles tenues pour tout le chantier : aucun commit, push ni déploiement ; aucune migration lancée par Claude (fichiers SQL relus et exécutés par toi) ; sauvegarde de chaque fichier existant dans `backups/espace-sponsor-etape1-20261211/` avant modification ; sauvegarde Supabase (`~/Sauvegardes-DigitalFootball/sauvegarder.sh`) avant le premier SQL.

---

## 1. Points que le brief ne tranche pas : ma règle par défaut (à valider)

| # | Sujet | Règle par défaut proposée | Pourquoi / conséquence |
|---|---|---|---|
| D1 | Statut du contrat | **terminé** = `date_fin` dépassée. **à renouveler** = `date_fin` dans les 60 jours, ou demande de renouvellement déjà faite. **actif** = tout le reste (sans `date_fin` : actif). Pas de « clôturé » (clôture = étape 4, pas de colonne `cloture_le` maintenant). | 60 jours = seuil déjà utilisé par le portail partenaire (le club utilise 30 jours de son côté). |
| D2 | Sommes versées / restant dû | **Versé** = somme des `paiements` saisis par le club. **Restant dû** = `max(0, montant_contrat − versé)`. La colonne `paiements` ne contient que des versements **reçus** (le portail actuel les appelle « Échéancier » mais il n'y a aucune date future). Donc « échéancier » = historique des versements. Trop-perçu : reste dû affiché 0. | Même calcul que `PartenairePublic.jsx`. Afficher « prochaine échéance » demanderait une nouvelle saisie côté club : hors étape 1. |
| D3 | Ce qui remet « à confirmer » | Changement de : **montant, date de signature, date de fin, niveau, liste des contreparties** (ajout, suppression, libellé, échéance). **Ne remettent PAS** à confirmer : l'ajout d'un versement et le passage « à faire → fait » / la preuve d'une contrepartie. | **Écart avec ton brief** (qui cite « paiements »). Sinon chaque versement reçu annulerait la confirmation, et le sponsor verrait de toute façon les versements en direct. Si tu veux les paiements dans la règle : une ligne à changer dans le déclencheur. |
| D4 | Plusieurs saisons | `sponsors` = une ligne par club et par saison. Une carte par club ; le contrat affiché = la saison en cours, sinon la plus récente ; un sélecteur de saison sur la fiche. **Une invitation par fiche saison** : après un renouvellement, le club doit redonner l'accès (pas de reprise automatique). | La reprise automatique d'une saison à l'autre est dans ton étape 4 (« passage d'une saison à l'autre »). |
| D5 (validé, avec ajout) | Envoi de l'invitation | **Lien à copier + deux boutons d'envoi, sans aucune fonction serveur ni déploiement** : « Envoyer par e-mail » (lien `mailto:` avec objet et message pré-remplis contenant le lien, destinataire = e-mail saisi) et « Envoyer par WhatsApp » (lien `https://wa.me/?text=…` avec le message pré-rempli). Le club envoie depuis sa propre messagerie : l'application n'envoie rien elle-même. Pas de fonction `inviter-sponsor`. | Aucun e-mail réel n'est envoyé par la plateforme. Le texte est encodé (`encodeURIComponent`) ; le message est en français, vouvoiement, sans tiret long. |
| D6 | Qui peut accepter | L'e-mail du compte sponsor **n'a pas à être identique** à l'e-mail saisi par le club (informatif). Le jeton (usage unique, 14 jours) fait foi. Le club voit quel compte est rattaché et peut **retirer l'accès** (fonction ajoutée, petite). | Évite de bloquer un sponsor qui s'inscrit avec une autre adresse ; le retrait couvre le cas d'un lien mal envoyé. |
| D7 | Comptes | 1 utilisateur = 1 compte sponsor ; rôle `gérant` seulement (le `vendeur` arrive à l'étape 2). Un compte sponsor n'est ni club, ni éducateur, ni joueur. | |
| D8 | SIRET | Obligatoire, 14 chiffres (format seulement, aucune vérification externe). | Une association sans SIRET ne peut pas s'inscrire ; dis-moi si ce cas existe. |
| D9 | Validation des comptes en attente (alcool, jeux d'argent) | Pas d'écran admin dans l'étape 1 : un fichier SQL `supabase_espace_sponsor_etape1_validation_compte.sql` (une seule instruction à compléter avec l'identifiant du compte) que tu lances toi-même. Le sponsor en attente voit un écran « Compte en cours de validation » et aucun club. | L'écran dans le CRM `/coach` pourra venir plus tard. |
| D10 | Secteurs | Liste fermée : restauration, commerce de détail, équipement sportif, santé et bien-être, automobile, immobilier et BTP, banque et assurance, numérique et télécoms, services aux entreprises, énergie, agriculture et alimentation, autre. **Sensibles** : *alcool* et *jeux d'argent / paris* → `en_attente_validation`. **Tabac / cigarette électronique** : proposé dans la liste, mais refusé avec le message « Le parrainage et la publicité pour le tabac et la cigarette électronique sont interdits : nous ne pouvons pas ouvrir de compte pour ce secteur. ». Règle contrôlée **côté base** (pas seulement sur l'écran). | Texte légal du tabac « à faire confirmer » dans ton brief : je ne l'affirme pas dans l'écran, j'écris juste l'interdiction. À relire avec ton juriste. |
| D11 | Langue | Interface sponsor en français, vouvoiement, sans passer par `translations.js` (6 langues). | |
| D12 | **Plan `sponsor` : toucher au tronc commun** | Ajouter `'sponsor'` à : la contrainte `profiles_plan_check` (aujourd'hui 6 valeurs) et la liste `v_plans_valides` de la fonction `handle_new_user` (inscription de **tous** les comptes). `profiles_proteger_colonnes` n'est pas modifié (la page d'inscription sponsor ne fait pas d'upsert de plan). Aucun abonnement actif pour ce plan (`v_plans_gratuits` inchangé). | C'est la seule modification d'une fonction critique. Le SQL vérifie d'abord que la fonction actuelle est bien celle que j'ai lue, sinon « ARRÊT ». Alternative sans toucher au tronc : ne pas créer de plan et reconnaître le sponsor par `sponsor_membres_compte` ; je ne la recommande pas (tu as demandé un plan `sponsor`). |
| D13 | Version précédente du contrat | Pas d'historique des versions dans l'étape 1 (ton brief la place côté club). Le sponsor voit seulement « modifié depuis votre dernière confirmation ». | Table de snapshots possible à l'étape 3 ou 4. |

---

## 2. État réel de la base (vérifié le 2026-12-11, lecture seule)

- `sponsors` : 26 colonnes dont `id, club_id, saison (text), entreprise, contact_*, notes, niveau_id, montant_contrat, date_signature, date_fin, paiements (jsonb : date, mode, montant), contreparties_suivi (jsonb : id, label, echeance, statut a_faire|fait, preuve_url), documents (jsonb : label, url), acces_token, demande_renouvellement, logo_url, lien_url, afficher_bandeau…`. Aucun déclencheur. 7 policies (4 « gestion » + 3 verrous outils restrictifs). `authenticated` a UPDATE et INSERT sur **toute** la table.
- `niveaux_partenariat` : `nom, couleur, contreparties text[], montant_annuel`.
- `profiles.plan` : contrainte `joueur_starter, joueur_pro, educateur, scout, club, dirigeant`. Déclencheurs : `profiles_proteger_colonnes`, `handle_new_user` (sur `auth.users`).
- Aucune table `comptes_sponsors`, `sponsor_membres_compte`, `sponsor_invitations`. Aucune fonction du même nom.
- Fonctions réutilisées : `sponsors_peut_acceder(club_id, edition)` (droit de gestion des sponsors par rôle).

---

## 3. Schéma SQL exact

### 3.1 Nouvelles tables (RLS activée, **aucune policy** pour `authenticated`/`anon` : tout passe par les fonctions ; `REVOKE ALL` pour `anon`, `public`, `authenticated`)

**`public.comptes_sponsors`**
| colonne | type | règle |
|---|---|---|
| id | uuid PK | `gen_random_uuid()` |
| raison_sociale | text not null | 2 à 120 caractères |
| siret | text not null | `^[0-9]{14}$` |
| secteur | text not null | dans la liste D10 hors tabac |
| adresse | text | |
| contact_nom, contact_email, contact_telephone | text | |
| statut | text not null default `'actif'` | `actif` / `en_attente_validation` / `refuse` |
| cree_par | uuid not null | références `auth.users` |
| created_at | timestamptz | `now()` |
| statut_modifie_le | timestamptz | |

**`public.sponsor_membres_compte`** : `id`, `compte_id` (FK `comptes_sponsors` on delete cascade), `user_id` (FK `auth.users` on delete cascade, **unique**), `role` (`gerant`), `created_at`. Unique `(compte_id, user_id)`.

**`public.sponsor_invitations`** : `id`, `sponsor_id` (FK `sponsors` on delete cascade), `email` (not null, format contrôlé), `jeton uuid` (unique, défaut `gen_random_uuid()`), `statut` (`en_attente` / `acceptee` / `annulee`), `expire_le` (défaut `now() + 14 jours`), `cree_par uuid`, `created_at`, `acceptee_le`, `compte_sponsor_id`. Index unique partiel : une seule invitation `en_attente` par `sponsor_id`. « Expirée » = `en_attente` avec `expire_le < now()` (calculé à la lecture, pas de tâche planifiée).

### 3.2 Colonnes ajoutées à `sponsors`
`compte_sponsor_id uuid references comptes_sponsors(id) on delete set null`, `contrat_confirme_le timestamptz`, `contrat_version integer not null default 1`.
**Droits par colonne** (comme la règle « nouvelle colonne = GRANT ») : `REVOKE INSERT, UPDATE ON sponsors FROM authenticated`, puis `GRANT INSERT, UPDATE (toutes les colonnes existantes sauf ces 3)`. Résultat : un club ne peut pas se rattacher lui-même à un compte, ni fabriquer une confirmation, via l'API directe ; seules les fonctions `SECURITY DEFINER` les écrivent. Le SELECT ne change pas (le club voit ces 3 colonnes). Le script génère la liste des colonnes dynamiquement et contrôle ensuite que `GestionSponsors` peut toujours écrire `notes, paiements, documents, contreparties_suivi…`.

### 3.3 Déclencheur de version
`BEFORE UPDATE ON sponsors` : si `montant_contrat`, `date_signature`, `date_fin`, `niveau_id` ou la liste normalisée des contreparties (`id, label, echeance`, sans `statut` ni `preuve_url`) changent → `contrat_version = old + 1` et `contrat_confirme_le = null`. Aucun effet à l'insertion, ni quand seule la confirmation change. `search_path = ''`, marqueur de fonction.

### 3.4 Plan `sponsor` (D12)
Contrainte `profiles_plan_check` recréée avec `'sponsor'` ; `handle_new_user` recréée à l'identique + `'sponsor'` dans `v_plans_valides` (contrôle préalable du texte actuel).

---

## 4. Fonctions RPC (toutes `SECURITY DEFINER`, `search_path = ''`, `REVOKE ALL FROM public, anon`, `GRANT EXECUTE TO authenticated`, commentaire `digital-football:espace-sponsor-etape1`)

Aucune fonction ne renvoie jamais : `notes`, `contact_*` (du sponsor côté club), `acces_token`, `club_id`, `afficher_bandeau`, `lien_url`, `role`, ni donnée d'adhérent. Contrôle automatique en fin de script (comme la phase 4 : refus si le résultat d'une fonction cite ces mots).

| Fonction | Appelée par | Rôle | Champs renvoyés |
|---|---|---|---|
| `sponsor_secteur_regle(p_secteur text)` | interne, tests | `ok` / `validation` / `refuse` / `inconnu` | texte |
| `sponsor_compte_actif_id()` | interne | compte `actif` de l'appelant, sinon null | uuid |
| `creer_compte_sponsor(p_raison_sociale, p_siret, p_secteur, p_adresse, p_contact_nom, p_contact_email, p_contact_telephone)` | sponsor | vérifie `profiles.plan = 'sponsor'`, pas déjà de compte, SIRET, secteur ; tabac/inconnu → erreur `SECTEUR_REFUSE` ; alcool/jeux → `en_attente_validation` ; crée compte + membre `gerant` | `compte_id`, `statut` |
| `mon_compte_sponsor()` | sponsor | son propre compte | `compte_id, raison_sociale, siret, secteur, adresse, contact_nom, contact_email, contact_telephone, statut, role` |
| `creer_invitation_sponsor(p_sponsor_id, p_email)` | club | exige `sponsors_peut_acceder(club, édition)` ; annule l'invitation en attente précédente ; refuse si la fiche est déjà rattachée | `jeton`, `expire_le` |
| `etats_acces_sponsors(p_club_id)` | club | exige `sponsors_peut_acceder(club, lecture)` ; un état par fiche | `sponsor_id, etat (aucun / invite / invitation_expiree / rattache), email_invite, expire_le, jeton (seulement si invité), compte_raison_sociale, contrat_version, contrat_confirme_le, termes_confirmes (bool : confirmé ET à jour)` |
| `retirer_acces_sponsor(p_sponsor_id)` | club | édition ; détache, annule les invitations, remet la confirmation à null | void |
| `apercu_invitation_sponsor(p_jeton)` | sponsor connecté | lecture seule, ne consomme rien | `entreprise, club_nom, club_avatar_url, etat (valide / expiree / utilisee / annulee), expire_le` |
| `accepter_invitation_sponsor(p_jeton)` | sponsor | verrou de ligne ; refuse : jeton inconnu, expiré, déjà utilisé/annulé, compte non `actif` (`COMPTE_EN_ATTENTE`), fiche déjà rattachée ; sinon rattache et marque `acceptee` | `sponsor_id` |
| `mes_clubs_sponsor()` | sponsor | une ligne par club ; **vide** si compte non actif | `sponsor_id, entreprise, saison, club_nom, club_avatar_url, club_couleur, date_fin, statut_contrat (actif / a_renouveler / termine), contrat_a_confirmer (bool), autres_saisons (jsonb : sponsor_id, saison)` |
| `fiche_club_sponsor(p_sponsor_id)` | sponsor | une ligne, seulement si la fiche est rattachée à son compte actif | `sponsor_id, entreprise, saison, club_nom, club_avatar_url, club_couleur, date_signature, date_fin, montant_contrat, paiements (jsonb : date, mode, montant), total_verse, reste_du, documents (jsonb : label, url), niveau_nom, niveau_couleur, niveau_contreparties (jsonb), privileges (jsonb : id, label, echeance, statut, preuve_url), statut_contrat, demande_renouvellement, contrat_version, contrat_confirme_le` |
| `confirmer_contrat_sponsor(p_sponsor_id, p_version int)` | sponsor | refuse si `p_version` ≠ version actuelle (`CONTRAT_MODIFIE`) ; idempotent si déjà confirmé à cette version | `contrat_version, contrat_confirme_le` |

Fonction de validation manuelle des comptes en attente : voir D9 (instruction SQL séparée, pas de fonction exposée).

---

## 5. Règles d'accès (RLS et droits)

- Nouvelles tables : RLS activée, aucune policy, aucun droit direct. Le sponsor ne peut donc rien lire ni écrire sans passer par les fonctions ci-dessus.
- `sponsors` : **aucune nouvelle policy**. Un compte sponsor n'est ni staff ni club : les policies existantes de gestion ne lui donnent aucune ligne (preuve en test).
- Droits club sur les fonctions d'invitation : `sponsors_peut_acceder` (mêmes rôles que l'écran Sponsors). Un club ne peut agir que sur ses propres fiches.
- Droit sponsor : appartenance à `sponsor_membres_compte` **et** compte `actif` ; compte `en_attente_validation` ou `refuse` → listes vides, fiche vide, acceptation refusée.
- Aucun accès `anon` à aucune fonction nouvelle. Le portail `sponsor_portail` n'est pas modifié.

---

## 6. Blocs

### Bloc 0 : validation (toi, 5 minutes)
Tu valides ou corriges D1 à D13. Puis sauvegarde Supabase : `~/Sauvegardes-DigitalFootball/sauvegarder.sh`.

### Bloc 1 : SQL schéma (Opus 5.5, effort high)
Fichiers créés : `supabase_espace_sponsor_etape1_bloc1_schema.sql`.
Contenu : contrôles ARRÊT (phase 3 appliquée, colonnes attendues, aucune table/fonction du même nom sans marqueur, texte actuel de `handle_new_user`) ; tables et RLS ; colonnes de `sponsors` + droits par colonne ; déclencheur de version ; plan `sponsor` (contrainte + `handle_new_user`) ; contrôles finaux avec rollback complet en cas d'échec.
Tu lances le fichier dans l'éditeur SQL après relecture. Contrôle : fichier `supabase_espace_sponsor_etape1_verification.sql` (partie 1).

### Bloc 2 : SQL comptes et invitations (Opus 5.5, effort high)
Fichier : `supabase_espace_sponsor_etape1_bloc2_comptes_invitations.sql`.
Fonctions : `sponsor_secteur_regle`, `sponsor_compte_actif_id`, `creer_compte_sponsor`, `mon_compte_sponsor`, `creer_invitation_sponsor`, `etats_acces_sponsors`, `retirer_acces_sponsor`, `apercu_invitation_sponsor`, `accepter_invitation_sponsor`. Plus `supabase_espace_sponsor_etape1_validation_compte.sql` (D9).

### Bloc 3 : SQL lecture et confirmation (Opus 5.5, effort high)
Fichier : `supabase_espace_sponsor_etape1_bloc3_lecture_confirmation.sql`.
Fonctions : `mes_clubs_sponsor`, `fiche_club_sponsor`, `confirmer_contrat_sponsor`. Contrôle final sur la liste des champs renvoyés (aucun mot interdit) et sur les droits d'exécution (`anon` refusé).

### Bloc 4 : tests SQL, vérification, annulation (Opus 5.5, effort medium)
Fichiers : `supabase_espace_sponsor_etape1_tests.sql` (modèle de `supabase_sponsors_tests.sql` : paramètres de session, un test par transaction terminée en `ROLLBACK`), `supabase_espace_sponsor_etape1_verification.sql` (lecture seule : tables, RLS, fonctions, droits, marqueurs), `supabase_espace_sponsor_etape1_ANNULATION_NE_PAS_EXECUTER.sql` (supprime fonctions, tables, colonnes, déclencheur, rétablit les droits de `sponsors` et la version d'origine de `handle_new_user` et de la contrainte ; jamais lancé sauf demande explicite de ta part).
Tests prévus (comptes de test réels utilisés comme « figurants » dans des transactions annulées, sans créer d'utilisateur) :
1. Un sponsor A ne lit pas la fiche du contrat d'un sponsor B (fiche vide, `mes_clubs` ne liste que les siens).
2. Un sponsor ne lit ni `notes`, ni contacts du club, ni `acces_token`, ni jeton d'invitation : contrôle des champs renvoyés, `SELECT` direct sur `sponsors`, `comptes_sponsors`, `sponsor_invitations` → 0 ligne ou refus.
3. Invitation expirée → refus ; invitation déjà utilisée → refus au second essai ; invitation annulée → refus.
4. Compte `en_attente_validation` : `mes_clubs` vide, `fiche` vide, acceptation refusée (`COMPTE_EN_ATTENTE`) ; après validation (D9) tout fonctionne.
5. Secteurs : tabac → `SECTEUR_REFUSE` ; alcool et jeux → `en_attente_validation` ; secteur inconnu → refus ; SIRET invalide → refus.
6. Modification du montant / des dates / du niveau / d'une contrepartie par le club → `contrat_version` +1 et confirmation à null ; ajout d'un versement ou passage « fait » → inchangé (D3).
7. Confirmation avec une ancienne version → `CONTRAT_MODIFIE` ; avec la bonne → enregistrée.
8. Un club ne peut pas écrire `compte_sponsor_id`, `contrat_confirme_le`, `contrat_version` directement (droits par colonne) ; il peut toujours modifier tous les autres champs.
9. Un staff sans droit sponsors, ou un autre club, ne peut ni inviter, ni lire les états d'accès, ni retirer un accès.
10. `anon` ne peut exécuter aucune fonction nouvelle.

### Bloc 5 : inscription sponsor et aiguillage (Sonnet 5.5)
Prérequis : blocs 1 à 3 exécutés et vérifiés par toi.
Fichiers créés : `src/pages/RegisterSponsor.jsx` (modèle `RegisterRecruteur.jsx`, **sans Stripe** : prénom, nom, e-mail, mot de passe, raison sociale, SIRET, secteur, adresse, contact, CGU), `src/lib/secteursSponsor.js` (liste fermée, copie de la règle côté base pour l'affichage).
Fichiers modifiés (sauvegardés avant) : `src/App.jsx` (routes `/register-sponsor`, `/sponsor`, `/sponsor/invitation/:jeton` ; aiguillage `plan === 'sponsor'` dans `SmartDashboard`), `src/pages/PartenairePublic.jsx` (le bouton « Créer mon compte sponsor gratuit » vers `/register-sponsor`, rien d'autre).
Comportement : tabac → message clair avant toute création de compte ; les données de l'entreprise passent en métadonnées d'inscription ; `creer_compte_sponsor` est appelé dès qu'une session existe (soit juste après l'inscription, soit à la première connexion si l'e-mail doit d'abord être confirmé). Message adapté pour `en_attente_validation`.
Tests : `npm run build`, `npm run dev`, 4 parcours (normal, alcool, tabac, e-mail à confirmer).

### Bloc 6 : « Mes clubs » et fiche club (Sonnet 5.5, effort medium)
Fichiers créés : `src/pages/DashboardSponsor.jsx` (garde : plan `sponsor`, sinon redirection ; écran « en cours de validation » ; état vide « Aucun club ne vous a encore invité »), `src/components/espaceSponsor/MesClubs.jsx`, `src/components/espaceSponsor/FicheClubSponsor.jsx`.
Contenu : cartes (logo, nom, statut actif / à renouveler / terminé, pastille « à confirmer ») ; fiche : contrat (dates, montant, historique des versements, documents), versé et reste dû, offre et privilèges avec état (à faire / fait / preuve), sélecteur de saison, bouton « Confirmer les termes » avec le numéro de version, message clair si le contrat a changé entre-temps ; emplacements « Bientôt » (QR codes, chiffres), sans logique. Tokens de `tokens.js`, vouvoiement, adaptation téléphone.

### Bloc 7 : côté club (invitation) et acceptation (Sonnet 5.5, effort medium)
Fichiers modifiés (sauvegardés avant) : `src/components/sponsors/GestionSponsors.jsx` : sur la fiche sponsor, bloc « Espace sponsor » visible seulement si `!readOnly` (les mêmes rôles que l'édition) : bouton « Donner accès à l'espace sponsor » (e-mail du sponsor pré-rempli depuis `contact_email`), lien à copier avec date d'expiration, et à côté deux boutons : « Envoyer par e-mail » (`mailto:` avec objet « Invitation à votre espace sponsor {nom du club} » et message pré-rempli contenant le lien et sa date d'expiration) et « Envoyer par WhatsApp » (`https://wa.me/?text=` avec le même message, sans numéro : le club choisit le contact dans WhatsApp). Aucune fonction serveur. Le message est construit par une petite fonction du fichier (texte encodé avec `encodeURIComponent`, ouverture dans un nouvel onglet avec `rel="noopener noreferrer"`). Un test manuel vérifie les deux liens. État (invité / lien expiré / rattaché à *raison sociale* / termes confirmés ou à confirmer), bouton « Retirer l'accès ». Un seul appel `etats_acces_sponsors` par chargement.
Fichier créé : `src/pages/SponsorInvitation.jsx` (aperçu, refus clair si expirée / utilisée, non connecté → se connecter ou créer un compte, le jeton est gardé dans `sessionStorage` puis le sponsor revient automatiquement ; accepter ; redirection vers la fiche).

### Bloc 8 : tests de bout en bout et clôture (Sonnet 5.5)
Passage de la liste de tests manuels ci-dessous, correction des défauts, mise à jour de ce plan, compte rendu. Rappel : aucun commit/push/déploiement sans ton « ok ».

---

## 7. Tests manuels (sur `npm run dev`, comptes de test)

Comptes : le club de test (`+club`), le compte sponsor A (restauration), le compte sponsor B (autre entreprise), un compte sponsor alcool, un essai tabac.
1. Inscription sponsor A (restauration) : compte actif, arrivée sur « Aucun club ».
2. Inscription avec secteur alcool : écran « en cours de validation », aucun club ; invitation reçue → acceptation refusée avec message ; après ta validation (D9) : accès.
3. Inscription avec secteur tabac : refus avant création, message clair, aucun compte créé.
4. Club : créer une fiche sponsor de test (montant, dates, un niveau avec contreparties, un versement), « Donner accès », copier le lien. Cliquer « Envoyer par e-mail » (le brouillon s'ouvre avec l'objet, le message et le lien, rien n'est envoyé) et « Envoyer par WhatsApp » (le message pré-rempli s'ouvre, rien n'est envoyé).
5. Ouvrir le lien déconnecté : invitation visible, connexion, retour automatique, acceptation ; la carte du club apparaît.
6. Rouvrir le même lien : refus « déjà utilisée ». Lien d'une autre fiche avec compte B : B ne voit pas la fiche de A.
7. Fiche : montant, versé, reste dû identiques à ce que voit le club ; contreparties avec le bon état ; documents ouvrables.
8. « Confirmer les termes » : pastille « confirmé ». Le club change le montant → le sponsor voit « à confirmer » ; ouvrir la fiche avant et confirmer après le changement → message « le contrat a changé ». Le club ajoute un versement ou coche une contrepartie : la confirmation reste.
9. Lien expiré : à tester sur une invitation dont je te donnerai l'instruction SQL de test (je ne lance rien moi-même).
10. Club : « Retirer l'accès » ; le sponsor ne voit plus la carte.
11. Portail partenaire : le bouton « Créer mon compte sponsor gratuit » mène à l'inscription ; le reste de la page est inchangé.
12. Téléphone (largeur 375 px) sur inscription, Mes clubs, fiche, invitation.
13. Régression : inscription et connexion d'un joueur, d'un éducateur, d'un recruteur (le tronc commun `handle_new_user` a été touché) ; écran Sponsors du club (création, modification, versement, renouvellement).

---

## 8. Risques

| Risque | Mesure |
|---|---|
| **Modification de `handle_new_user` et de la contrainte `profiles_plan_check`** (inscription de tous les comptes) | Contrôle du texte actuel avant remplacement, transaction unique, test de régression n°13, fichier d'annulation, sauvegarde préalable. |
| Droits par colonne sur `sponsors` : une colonne oubliée ou ajoutée plus tard ne serait plus modifiable par le club | Liste générée dynamiquement, test n°8, rappel dans le compte rendu : toute nouvelle colonne modifiable de `sponsors` demande son `GRANT`. |
| Jeton d'invitation en clair dans le lien | Usage unique, 14 jours, jamais lisible par le sponsor ni par un autre club ; retrait d'accès par le club ; D6 assumé. |
| Un sponsor connaît les documents par leur URL | Les documents de contrat sont déjà accessibles par lien public aujourd'hui (portail) : sujet « fichiers publics » du chantier Sécurité Sponsors, non traité ici. |
| Secteur déclaré faux à l'inscription | Déclaratif ; les secteurs sensibles bloquent seulement ce qui est déclaré. Validation de ta part pour alcool et jeux. |
| La liste des secteurs existe en deux endroits (base et écran) | Liste courte, test SQL du refus ; la base fait foi. |
| Pas de reprise automatique du rattachement au renouvellement | Assumé (D4), traité à l'étape 4. |
| Fichiers déjà modifiés non commités dans le dépôt (DashboardEducateur, fonctions `scan-*`) | Non concernés par cette étape ; je n'y touche pas. Les sauvegardes de l'étape ne contiennent que les fichiers que je modifie. |

---

## 9. Hors périmètre (rien n'est codé)
QR codes, mode caisse, comptes vendeurs, chiffres et CA, encarts publicitaires, clôture et archives, codes promo en ligne, politique de confidentialité et CGU sponsor, envoi automatique d'e-mails par la plateforme (D5 : seulement `mailto:` et WhatsApp), historique des versions du contrat (D13).

## 10. Journal d'avancement
- [x] Bloc 0 validé (D1 à D13 validés le 2026-12-11, D5 complété par les boutons e-mail et WhatsApp) : reste la sauvegarde Supabase avant le bloc 1
- [x] Bloc 1 : appliqué en prod par Kevin le 2026-12-11 (« Success »), vérification partie 1 lancée par Claude sur la prod : 19/19 · [x] Bloc 2 : fichier écrit et essayé en local (78/78), **à lancer par Kevin** puis vérification partie 2 · [x] Bloc 3 : fichier écrit et essayé en local (76/76, vérification 31/31), **à lancer par Kevin après le bloc 2** puis vérification parties 2 et 3 · [x] Bloc 4 : fichiers écrits et essayés en local (22/22), **tests à lancer par Kevin après les blocs 2 et 3**
- Blocs 2 et 3 appliqués en prod par Kevin le 2026-12-11, vérification 34/34 ; tests SQL lancés par Kevin : 10 sur 10 réussis, rien ne reste en base.
- [x] Bloc 5 : code écrit, build OK, **parcours à tester par Kevin** · [x] Bloc 6 : code écrit, build et lint OK, **parcours à tester par Kevin** · [x] Bloc 7 : code écrit, build OK, **parcours à tester par Kevin** · [x] Bloc 8 : fait, parcours manuels validés par Kevin le 2026-12-11

### Bloc 1 (2026-12-11, Opus 5.5)
- Fichiers créés : `supabase_espace_sponsor_etape1_bloc1_schema.sql`, `supabase_espace_sponsor_etape1_verification.sql` (partie 1, 19 contrôles, lecture seule).
- Lecture prod avant écriture : phase 1 et phase 3 en place (4 policies gestion + 3 verrous outils), 26 colonnes, aucun déclencheur sur `sponsors`, seule fonction qui écrit `sponsors` = `demander_renouvellement_sponsor` (SECURITY DEFINER, non concernée), `GestionSponsors.jsx` écrit des champs nommés (jamais la ligne entière) : les droits par colonne ne cassent rien. Empreinte md5 de `handle_new_user` relevée (`61fc48d1…`) et contrôlée par le script. Les droits par défaut du schéma public donnent tout à `anon` (tables et fonctions) : retirés explicitement, à refaire pour chaque fonction des blocs 2 et 3.
- `handle_new_user` : reconstruite à partir de son propre texte en prod, seul changement `'sponsor'` dans `v_plans_valides` (contrôle « exactement une occurrence » + comparaison du texte final).
- Le script essaie lui-même le déclencheur sur une vraie fiche et annule l'essai (versement, contrepartie « fait », confirmation seule : version inchangée ; contrepartie ajoutée, montant : version +1).
- Essai complet sur un Postgres 17 local jetable (PGlite) avec maquette fidèle : script OK, second passage refusé (ARRÊT), inscription sponsor / joueur / plan inconnu OK, club écrit les 26 colonnes et pas les 3 nouvelles, `authenticated` et `anon` refusés sur les 3 tables, déclencheur (niveau, échéance, réordonnancement, demande de renouvellement), tabac et SIRET refusés, une seule invitation en attente, e-mail invalide refusé ; vérification 19/19.
- Écarts et décisions : `comptes_sponsors.cree_par` en `on delete cascade` (sinon la suppression d'un compte utilisateur serait bloquée ; les fiches du club restent, détachées) ; `sponsor_invitations.cree_par` nullable `on delete set null` ; unique `(compte_id, user_id)` non créé (redondant avec `user_id` unique) ; contrôle `contrat_version >= 1` ; un réordonnancement des contreparties ne compte pas comme un changement. Codes secteur en base (à reprendre tels quels au bloc 5) : `restauration, commerce_detail, equipement_sportif, sante_bien_etre, automobile, immobilier_btp, banque_assurance, numerique_telecoms, services_entreprises, energie, agriculture_alimentation, alcool, jeux_argent, autre` ; `tabac` n'est jamais stocké.
- Sauvegarde Supabase : la dernière date du 2026-11-17, à refaire avant l'exécution.

### Bloc 2 (2026-12-11, Opus 5.5)
- Fichiers créés : `supabase_espace_sponsor_etape1_bloc2_comptes_invitations.sql` (9 fonctions, une transaction, contrôles d'entrée et de sortie), `supabase_espace_sponsor_etape1_validation_compte.sql` (D9 : lancé tel quel, ne modifie rien et liste les comptes en attente ; complété avec un identifiant, passe ce compte en `actif` ou `refuse`). Fichier modifié : `supabase_espace_sponsor_etape1_verification.sql` (partie 2, 8 contrôles P2 ; avant le bloc 2 ces lignes sont à false).
- Lecture prod avant écriture : aucune des 9 fonctions n'existe, 0 compte, 0 invitation, `profiles.club / avatar_url / couleur_principale` présents, droits par défaut du schéma = exécution donnée à `anon` (retirée fonction par fonction).
- Codes d'erreur (message = code, explication en français dans `detail`, à lire tels quels aux blocs 5 et 7) : `NON_CONNECTE, PAS_UN_COMPTE_SPONSOR, SECTEUR_REFUSE, SECTEUR_INCONNU, RAISON_SOCIALE_INVALIDE, SIRET_INVALIDE, EMAIL_INVALIDE, CHAMP_TROP_LONG, ACCES_REFUSE, OUTIL_FERME, DEJA_RATTACHEE, PAS_DE_COMPTE_SPONSOR, COMPTE_EN_ATTENTE, COMPTE_REFUSE, INVITATION_INCONNUE, INVITATION_UTILISEE, INVITATION_ANNULEE, INVITATION_EXPIREE`.
- Écarts et décisions : `creer_compte_sponsor` est **idempotente** (si le compte existe, elle le renvoie sans rien changer, colonne `deja_existant` en plus) pour le bloc 5 qui l'appelle à l'inscription ou à la première connexion ; SIRET accepté avec espaces (retirés) ; secteur hors liste = `SECTEUR_INCONNU` (le plan disait `SECTEUR_REFUSE`, réservé au tabac pour afficher le bon message) ; `sponsor_secteur_regle` sans SECURITY DEFINER (ne lit aucune table) ; `COMPTE_REFUSE` distinct de `COMPTE_EN_ATTENTE` ; le jeton n'est renvoyé par `etats_acces_sponsors` qu'aux personnes ayant le droit d'**édition** (un staff en lecture seule voit l'état, pas le lien) ; l'invitation respecte le verrou outil Finances (`OUTIL_FERME`, comme l'écran Sponsors), le retrait d'accès non (couper un accès reste toujours possible) ; fiche inconnue et fiche d'un autre club = même réponse `ACCES_REFUSE` ; `accepter` verrouille la fiche puis l'invitation (même ordre que le club : pas d'interblocage).
- Essai local (Postgres jetable, maquette du bloc 1 + `auth.uid()` + droits club / staff lecture / staff édition) : blocs 1 et 2 appliqués, second passage du bloc 2 refusé (ARRÊT), 78 essais sur 78 (anon refusé, refus SIRET / tabac / inconnu / e-mail / raison sociale / longueur sans rien créer, alcool et jeux en attente, double création, invitation, ré-invitation qui annule l'ancien lien, staff lecture / autre club / sponsor refusés, lien utilisé / annulé / expiré, compte en attente refusé puis accepté après validation D9, retrait, Finances fermé), vérification 27/27.

### Bloc 3 (2026-12-11, Opus 5.5)
- Fichier créé : `supabase_espace_sponsor_etape1_bloc3_lecture_confirmation.sql` (3 fonctions, une transaction, contrôles d'entrée et de sortie ; refuse de tourner si le bloc 2 n'est pas appliqué). Fichier modifié : `supabase_espace_sponsor_etape1_verification.sql` (partie 3, 4 contrôles P3 ; avant le bloc 3 ces lignes sont à false, le fichier reste lançable).
- Lecture prod avant écriture : bloc 2 **pas encore appliqué** (seule `sponsors_contrat_version_maj` porte le marqueur) ; saisons au format `2026-2027` ; montants des versements tous numériques (8/8) ; `niveaux_partenariat` a bien `club_id, nom, couleur, contreparties text[]` ; `postgres` (propriétaire des fonctions) contourne la RLS, comme `demander_renouvellement_sponsor`.
- Règles appliquées : saison en cours calculée comme `discipline_saison` (bascule au 1er juillet), sinon la plus récente, puis la date de création ; statut du contrat D1 (`termine` avant `a_renouveler`, donc une demande de renouvellement sur un contrat fini reste `termine`) ; versé = montants numériques ou texte « 200 » (même lecture que l'écran du club : « 12,5 » ou « abc » comptent 0) ; reste dû jamais négatif ; listes jsonb filtrées clé par clé (versements : date, mode, montant ; documents : label, url ; privilèges : id, label, echeance, statut, preuve_url) comme le portail partenaire ; niveau affiché seulement s'il appartient au club de la fiche.
- Codes d'erreur de `confirmer_contrat_sponsor` (à lire tels quels au bloc 6) : `NON_CONNECTE, PAS_DE_COMPTE_SPONSOR, COMPTE_EN_ATTENTE, COMPTE_REFUSE, ACCES_REFUSE, CONTRAT_MODIFIE`. Idempotente : une 2e confirmation de la même version renvoie la date de la première.
- Écarts : `mes_clubs_sponsor` et `fiche_club_sponsor` ne disent jamais pourquoi elles sont vides (fiche inconnue, d'un autre sponsor, compte en attente : même réponse) ; les dates sont renvoyées en type `date` (le portail les renvoie en texte) ; `contrat_version` n'est pas dans `mes_clubs_sponsor` (le plan ne le prévoyait pas : la fiche le donne).
- Essai local (Postgres jetable, maquette des blocs 1 et 2 + `niveaux_partenariat`) : bloc 3 avant bloc 2 refusé sans rien créer, blocs 1, 2, 3 appliqués, second passage refusé, 76 essais sur 76 (anon refusé ; sans session vide ; une carte par club avec saison en cours / plus récente / autres saisons ; statuts actif, à renouveler (30 jours et demande), terminé, sans date de fin ; versé, reste dû, trop-perçu ; aucune note, contact, lien ni clé inconnue dans la fiche ; sponsor A ne voit pas B et inversement ; compte en attente ou refusé : vide et confirmation refusée ; confirmation, idempotence, ancienne version refusée ; versement et contrepartie « faite » gardent la confirmation, montant et date de fin la retirent ; retrait d'accès ; compte remis en attente puis réactivé), vérification 31/31.
- Ordre d'exécution pour Kevin : sauvegarde Supabase, bloc 2, puis bloc 3, puis Claude lance la vérification (31 lignes à true).

### Bloc 4 (2026-12-11, Opus 5.5)
- Fichiers créés : `supabase_espace_sponsor_etape1_tests.sql` (10 tests, 107 contrôles), `supabase_espace_sponsor_etape1_ANNULATION_NE_PAS_EXECUTER.sql` (verrouillé par défaut). Fichier modifié : `supabase_espace_sponsor_etape1_verification.sql` (partie 4, 3 contrôles P4 : aucune donnée ES-TEST restée, figurants revenus à leur plan). Sauvegardes : `backups/espace-sponsor-etape1-20261211/` (PLAN et vérification avant le bloc).
- Lecture prod avant écriture : blocs 2 et 3 **toujours pas appliqués** ; vérification prod : P1 19/19, P2 et P3 à false (normal), P4 3/3. `postgres` propriétaire de toutes les tables concernées et `bypassrls` ; `profiles_proteger_colonnes` ne filtre que `anon` / `authenticated` (le test peut changer le plan d'un figurant) ; le club de test a l'outil Finances ; messages d'erreur en anglais (`lc_messages`), d'où le contrôle des refus par code SQLSTATE `42501`.
- Mécanique des tests (écart avec le modèle `supabase_sponsors_tests.sql`) : pas de `BEGIN ... ROLLBACK` par test, mais un bloc par test qui finit toujours par une erreur volontaire `FIN_TEST` (tout est annulé, même si l'éditeur SQL enveloppe le fichier dans une seule transaction) ; résultats rangés dans une table temporaire et affichés par la dernière requête (une ligne par test, une ligne « RIEN ne reste », une ligne TOTAL). Relançable dans la même session (`create or replace` des fonctions temporaires).
- Figurants (aucun utilisateur créé, rien de conservé) : club de test (`0e341547…`), joueur de test (`7caeb888…`, sponsor A), éducateur de test (`75df7fba…`, sponsor B, puis staff « responsable buvette » sans droit, puis « autre club »). Données marquées `ES-TEST`, e-mails en `exemple.invalid`. Le contrôle F0 arrête tout si un bloc manque, si un figurant a changé de plan ou si des données ES-TEST existent déjà.
- Couverture : les 10 tests prévus, plus quelques ajouts (aperçu d'invitation, état « lien expiré » côté club sans lien redonné, remise en attente puis refus d'un compte, double création idempotente, SIRET avec espaces, un club ne peut pas créer de compte sponsor, création / suppression de fiche par le club toujours possibles, retrait d'accès qui annule aussi le lien en attente). Idempotence de la confirmation : vérifiée seulement dans la même transaction (même heure), limite assumée.
- Annulation : verrou (une ligne à changer à la main), refus s'il existe des comptes au plan `sponsor` (à décider cas par cas), tout en une transaction, contrôles finaux (md5 d'origine de `handle_new_user`, contrainte d'origine, 26 colonnes, droits table rétablis, 7 policies, rien de marqué).
- Essai local (Postgres jetable, maquette des blocs 1 à 3 + vraie fonction `sponsors_peut_acceder` de la prod, `staff_club`, `role_permissions`, `outil_ferme`, figurants aux mêmes identifiants) : 22/22. Tests 10/10 et base identique après (deux passages dans la même session) ; vérification P1 à P4 toute à true ; 4 pannes provoquées exprès détectées (anon exécute une fonction → T10 ; club écrit `contrat_version` → T08 ; déclencheur coupé → T06 et T07 ; rôle buvette avec droit → T09 non probant) ; annulation verrouillée telle quelle, refusée avec un compte sponsor, puis complète, la vraie fiche du club intacte, et le bloc 1 se relance ensuite (preuve du retour exact).
- Ordre pour Kevin : sauvegarde Supabase, bloc 2, bloc 3, puis Claude lance la vérification (P1 à P3 à true), puis Kevin lance `supabase_espace_sponsor_etape1_tests.sql` dans l'éditeur SQL (résultat attendu : TOTAL « 10 tests sur 10 réussis »), puis Claude relance la vérification (P4 à true).

### Bloc 5 (2026-12-11, Sonnet 5.5)
- Fichiers créés : `src/pages/RegisterSponsor.jsx`, `src/lib/secteursSponsor.js` (liste, messages, traduction des codes d'erreur), `src/lib/compteSponsor.js` (`assurerCompteSponsor` : lit `mon_compte_sponsor`, sinon crée le compte depuis les métadonnées d'inscription, idempotent), `src/pages/DashboardSponsor.jsx` (version d'accueil minimale : état du compte, « en cours de validation », « Aucun club ne vous a encore invité » ; **remplacée au bloc 6**).
- Fichiers modifiés (sauvegardes dans `backups/espace-sponsor-etape1-20261211/`) : `src/App.jsx` (routes `/register-sponsor` et `/sponsor`, aiguillage `plan === 'sponsor'`), `src/pages/PartenairePublic.jsx` (encart + bouton « Créer mon compte sponsor gratuit », rien d'autre). La route `/sponsor/invitation/:jeton` est laissée au bloc 7 (sa page n'existe pas encore).
- Écart : `/sponsor` est créée dès le bloc 5 (page minimale) pour qu'un sponsor inscrit n'arrive pas sur une page vide.
- Vérifié : `npm run build` OK. Aucune inscription réelle lancée par Claude (elle créerait un compte en prod que je ne peux pas effacer).

### Bloc 6 (2026-12-11, Sonnet 5.5)
- Fichiers créés : `src/components/espaceSponsor/MesClubs.jsx` (cartes : logo, nom, saison, statut, pastille « À confirmer », état vide), `FicheClubSponsor.jsx` (contrat, versé / reste dû, versements, contreparties avec état et preuve, documents, sélecteur de saison, bouton « Confirmer les termes » avec numéro de version, message si `CONTRAT_MODIFIE` puis rechargement, emplacements « Bientôt »), `formatSponsor.js` (formats), `PetitsElements.jsx` (pastille, logo). Fichier modifié : `src/pages/DashboardSponsor.jsx` (sauvegarde `backups/espace-sponsor-etape1-20261211/DashboardSponsor.bloc6.jsx`).
- Décision : la fiche s'ouvre par `/sponsor?fiche=ID` (et non par un état interne), pour que le bloc 7 puisse rediriger vers la fiche après l'acceptation d'une invitation. Les liens documents et preuves ne s'ouvrent que s'ils commencent par http(s). Couleur du club : seulement un hex valide, sinon le vert de la marque.
- Vérifié : `npm run build` OK, eslint sans erreur sur les fichiers touchés. **Pas testé à l'écran** : il faut un compte sponsor rattaché à une fiche, ce qui demande le bloc 7 (invitation) ; aucune donnée créée en prod par Claude.

### Bloc 7 (2026-12-11, Sonnet 5.5)
- Fichiers créés : `src/pages/SponsorInvitation.jsx` (aperçu, refus clair si expirée / utilisée / annulée / inconnue, compte autre que sponsor refusé, compte en attente : bouton désactivé, non connecté : jeton gardé dans `sessionStorage` puis connexion ou création de compte, acceptation puis redirection vers `/sponsor?fiche=ID`).
- Fichiers modifiés (sauvegardes `backups/espace-sponsor-etape1-20261211/*.bloc7.*`) : `GestionSponsors.jsx` (bloc « Espace sponsor » sur chaque fiche si `!readOnly` : e-mail pré-rempli depuis `contact_email`, lien à copier avec date d'expiration, boutons « Envoyer par e-mail » (`mailto:`) et « Envoyer par WhatsApp » (`wa.me`, sans numéro, `rel="noopener noreferrer"`), états invité / lien expiré / rattaché + termes confirmés ou à confirmer, « Retirer l'accès » ; un seul appel `etats_acces_sponsors` par chargement) ; `App.jsx` (route `/sponsor/invitation/:jeton`) ; `DashboardSponsor.jsx` (si un jeton attend dans `sessionStorage`, retour automatique vers l'invitation après connexion) ; `secteursSponsor.js` (messages des codes d'invitation).
- Décisions : le jeton est un uuid (contrôlé avant tout appel) ; si l'état d'accès ne peut pas être lu (droit refusé, fonction absente) le bloc reste masqué ; le staff en lecture seule ne voit pas le lien (règle du bloc 2) ; message d'invitation sans tiret, vouvoiement.
- Vérifié : `npm run build` OK ; eslint : les 5 problèmes restants existaient déjà avant (même nombre sur la sauvegarde). **Pas testé à l'écran** : il faut une session club et un compte sponsor réels, rien n'a été créé en prod par Claude.

### Bloc 8 (2026-12-11, Sonnet 5.5)
- Contrôles faits par Claude : vérification SQL sur la prod 34/34 (P1 à P4 toutes à true, aucune donnée ES-TEST restée) ; `npm run build` OK ; eslint sans erreur sur tous les fichiers de l'étape ; relecture du parcours invitation (déconnecté, connexion, retour automatique, acceptation) et de l'aiguillage connexion vers `/sponsor`.
- Défaut corrigé : le bouton « Plus tard » (et « Aller à mon espace ») de `SponsorInvitation.jsx` renvoyait vers `/sponsor`, qui rouvrait aussitôt l'invitation tant que le jeton restait gardé : boucle. Le jeton est maintenant oublié avant de quitter la page (sauvegarde `SponsorInvitation.bloc8.jsx`).
- Non fait par Claude (créerait des comptes et des fiches réels en prod, que je ne peux pas effacer) : les 13 parcours de la section 7. Ils restent à passer par Kevin, en commençant par 4, 5, 6, 8 et 13 (régression inscription joueur, éducateur, recruteur).
- Reste à finir : retours de Kevin sur les parcours ; test 9 (lien expiré) demande une instruction SQL que Claude fournira à la demande ; aucun commit, push ni déploiement sans « ok ».
- Clôture : parcours validés par Kevin (« fait ok », 2026-12-11). Étape 1 close. Rien n'est commité ni poussé : en attente d'un « commit et push » explicite.
