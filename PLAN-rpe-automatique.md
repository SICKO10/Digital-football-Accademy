# PLAN : RPE automatique (entraînements et matchs) + planning joueur

Écrit le 2027-01-02. Statut : **validé par Kevin le 2027-01-02** (décisions en section H). Lot 1 (SQL) : **en production**, vérification 17/17 lancée par Claude le 2027-01-02. Lot 2 : **fait côté Claude** (2027-01-02), à tester par Kevin sur `npm run dev` ; ne part en ligne qu'avec le lot 3. Lot 3 : **fait côté Claude** (2027-01-02, Sonnet 5.5), à tester par Kevin sur `npm run dev` ; les lots 2 et 3 partent en ligne ensemble. Lot 4 : **fait côté Claude** (2027-01-02, Sonnet 5.5), à tester par Kevin sur `npm run dev` ; part en ligne avec les lots 2 et 3. Lot 5 : **fait côté Claude** (2027-01-02, Sonnet 5.5), à tester par Kevin ; part en ligne avec les lots 2 à 4. Lot 6 : **fait côté Claude** (2027-01-02, Sonnet 5.5) ; reste les tests de Kevin, puis son ok pour commit, push et mise en ligne des lots 2 à 6.

Lancer un lot : `/bloc N PLAN-rpe-automatique.md` (session neuve par lot).

S'appuie sur `PLAN-charge-de-travail.md` (blocs 0 à 5 faits, commité en `1fcc9b5`) : le RPE de match **existe déjà** (colonne `match_id`, bouton sur la fiche du match, envoi automatique au score). Ce chantier réutilise la même table de demandes, le même formulaire et les mêmes droits. Aucun second système.

---

## A. Constat (code lu + production lue en lecture seule, le 2027-01-02)

### Ce qui existe déjà et qu'on réutilise

| Élément | Où | Ce qu'on en fait |
|---|---|---|
| Demandes de RPE (séance OU match) | table `seances_notes_demandes` (`entrainement_id` ou `match_id`, `statut` ouverte/fermee, `joueurs_cibles`) | On ajoute 2 colonnes : `auto`, `cibles_source`. |
| Réponses | `seances_notes_joueurs` (RPE, plaisir, mots) | Inchangée. Le formulaire `NoteSeanceForm` écrit toujours dedans. |
| « Je n'étais pas là » | `seances_notes_absences` | On ajoute `motif` (A, B ou M). |
| Réponse du joueur au sondage | `disponibilites` (statuts present, absent, blesse, malade, convoque ; une ligne par joueur et par séance ou par match) | C'est ici qu'on enregistre la déclaration A/B/M « déclarée par le joueur ». On ajoute `source`. |
| Appel de l'éducateur | `presences_entrainement` (statut par fiche joueur) | **Jamais modifié par le joueur.** |
| Règle « l'appel fait foi » | `statutPresenceEffectif` ([presence.js](src/lib/presence.js)) : l'appel prime, sinon la réponse au sondage | Déjà exactement la règle voulue : rien à recoder. |
| Convocations | `convocations` (par match) + `convocation_joueurs` (profils convoqués) | Pas utilisé pour viser (décision D3 : seuls les joueurs qui ont joué). |
| Feuille de match | `stats_match` (`a_participe`, `minutes`) | Sert à viser les joueurs qui ont joué, et aux minutes. |
| Réglages par équipe | `charge_travail_reglages` (éducateur + équipe, unique) | On y ajoute l'interrupteur : pas de nouvelle table de réglages. |
| Fenêtre bloquante joueur | [DashboardJoueur.jsx:3749](src/pages/DashboardJoueur.jsx#L3749) : plein écran, sans bouton fermer, « 1/N » | **Existe déjà.** On la remplace par une version complète (voir lot 3). |
| Messagerie interne | table `messages` (le joueur écrit déjà à un coach, [DashboardJoueur.jsx:1739](src/pages/DashboardJoueur.jsx#L1739)) | Repli si le numéro n'est pas visible. |
| Outil payant côté base | `public.a_outil(utilisateur, 'suivi_joueurs')` | La base vérifie elle-même que l'outil est actif. |

### Chiffres lus en production

- 5 demandes de RPE en tout, aucune automatique ; 1 ligne de réglages d'équipe.
- Entraînements : 707 avec une heure, 352 sans. Matchs : 109 avec une heure, 16 sans. Format des heures : toujours « 20:00 » ou « 20h00 », ou vide.
- Aucun déclencheur sur les tables `entrainements` ni `matchs_equipe` pour le RPE (seulement journal de suppression et date de mise à jour).

### Défauts de l'existant que ce chantier corrige au passage

1. **Joueur dans deux équipes** : le dashboard ne cherche les demandes que chez l'éducateur de la **première** équipe ([DashboardJoueur.jsx:736](src/pages/DashboardJoueur.jsx#L736)). Les demandes de la deuxième équipe ne bloquent jamais.
2. **Ordre** : la fenêtre montre la plus récente d'abord ; le brief demande la plus ancienne d'abord.
3. **Déconnexion et langue inaccessibles** pendant le blocage (la fenêtre couvre tout le menu).

### Point de sécurité trouvé (hors chantier)

Le téléphone déjà saisi dans « Mon profil » éducateur n'est pas assez protégé pour servir ici (détail donné dans la conversation, pas dans ce fichier : dépôt public). Le numéro « pour mes joueurs » est donc stocké **à part**, avec sa propre règle d'accès.

---

## B. Principe retenu : sans tâche planifiée

Pas de cron. Tout se calcule **à la lecture**, dans une fonction de la base :

1. L'éducateur allume l'interrupteur de l'équipe. La base note l'heure d'activation (`rpe_auto_depuis`, heure du serveur, pas du téléphone).
2. Quand un joueur de l'équipe ouvre son dashboard (ou quand l'éducateur ouvre son suivi), la fonction regarde les séances et matchs de l'équipe dont **l'heure d'envoi est passée** et qui n'ont pas encore de demande, et **crée** la demande à ce moment-là, avec la liste des joueurs visés figée selon l'appel ou la feuille de match **de cet instant**.
3. Elle renvoie ensuite au joueur ses demandes en attente.

Analogie : au lieu d'un facteur qui passe à heure fixe, c'est la boîte aux lettres qui se remplit quand on l'ouvre, avec tout ce qui aurait dû arriver depuis.

Conséquence : **pas de notification à l'heure pile** (le joueur voit la fenêtre à sa prochaine ouverture de l'app). Une notification exacte demanderait un cron (voir décision D5).

Pourquoi pas un déclencheur sur `entrainements` : cette table sert à tout (1 059 séances, calendrier, plans, fiches). Une erreur dans un déclencheur bloquerait l'enregistrement des séances. Le calcul à la lecture ne touche à rien de l'existant.

### Heure d'envoi : `rpe_heure_envoi(date, heure)`

- Heure renseignée (« 20:00 » ou « 20h00 ») : heure de début à Paris **+ 2 heures réelles**.
- Heure vide ou illisible : **le lendemain à 00:00, heure de Paris**.
- Calcul fait par PostgreSQL avec le fuseau `Europe/Paris` (changements d'heure gérés par la base). Recopié à l'identique dans `src/lib/rpeAuto.js` pour l'affichage (« demandé à 22:00 »), avec tests.
- Recalculée à chaque lecture depuis la séance : une séance **déplacée** garde une heure d'envoi juste sans rien mettre à jour.

---

## C. Schéma SQL exact (lot 1)

Fichiers : `supabase_rpe_automatique.sql`, `supabase_rpe_automatique_verification.sql`, et le fichier d'annulation habituel (bloqué par sa première ligne, jamais commité).

Tout dans une transaction, précédé des contrôles « ARRÊT » : tables et colonnes attendues présentes, nouvelles colonnes pas déjà là, fonction `a_outil` présente, aucune valeur de `disponibilites.statut` hors liste, aucune demande automatique existante.

### C1. Colonnes ajoutées (aucune supprimée, aucune renommée)

```sql
-- Réglages d'équipe (table existante)
alter table public.charge_travail_reglages
  add column rpe_auto boolean not null default false,
  add column rpe_auto_depuis timestamptz;

-- Demandes (table existante)
alter table public.seances_notes_demandes
  add column auto boolean not null default false,
  add column cibles_source text
    check (cibles_source in ('appel','equipe','feuille'));

create unique index seances_notes_demandes_auto_un_par_seance
  on public.seances_notes_demandes (entrainement_id)
  where auto and entrainement_id is not null;
-- (le match a déjà son index unique)

-- Absences déclarées (table existante) : null = anciennes absences
alter table public.seances_notes_absences
  add column motif text check (motif in ('A','B','M'));

-- Sondage (table existante) : qui a écrit la ligne
alter table public.disponibilites
  add column source text not null default 'sondage'
    check (source in ('sondage','rpe'));
```

Droits de colonne : les nouvelles colonnes ne sont écrites que par les fonctions ci-dessous (`SECURITY DEFINER`). Pour `charge_travail_reglages.rpe_auto`, l'éducateur écrit directement (règle propriétaire existante) : `GRANT update (rpe_auto)` ajouté si la table a des droits par colonne (vérifié dans les contrôles ARRÊT). `rpe_auto_depuis` n'est jamais écrit par le client.

### C2. Déclencheur sur la petite table de réglages seulement

`charge_travail_reglages_rpe_auto_depuis` (BEFORE INSERT OR UPDATE) : quand `rpe_auto` passe à vrai, `rpe_auto_depuis := now()` ; quand il passe à faux, on garde la date (historique). Toute valeur envoyée par le client pour `rpe_auto_depuis` est ignorée.

### C3. Nouvelle table : numéro pour les joueurs

```sql
create table public.educateur_contact_joueurs (
  educateur_id uuid primary key references auth.users(id) on delete cascade,
  telephone text check (telephone ~ '^\+[1-9][0-9]{7,14}$'),
  visible_joueurs boolean not null default false,
  updated_at timestamptz not null default now()
);
```

RLS active ; une seule règle : l'éducateur lit et écrit **sa** ligne (`educateur_id = auth.uid()`), rôle `authenticated`. `REVOKE ALL` pour `anon` et `PUBLIC`. Personne d'autre ne lit la table directement.

### C4. Fonctions

Toutes : `SECURITY DEFINER`, `set search_path = ''`, noms qualifiés (`public.`), `REVOKE ALL ... FROM PUBLIC, anon`, `GRANT EXECUTE ... TO authenticated` (sauf la fonction interne).

| Fonction | Appelée par | Rôle |
|---|---|---|
| `rpe_heure_envoi(p_date date, p_heure text) → timestamptz` | les autres fonctions, tests | Calcul de la section B. Fonction pure (pas de `SECURITY DEFINER` nécessaire, `search_path` vide quand même). |
| `rpe_auto_creer(p_educateur uuid, p_club_categorie uuid)` | **interne seulement** (aucun `GRANT`) | Crée les demandes manquantes d'une équipe (C5). |
| `rpe_mes_demandes() → table` | le joueur | Crée ce qui manque dans **toutes** ses équipes, puis renvoie ses demandes en attente, de la plus ancienne à la plus récente (C6). |
| `rpe_declarer(p_demande uuid, p_code text)` | le joueur | P, A, B ou M (C7). |
| `telephone_coach(p_educateur uuid) → text` | joueur, parent | Le numéro, seulement si la case est cochée et si l'appelant est joueur affilié accepté de cet éducateur, ou parent accepté d'un tel joueur. Sinon `null`. |
| `rpe_suivi_equipe(p_club_categorie uuid, p_depuis date) → table` | l'éducateur propriétaire | Une ligne par demande et par joueur visé : statut (répondu, A, B, M, sans réponse, écarté par l'appel), heure d'envoi, discordance appel / déclaration. Lance d'abord `rpe_auto_creer` pour son équipe. Rien si l'appelant n'est pas le propriétaire. |

### C5. Création d'une demande automatique (`rpe_auto_creer`)

Conditions, toutes nécessaires :
- réglage de l'équipe : `rpe_auto = true` ;
- outil « Suivi des joueurs » ouvert pour l'éducateur (même règle que `outil_ferme`, appliquée à l'éducateur de l'équipe, pas à l'appelant) ;
- séance ou match de **cet éducateur et de cette équipe** ;
- `rpe_heure_envoi(...) <= now()` **et** `>= rpe_auto_depuis` (rien pour les séances d'avant l'activation) ;
- aucune demande existante pour cette séance ou ce match (manuelle ou automatique, ouverte ou fermée).

Joueurs visés, figés à la création :

| Cas | Joueurs visés | `cibles_source` | Question affichée |
|---|---|---|---|
| Entraînement, appel fait (au moins un statut saisi) | présents à l'appel (statut `present`) | `appel` | « Comment s'est passée la séance ? » |
| Entraînement, appel pas fait | tous les joueurs affiliés acceptés de l'équipe, **sauf** ceux qui ont répondu absent / blessé / malade / convoqué au sondage (décision D2) | `equipe` | « Étais-tu à la séance ? » |
| Match, feuille de match remplie | **seulement** les joueurs qui ont joué (règle existante `aJoue`) | `feuille` | « Comment s'est passé le match ? » |
| Match, feuille pas encore remplie | **aucune demande** : elle part dès que la feuille est remplie (si l'heure d'envoi est passée), et au plus tard pour un match des 7 derniers jours, comme l'envoi au score actuel | | |

Titre au même format que les demandes manuelles (« Séance du lundi 4 janvier 2027 », « Match contre X, samedi 9 janvier 2027 »). `statut = 'ouverte'`, `auto = true`. Insertion avec `on conflict do nothing` (deux joueurs qui ouvrent l'app en même temps ne créent pas deux demandes).

Liste vide (personne de visé) : la demande est quand même créée, vide, pour ne pas recalculer à chaque ouverture.

### C6. Demandes en attente d'un joueur (`rpe_mes_demandes`)

Renvoie les demandes (automatiques **et** manuelles) :
- `statut = 'ouverte'` ;
- le joueur est dans `joueurs_cibles` (ou liste vide d'origine `null` pour les 4 anciennes demandes manuelles, comme aujourd'hui) ;
- affiliation **acceptée** du joueur à l'équipe de la demande (un joueur parti de l'équipe n'est plus bloqué) ;
- séance ou match **toujours existant** (séance supprimée : la demande disparaît pour tous) ;
- pour une demande automatique : heure d'envoi recalculée passée (séance repoussée dans le futur : la demande se cache jusqu'à la nouvelle heure) ;
- pas déjà de réponse ni d'absence déclarée ;
- **écartée si l'appel ou la feuille de match, saisis après coup, disent que le joueur n'était pas là** (absent, blessé, malade, convoqué ailleurs, ou n'a pas joué) : l'appel de l'éducateur fait foi et débloque le joueur.

Colonnes renvoyées : `id`, `type` (seance/match), `entrainement_id`, `match_id`, `educateur_id`, nom de l'équipe, titre, **date et heure actuelles** de la séance ou du match, `question_presence` (vrai si `cibles_source` vaut `equipe`), heure d'envoi. Tri : heure d'envoi croissante (la plus ancienne d'abord), les manuelles à leur date de création.

### C7. Déclaration P / A / B / M (`rpe_declarer`)

Vérifie que la demande fait partie de ce que `rpe_mes_demandes` renverrait pour l'appelant, puis :
- **P** : met à jour le sondage du joueur (`disponibilites`, statut `present`, `source = 'rpe'`) pour cette séance ou ce match. Appelée juste après l'envoi du formulaire RPE (qui écrit la réponse comme aujourd'hui).
- **A / B / M** : ligne dans `seances_notes_absences` avec `motif`, et sondage du joueur mis à `absent` / `blesse` / `malade` avec `source = 'rpe'`.
- **Jamais** d'écriture dans l'appel de l'éducateur (`presences_entrainement`). Si l'appel est déjà fait, il reste prioritaire partout (règle `statutPresenceEffectif`) ; la déclaration reste visible pour l'éducateur comme information.
- Aucune information de santé détaillée : seulement la lettre. Rien n'est créé dans Santé (le chantier « blessure via sondage » passe par une autre fonction, appelée seulement depuis le sondage).

### C8. Droits existants

Les règles actuelles des trois tables de RPE **ne changent pas** (le joueur lit les demandes qui le visent, écrit sa réponse, l'éducateur lit les siennes). La demande automatique a une vraie liste de joueurs visés, donc tout l'existant (formulaire, vue Charge de travail, ressenti collectif du club) la voit comme une demande normale.

### C9. Fichier de vérification (lecture seule, lancé par Claude après ton « fait »)

Colonnes, contrainte, index et déclencheur présents ; RLS active sur la nouvelle table avec une seule règle ; aucun droit `anon` ; fonctions en `SECURITY DEFINER` avec `search_path` vide et sans droit `PUBLIC`/`anon` ; `rpe_auto_creer` non exécutable par `authenticated` ; nombres de demandes, réponses, absences et lignes de sondage identiques avant / après ; `rpe_heure_envoi` sur 8 cas fixes (ceux des tests JS).

### C10. Test avant de te donner le SQL

Sur une base Postgres jetable en local (copie des tables, règles et droits de production, comme pour la charge de travail) : fichier passé deux fois sans erreur, puis les scénarios de la section F, puis annulation et réapplication propres.

---

## D. Écrans

### Lot 2 : interrupteur (éducateur)

**Endroit retenu (D1) : l'écran RPE de l'éducateur**, c'est-à-dire la vue « Par séance » de Charge de travail ([RessentiParSeance.jsx](src/components/prepphysique/RessentiParSeance.jsx), dans l'outil payant « Suivi des joueurs »), en tête de l'écran, pour l'équipe affichée. Le suivi du lot 5 est au même endroit : l'éducateur règle et surveille au même endroit. Le réglage est enregistré dans `charge_travail_reglages` (même ligne que les autres réglages RPE de l'équipe).

- Interrupteur « Demander le RPE automatiquement (entraînements et matchs, toute la saison) ».
- Phrase sous l'interrupteur : « 2 heures après le début de chaque entraînement et de chaque match (le lendemain à minuit si l'heure n'est pas renseignée), tes joueurs présents à la séance ou ayant joué le match doivent donner leur ressenti avant d'accéder à leur espace. Les absents, blessés et malades notés à l'appel ne sont pas sollicités. Tu peux annuler une demande à tout moment. »
- Quand l'interrupteur est actif, l'ancien réglage « envoi au score » est grisé avec « Inclus dans la demande automatique » (une seule demande par match, la base l'impose déjà).
- **Annuler une demande précise** :
  - demande déjà partie : l'action existante « Annuler » du menu de la séance ou du match (statut fermée, disparaît pour tous et débloque) ;
  - séance ou match à venir : nouvelle action « Ne pas demander le RPE » dans le même menu : crée la demande d'avance en statut fermée, la base n'en créera pas d'autre ; « Rétablir » la supprime (seulement si elle n'a aucune réponse).
- Petit badge « RPE auto » sur les séances et matchs concernés (calendrier de l'éducateur), pour qu'il sache ce qui va partir.

Fichiers : [RessentiParSeance.jsx](src/components/prepphysique/RessentiParSeance.jsx), [ChargeTravailEquipe.jsx](src/components/prepphysique/ChargeTravailEquipe.jsx) (passage des réglages), [DashboardEducateur.jsx](src/pages/DashboardEducateur.jsx) (menus séance et match seulement), nouveau `src/lib/rpeAuto.js`, [translations.js](src/lib/translations.js).

### Lot 3 : fenêtre bloquante (joueur)

Nouveau `src/components/rpe/FenetreRpeObligatoire.jsx` qui **remplace** l'overlay actuel de [DashboardJoueur.jsx:3749](src/pages/DashboardJoueur.jsx#L3749) et `chargerNotesSeanceEnAttente` (remplacé par `rpc('rpe_mes_demandes')`, chargé pour **toutes** les équipes, au démarrage et au retour sur l'app).

- Plein écran, impossible à fermer (pas de croix, pas de clic à côté, touche Échap sans effet).
- En haut : « 1 / 3 », choix de la langue, « Se déconnecter ». Rien d'autre n'est accessible.
- Pour chaque demande : type (Entraînement / Match), équipe si le joueur en a deux, jour, date, heure ; puis la question (« Étais-tu à la séance ? » ou « Comment s'est passée la séance ? »).
- Quatre gros boutons : **P** Présent, **A** Absent, **B** Blessé, **M** Malade (lettre + mot écrit, couleur jamais seule, 48 px de haut minimum).
  - **P** : ouvre `NoteSeanceForm` tel quel (RPE 0 à 10, plaisir, mot), avec une option pour masquer son propre bouton « Je n'étais pas là » (déjà couvert par A/B/M). Après l'envoi : `rpe_declarer(P)`, demande suivante.
  - **A, B, M** : `rpe_declarer`, puis écran « C'est noté » avec « Prévenir mon coach sur WhatsApp » et « Par SMS » (lot 4), et « Continuer ». La demande est traitée dès l'enregistrement, même sans envoyer de message.
- Les demandes manuelles passent dans la même fenêtre (décision D6).
- Comptes parents : jamais bloqués (le blocage ne concerne que l'espace du joueur lui-même).
- Tokens `useColors`, clair et sombre, 375 px : boutons P A B M en grille 2 × 2.

### Lot 4 : numéro de l'éducateur + liens

- « Mon profil » éducateur ([DashboardEducateur.jsx:13427](src/pages/DashboardEducateur.jsx#L13427), même écran) : bloc « Téléphone pour mes joueurs » : champ au format international (aide « +33 6 12 34 56 78 », espaces acceptés puis retirés, refus clair si invalide), case « Visible par mes joueurs » décochée par défaut, phrase « Seuls tes joueurs et leurs parents le voient, seulement si la case est cochée. » Enregistré dans la nouvelle table, pas dans le profil.
- Fenêtre joueur, après A/B/M : `rpc('telephone_coach')`.
  - Numéro visible : `https://wa.me/<numéro sans +>?text=<message>` et `sms:<numéro>?&body=<message>`.
  - Message : « Bonjour coach, je n'étais pas à la séance du lundi 4 janvier (blessé) : » (« au match du … » pour un match ; absent / blessé / malade traduits), encodé.
  - Pas de numéro : « Envoyer un message à mon coach » (messagerie interne existante, table `messages`, même texte pré-rempli, le joueur complète et envoie). Si l'envoi échoue : seulement « C'est noté ».
- Fonctions pures dans `rpeAuto.js` (liens, message) + tests.

### Lot 5 : suivi éducateur

Dans [RessentiParSeance.jsx](src/components/prepphysique/RessentiParSeance.jsx) (écran « Par séance » de Charge de travail), via `rpc('rpe_suivi_equipe')` :
- pour chaque séance / match : « 14 réponses · 3 A/B/M déclarés · 4 sans réponse » ; liste dépliable : qui a répondu, qui a déclaré A, B ou M, qui n'a pas répondu **et depuis quand** (« depuis 2 jours ») ;
- discordance : si l'appel dit présent et le joueur a déclaré absent (ou l'inverse), pastille « Déclaré : Absent » à côté du statut de l'appel, avec « L'appel fait foi » ;
- en haut : **taux de réponse de l'équipe sur la saison** (réponses ÷ demandes reçues, les A/B/M comptent comme réponses).
- Dans l'appel de la séance : les lignes sans statut saisi mais avec une déclaration du joueur affichent « Déclaré par le joueur : Blessé » (lecture de `disponibilites.source = 'rpe'`, déjà chargée par l'écran).

### Lot 7 (optionnel, seulement après validation des lots 1 à 6) : planning de la semaine joueur

- Une seule étiquette par séance « Ta réponse : Présent » (couleur du statut), qui se touche pour changer ; « Convoqué » en badge à part.
- Jour actuel mis en avant, jours sans événement plus discrets, pas de barre de défilement visible ; liste verticale des jours sur téléphone.
- Fichiers : [SondageSemaine.jsx](src/components/SondageSemaine.jsx) (mode joueur) et éventuellement [PlanningSemaineWidget.jsx](src/components/PlanningSemaineWidget.jsx). Plan détaillé de ce lot écrit au moment de le lancer.

Tous les textes : `t(clé, lang)`, clés `rpe_auto_*`, 6 langues, tutoiement, pas de tiret long.

---

## E. Lots

| Lot | Contenu | Modèle / effort | Fin du lot |
|---|---|---|---|
| 1 | SQL : 3 fichiers, testés sur base locale jetable. **Fait côté Claude, SQL à appliquer.** | Opus, `/effort high` | Tu lances la sauvegarde puis le SQL ; Claude lance la vérification en lecture |
| 2 | `rpeAuto.js` + tests (heure d'envoi) ; interrupteur ; « Ne pas demander le RPE » ; badge. **Fait côté Claude.** | Sonnet, high | `npm test`, `npm run build`, liste de tests sur `npm run dev` |
| 3 | Fenêtre bloquante P/A/B/M, toutes équipes, langue + déconnexion | Sonnet, high | Idem, ordinateur + 375 px, clair + sombre |
| 4 | Numéro éducateur + WhatsApp / SMS / messagerie. **Fait côté Claude.** | Sonnet, medium | Idem |
| 5 | Suivi éducateur + taux saison + mention dans l'appel. **Fait côté Claude.** | Sonnet, high | Idem |
| 6 | Traductions relues, tutoriel Charge de travail complété, clôture, liste de tests finale. **Fait côté Claude.** | Sonnet, medium | Liste de tests pour Kevin |
| 7 | (optionnel) Planning de la semaine joueur. **Fait côté Claude.** | Sonnet, medium | Après ton ok sur 1 à 6 |

Avant chaque modification : copie dans `backups/rpe-automatique-<AAAAMMJJ>/`. Aucun commit, push ni déploiement. `npm run build` et `npm test` à chaque lot (10 échecs déjà connus dans les tests abonnements / outils / Stripe, à ne pas confondre).

**Ordre de mise en ligne** : SQL (lot 1) d'abord, il ne change rien tant que personne n'allume l'interrupteur. Les lots 2 et 3 doivent partir **ensemble** (sinon un interrupteur allumé sans nouvelle fenêtre ferait bloquer les joueurs par l'ancienne fenêtre, sans P/A/B/M).

---

## F. Cas limites et tests

### Tests unitaires `tests/rpeAuto.test.js` (heure d'envoi, comparés à PostgreSQL sur la base locale)

1. « 20:00 » un mardi d'hiver → 22:00 Paris (21:00 UTC).
2. « 20h30 » un jour d'été → 22:30 Paris (20:30 UTC).
3. Pas d'heure → lendemain 00:00 Paris (23:00 UTC la veille en hiver, 22:00 UTC en été).
4. « 23:15 » → 01:15 le lendemain (passage à minuit).
5. Dernier dimanche de mars 2027 (28/03), « 01:30 » → 04:30 heure d'été (2 heures réelles, l'heure saute).
6. Dernier dimanche d'octobre 2027 (31/10), « 02:30 » (heure qui existe deux fois) → règle de PostgreSQL mesurée en local et reproduite.
7. Pas d'heure la veille d'un changement d'heure (27/03/2027) → 00:00 Paris le 28 (23:00 UTC).
8. Heure illisible (« ?? », « 25:00 ») → traitée comme vide.
Plus : liens WhatsApp / SMS (numéro avec espaces, accents et apostrophes encodés), message séance / match × A / B / M, validation du numéro.

### Scénarios SQL (base locale jetable)

| Cas | Attendu |
|---|---|
| Interrupteur éteint | Aucune demande créée. |
| Activation en cours de saison | Rien pour les séances dont l'heure d'envoi est avant l'activation. |
| Désactivation | Plus de nouvelles demandes ; celles déjà créées restent. Réactivation : reprend à la nouvelle date, pas de rattrapage. |
| Outil « Suivi des joueurs » fermé | Plus de création. Les demandes déjà parties restent (l'éducateur peut les annuler). |
| Avant l'heure d'envoi | Rien de visible. |
| Deux joueurs ouvrent l'app en même temps | Une seule demande. |
| Demande manuelle déjà faite pour la séance | Pas de demande automatique en plus. |
| Appel fait | Seuls les présents sont visés. Absent / blessé / malade / convoqué : rien. |
| Appel pas fait | Toute l'équipe sauf non-présents au sondage ; question « Étais-tu à la séance ? ». |
| Appel fait **après** la création | Les joueurs notés absents / blessés / malades sont débloqués aussitôt. |
| Match avec feuille | Seulement les joueurs ayant joué. |
| Match sans feuille | Aucune demande ; elle part quand la feuille est remplie (match des 7 derniers jours au plus). |
| Joueur dans deux équipes | Demandes des deux équipes, plus ancienne d'abord, nom de l'équipe affiché. |
| Joueur qui quitte l'équipe (affiliation plus acceptée) | Plus bloqué par cette équipe. |
| Joueur arrivé après la création | Pas sollicité pour les séances passées. |
| Séance déplacée plus tard après création | Demande cachée jusqu'à la nouvelle heure ; date et heure affichées = les nouvelles. Réponses déjà données gardées. |
| Séance supprimée | Demande disparaît pour tous (joueurs débloqués). Réponses déjà données gardées en base. |
| Match supprimé | Demande supprimée avec le match (règle existante). |
| Éducateur annule une demande | Disparaît pour tous, débloque. |
| « Ne pas demander le RPE » sur une séance à venir | Aucune demande ne part ; « Rétablir » la fait partir normalement. |
| Déclaration A / B / M | Ligne d'absence avec motif + sondage mis à jour (`source = 'rpe'`) ; appel de l'éducateur jamais modifié. |
| Appel présent, joueur déclare absent | L'appel reste « présent » dans les chiffres ; la déclaration est visible par l'éducateur. |
| Joueur d'une autre équipe ou autre compte | Ne voit rien, ne peut rien déclarer, ne lit pas le numéro. |
| Numéro, case décochée | `telephone_coach` renvoie vide même pour ses joueurs. |
| Numéro, case cochée | Lisible par ses joueurs affiliés et leurs parents ; vide pour tout autre compte. |
| Sans compte connecté | Aucun accès à rien. |

### À ne pas casser (vérifié à chaque lot)

Demande manuelle de RPE (séance et match), envoi au score, vue Charge de travail et fiche joueur, ressenti par séance, ressenti collectif du club, appel et taux de présence, sondage de la semaine, convocations, déclaration de blessure par le sondage.

---

## G. Risques

1. **Accumulation** : un joueur qui ne se connecte pas pendant un mois peut trouver « 1 / 12 » (choix validé : blocage sans limite). Chaque demande se traite en quelques secondes (A en deux touches).
2. **Pas de notification à l'heure pile** sans cron (décision D5).
3. **Liste figée à la première ouverture** après l'heure d'envoi : si l'appel est fait après, les absents sont débloqués, mais un joueur noté présent après coup (et absent de la liste) n'est pas ajouté. Proposé : l'accepter pour ce chantier (cas rare).
4. **Co-éducateurs** : comme aujourd'hui, la demande appartient à l'éducateur qui a créé la séance ; l'interrupteur se règle par éducateur et par équipe.
5. **Renforts** d'une autre équipe : pas sollicités (même règle que le RPE de match actuel).
6. **Séances de catégorie du club** (sondage de catégorie) : hors périmètre, seules les séances et matchs de l'équipe de l'éducateur sont concernés.

---

## H. Décisions de Kevin (2027-01-02)

- **D1. Interrupteur** : dans l'écran RPE de l'éducateur (vue « Par séance » de Charge de travail), donc dans l'outil « Suivi des joueurs ».
- **D2. Appel pas fait** : ceux qui ont répondu absent / blessé / malade / convoqué au sondage ne sont pas sollicités.
- **D3. Match** : seulement les joueurs qui ont joué (feuille de match). Sans feuille, pas de demande tant qu'elle n'est pas remplie. Choix de Claude à confirmer au lot 1 : même limite de 7 jours que l'envoi au score actuel, pour qu'une feuille remplie très tard ne relance pas les joueurs sur un vieux match.
- **D4. Activation en cours de saison** : sans rattrapage.
- **D5. Notification** : aucune tâche planifiée ; la fenêtre apparaît à la prochaine ouverture.
- **D6. Demandes manuelles** : elles passent aussi dans la nouvelle fenêtre P/A/B/M.

---

## J. Reste à finir

- Lot 1 : Kevin lance `~/Sauvegardes-DigitalFootball/sauvegarder.sh`, puis `supabase_rpe_automatique.sql` dans l'éditeur SQL de Supabase, puis dit « fait » ; Claude lance `supabase_rpe_automatique_verification.sql` en lecture (17 contrôles). Le SQL ne change rien pour personne tant qu'aucun interrupteur n'est allumé (l'écran arrive au lot 2).
- Lot 2 : tests écran par Kevin sur `npm run dev` avec le compte éducateur test (liste dans le compte rendu du lot 2) ; ne pas mettre en ligne avant le lot 3.
- Lot 3 : tests écran par Kevin (liste dans le compte rendu du lot 3). Fait : `rpe_declarer(P)` appelé après le formulaire (erreur ignorée). Pas encore fait : rien de bloquant ; la mention « Déclaré par le joueur » dans l'appel est au lot 5.
- Lot 4 : tests écran par Kevin (liste dans le compte rendu du lot 4). Pas de lien WhatsApp ni SMS vérifié sur un vrai téléphone (à faire par Kevin). Le numéro du champ « Téléphone » historique du profil reste séparé (voir hors chantier).
- Lot 5 : tests écran par Kevin (liste dans le compte rendu du lot 5). Aucun SQL : la fonction `rpe_suivi_equipe` est déjà en production (lot 1).
- Lots 2 à 5 : mise en ligne ensemble, seulement sur ton ok (un push sur main = production).
- Hors chantier : le téléphone du profil éducateur (voir la conversation du 2027-01-02) ; droits trop larges sur la table du sondage pour les visiteurs non connectés (les règles d'accès protègent les lignes, mais à resserrer dans un chantier sécurité).

## I. Journal

- 2027-01-02 · Opus 5.5. Lecture du code (demandes séance et match, envoi au score, fenêtre joueur, formulaire, présences, sondage, convocations, profil éducateur, messagerie) et de la production en lecture seule (structure, règles d'accès, index, déclencheurs, statuts, formats d'heure). Plan écrit. Aucun fichier de code modifié, aucune écriture en base.
- 2027-01-02 · Opus 5.5. Décisions D1 à D6 reçues et reportées (sections C5, D, F, H). Plan validé.
- 2027-01-02 · Opus 5.5 · effort high. Lot 1. Définitions relues en production (lecture seule) : `a_outil`, `outil_ferme`, `est_parent_accepte_de`, contraintes, droits, index, colonnes de `stats_match`, `club_categories`, `convocation_joueurs`. Écrit `supabase_rpe_automatique.sql`, `supabase_rpe_automatique_verification.sql` et le fichier d'annulation (bloqué par sa première ligne ; partie A arrête le mécanisme sans perte, partie B refuse s'il y a des données). Testé sur une base Postgres 17 jetable (copie simplifiée des tables, règles et droits de production) : fichier passé deux fois sans erreur ; 66 scénarios sur 66 conformes (liste de la section F, plus : date d'activation non modifiable par le téléphone, joueur sans compte jamais visé, « non saisi » à l'appel traité comme pas d'appel, parent qui lit le numéro, ancien joueur qui ne le lit pas, pré-annulation) ; vérification 17/17 ; contrôle ARRÊT sur une base vide qui bloque tout ; annulation puis réapplication propres (17/17). Contrôles « ARRÊT » seuls lancés sur la production dans une transaction annulée : conformes, rien écrit.
  Écarts au plan : deux fonctions internes en plus (`rpe_date_fr` pour les titres en français, `rpe_demande_en_attente`, règle unique partagée par la fenêtre et la déclaration) ; plus de source `convocation` (décision D3) ; un joueur visé doit avoir son affiliation reliée à la fiche de cette équipe (plus précis que la demande manuelle, utile pour un joueur qui change d'équipe) ; « l'appel ou la feuille débloquent après coup » s'applique aux demandes automatiques seulement, les demandes manuelles gardent leur règle d'aujourd'hui, sauf qu'elles disparaissent aussi si la séance ou le match est supprimé ; `rpe_heure_envoi` ouverte aux comptes connectés (calcul pur, utile à l'écran). Aucun droit par colonne à ajouter : les tables touchées ont des droits par table.
- 2027-01-02 · Opus 5.5 (lot prévu en Sonnet, session non changée) · lot 2. Vérification du lot 1 lancée en lecture sur la production : 17/17. Écrit `src/lib/rpeAuto.js` (heure d'envoi, état « prévu / évité », ligne de pré-annulation) et `tests/rpeAuto.test.js` (10 tests) ; calcul comparé à `rpe_heure_envoi` de la base sur 880 cas (les deux changements d'heure 2027 balayés au quart d'heure) : 880/880 identiques. Interrupteur en tête de Charge de travail > Par séance (seule la colonne `rpe_auto` est envoyée, la base pose la date) ; « Activé le … » affiché ; l'envoi au score est grisé avec « Inclus dans la demande automatique ». Menus séance, match à venir et résultat : « Ne pas demander le RPE » / « Rétablir le RPE automatique » ; badges « RPE auto » (heure d'envoi au survol) et « RPE non demandé ». `npm test` : 826 réussis, 10 échecs déjà connus ; `npm run build` réussi ; aucune nouvelle alerte ESLint ; rendu serveur de l'écran Par séance vérifié (interrupteur allumé et éteint, français et allemand). Pas de test connecté dans le navigateur (pas d'identifiants) : liste de tests donnée à Kevin. Aucune écriture en base, aucun commit.
  Écarts : (1) avec l'interrupteur allumé, l'envoi au score ne crée plus de demande manuelle (la demande automatique s'en charge, sans notification, décision D5) ; (2) « Ne pas demander » est proposé dès que la demande partira seule, y compris si l'heure d'envoi est passée mais qu'aucun joueur n'a encore ouvert l'app ; (3) badge « RPE non demandé » ajouté pour voir les séances évitées ; (4) une séance évitée n'apparaît pas dans la liste du ressenti ; (5) un match de plus de 7 jours n'est jamais « prévu » (même règle que la base) ; (6) rien d'automatique n'est affiché quand l'outil Suivi des joueurs est fermé ou pour un compte qui consulte un autre éducateur.
- 2027-01-02 · Sonnet 5.5 (modèle prévu) · effort high · lot 3. Nouveau `src/components/rpe/FenetreRpeObligatoire.jsx` (plein écran sans fermeture, compteur « 1 / N », 6 drapeaux de langue, « Déconnexion », question « Étais-tu à la séance ? » ou « Comment s'est passée... », 4 boutons P A B M en grille 2 × 2 de 72 px, étape « C'est noté », bouton « Changer de réponse » depuis le formulaire). `NoteSeanceForm` : 2 options (`masquerAbsence`, `masquerEntete`), comportement inchangé par défaut. `DashboardJoueur.jsx` : ancien overlay et ancienne lecture directe des tables remplacés par `rpc('rpe_mes_demandes')`, chargé pour toutes les équipes dès la connexion et à chaque retour sur l'app (`visibilitychange`), quel que soit l'onglet ; jamais en lecture seule (parent, éducateur qui consulte) ; le joueur sans équipe n'est pas concerné (la base ne renvoie rien). 16 clés `rpe_fen_*` en 6 langues. `npm test` : 826 réussis, 10 échecs déjà connus (inchangé) ; `npm run build` réussi ; ESLint : aucune erreur nouvelle (les erreurs restantes de DashboardJoueur existaient avant) ; rendu serveur vérifié en français et en allemand (11 boutons, textes, heure « 20:00 »). Pas de test connecté dans le navigateur (pas d'identifiants). Aucune écriture en base, aucun commit.
  Écarts : (1) la première ligne du plan disait « Échap sans effet » : il n'y a aucun gestionnaire de fermeture, donc rien à neutraliser ; (2) la fenêtre est opaque (fond du thème) et non plus floutée, pour que rien derrière ne soit touchable ; (3) les textes du formulaire RPE lui-même (« Envoyer ma note », « Notion de plaisir ») restent en français comme avant : hors périmètre, à traduire dans un lot à part ; (4) la demande d'un match affiche « Étais-tu au match ? » seulement si la base pose `question_presence`.
- 2027-01-02 · Sonnet 5.5 (modèle prévu) · effort medium · lot 4. `rpeAuto.js` : `normaliserTelephone` (espaces, points, tirets, parenthèses retirés ; « 00 » devient « + » ; format international strict comme la base ; saisie vide = effacer), `lienWhatsapp`, `lienSms` (`sms:<numéro>?&body=`), `assemblerMessage` ; 5 tests ajoutés (15/15 dans `tests/rpeAuto.test.js`). Nouveau `src/components/rpe/TelephonePourMesJoueurs.jsx` dans Mon profil éducateur (carte sous Diplôme, masquée pour un compte qui consulte un autre éducateur) : champ, case « Visible par mes joueurs » décochée par défaut, bouton Enregistrer propre (le bouton du profil ne touche pas à ce numéro), écriture dans `educateur_contact_joueurs`. `FenetreRpeObligatoire` : après A / B / M, lecture de `telephone_coach` ; numéro visible = boutons WhatsApp et SMS avec message pré-rempli (séance ou match, date, motif, dans la langue du joueur) ; pas de numéro = « Envoyer un message à mon coach » (zone pré-remplie, insertion dans `messages`) ; échec d'envoi = simple mention que la réponse est enregistrée. 18 clés `rpe_tel_*`, `rpe_msg_*`, `rpe_fen_wa/sms/msg_*` en 6 langues. Vérifié en lecture sur la production : règle unique de la table (`educateur_id = auth.uid()`), aucun droit `anon`, règle d'insertion de `messages` (`auth.uid() = sender_id`). `npm test` : 858 réussis, 10 échecs déjà connus (paliers et outils Stripe, sans rapport) ; `npm run build` réussi ; ESLint propre sur les fichiers touchés ; rendu serveur vérifié (liens WhatsApp et SMS bien encodés, zone de message, mention d'échec en anglais, carte du profil en allemand). Pas de test connecté (pas d'identifiants). Aucune écriture en base, aucun commit.
  Écarts : (1) un numéro national (« 06 12 ... ») est refusé avec un exemple au format international, il n'est pas converti (le pays n'est pas connu) ; (2) la case est remise à décochée si le numéro est effacé ; (3) la messagerie n'est proposée que sans numéro visible (comme prévu), pas en plus ; (4) le message est écrit dans la langue du joueur, pas celle du coach.
- 2027-01-02 · Sonnet 5.5 (modèle prévu) · effort high · lot 5. `rpeAuto.js` : `etatLigneSuivi`, `resumerSuivi` (comptes par demande, taux de saison), `joursDepuis` ; 3 tests ajoutés (18/18). `ChargeTravailEquipe` : à l'ouverture de « Par séance », appel de `rpe_suivi_equipe` (saison en cours) ; si la base a créé une demande que l'écran ne connaît pas, la liste est rechargée une fois (`onRecharger` ajouté dans `DashboardEducateur`). `RessentiParSeance` : carte « Taux de réponse de l'équipe cette saison » en tête ; par séance, pastille « Sans réponse : N » et, dans la séance ouverte, barre « Réponses · Absent, blessé, malade · Sans réponse » avec détail dépliable (qui n'a pas répondu et depuis combien de jours, qui a déclaré A/B/M, joueurs écartés par l'appel, discordance « Déclaré : … / Appel : … / L'appel fait foi »). `DashboardEducateur` : le sondage de séance lit aussi `disponibilites.source` ; dans l'appel, une ligne sans statut saisi mais déclarée dans la fenêtre RPE affiche « Déclaré par le joueur » au lieu de « Auto ». 25 clés `rpe_suivi_*` en 6 langues. `npm test` : 870 réussis, 10 échecs déjà connus ; `npm run build` réussi ; ESLint : aucune erreur nouvelle (une erreur existante ligne 65 de ChargeTravailEquipe) ; rendu serveur vérifié en français et en allemand (carte, barre, détail, discordance). Pas de test connecté (pas d'identifiants). Aucune écriture en base, aucun commit.
  Écarts : (1) taux = réponses ÷ demandes parties, A/B/M comptés comme réponses, joueurs écartés par l'appel et demandes annulées non comptés ; (2) les réponses normales ne sont pas répétées dans le détail (déjà dans le tableau), sauf si elles contredisent l'appel ; (3) l'ancienne ligne « Absents déclarés » reste pour les anciennes demandes sans liste de joueurs visés ; (4) un compte qui consulte un autre éducateur ne voit ni taux ni suivi (la base ne renvoie rien) ; (5) le suivi est lu à l'ouverture de l'écran, pas en direct.
- 2027-01-02 · Sonnet 5.5 (modèle prévu) · lot 6. Relecture automatique des 72 clés `rpe_auto_*`, `rpe_fen_*`, `rpe_tel_*`, `rpe_msg_*`, `rpe_suivi_*` : 6 langues présentes, accolades `{d}` `{n}` `{h}` `{r}` `{s}` identiques à la version française, aucun tiret long ; 0 problème. Tutoriel Charge de travail (`TutorielsEducateur.jsx`, copie dans `backups/rpe-automatique-20270102/`) : 2 étapes ajoutées (« Le RPE automatique », « Suivre les réponses »), le tutoriel reste en français comme avant (écart connu : il n'est pas traduit, hors périmètre). `npm test` : 870 réussis, 10 échecs déjà connus ; `npm run build` réussi ; ESLint propre. Aucune écriture en base, aucun commit.
- 2027-01-02 · Sonnet 5.5 (modèle prévu) · effort medium · lot 7. `SondageSemaine.jsx` (mode joueur, copie dans `backups/rpe-automatique-20270102/SondageSemaine.lot7.jsx`) : les 5 pastilles rondes P A B M C remplacées par une étiquette « Ta réponse : Présent » (couleur du statut, « Répondre » si rien), qui s'ouvre sur 4 boutons aux mots entiers (grille 2 × 2, 44 px sur téléphone) ; « Convoqué » en badge à part ; séance close : « Ta réponse : … · clos ». Jour actuel : fond teinté et bordure épaisse ; jours vides à 60 % d'opacité ; barre de défilement de la grille masquée (classe `planning-joueur-grille` dans `index.css`). Blessé ouvre toujours le choix de zone. Mode éducateur inchangé. `npm run build` réussi ; ESLint : une seule erreur, déjà existante (ligne 208, `charger` dans l'effet). Pas de test connecté. Aucune écriture en base, aucun commit.
  Écarts : (1) textes restés en français comme tout ce composant (pas de `t()`), hors périmètre ; (2) un joueur ne peut plus choisir « Convoqué » lui-même (c'est un badge, affiché si le statut vaut convoque) ; (3) `PlanningSemaineWidget` non touché.
