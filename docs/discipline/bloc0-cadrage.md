# Discipline · Bloc 0 : cadrage, vocabulaire et droits
Date : 2026-11-27 · Modèle : Opus 5.5 · Aucune base ni aucun code modifiés (lecture prod en SELECT seulement).

Les décisions à trancher par Kevin sont numérotées **D1 à D12** en fin de document, avec ma recommandation. Tout le reste est figé sauf objection.

---

## 1. Ce que la base de production montre

| Constat | Chiffre | Conséquence |
|---|---|---|
| `stats_match_joueur.joueur_id` pointe vers la ligne d'effectif `equipe_joueurs.id` | 275 lignes sur 281 (3 pointent vers un compte joueur, 3 orphelines) | La feuille de match est déjà rattachée à l'effectif, pas au compte. |
| Joueurs de l'effectif qui ont un compte | 45 sur 173 | Une sanction rattachée au compte laisserait 74 % des joueurs sans suspension possible. |
| `matchs_equipe.type_competition` | 104 sur 104 à « championnat » | **Colonne jamais utilisée par le code** (zéro occurrence dans `src/`) : c'est la valeur par défaut. Inutilisable. |
| `matchs_equipe.competition` (le vrai type) | Championnat 36, Amical 20, Coupe 6, texte libre « U17 D1 ... » 16, vide 26 | Le formulaire principal propose bien 3 valeurs fixes ; le formulaire du scanner de feuille laisse un texte libre. |
| Matchs sans score | 57 sur 104 | Normal (matchs à venir ou score jamais saisi) : ils ne purgent rien. |
| Convocations | 15, toutes avec listes de joueurs vides | La présence au match ne peut pas venir des convocations : elle vient de `stats_match_joueur`. |
| Lignes `stats_match_joueur` à 0 minute | 0 | Une ligne existe seulement si le joueur a joué : « ligne présente = sur la feuille ». |
| Effectif sans équipe de club (`club_categorie_id` vide) | 24 lignes | Éducateurs indépendants : la sanction doit marcher sans club. |
| Fonctions de droits déjà en place (chantier fiches d'évaluation) | `secu_educateur_a_le_joueur`, `secu_est_le_joueur`, `secu_est_parent_du_joueur`, `secu_club_ou_president`, `secu_staff_couvre_categorie`, `secu_educateur_accepte_club` | Le bloc 1 les réutilise telles quelles : mêmes règles que les évaluations, déjà testées (113/113). |

---

## 2. Rattachement d'une sanction (décidé)

Une sanction se rattache à **la ligne d'effectif** (`equipe_joueur_id`, obligatoire), comme les évaluations.
On copie aussi, au moment de la saisie :
- `joueur_id` : le compte du joueur s'il en a un (sert seulement à ce que le joueur et ses parents la lisent) ;
- `club_id` (vide pour un indépendant), `club_categorie_id`, `categorie_id`, `educateur_id` (l'éducateur de l'équipe), pour les droits et le registre ;
- `saison` (format déjà utilisé par `saisonActuelle`).

Pourquoi : un joueur sans compte doit pouvoir être suspendu, et la feuille de match parle déjà la langue de l'effectif. Analogie : on accroche la sanction au maillot inscrit sur la feuille, pas à l'application du joueur.

Limite connue (identique aux évaluations) : si une ligne d'effectif est supprimée puis recréée, l'ancienne sanction n'est plus reliée. Tant qu'elle est en cours, la suppression d'un joueur suspendu affichera un avertissement (bloc 3).

---

## 3. Règle de purge précise (pour le bloc 2)

Un match **purge un match de suspension** quand les 5 conditions sont vraies :
1. **Match officiel** : `competition`, mis en minuscules et sans espaces autour, vaut `championnat` ou `coupe`. `amical` ne compte pas. **Tout le reste (vide, texte libre) ne compte pas** et s'affiche « type de match à préciser » avec un lien pour corriger le match.
2. **De l'équipe du joueur** : même `club_categorie_id` que la sanction ; pour un indépendant, même `educateur_id` et pas d'équipe de club.
3. **Daté à partir de la date d'effet** de la sanction (voir D2).
4. **Score saisi** (`score_nous` et `score_eux` non vides).
5. **Joueur absent de la feuille** : aucune ligne `stats_match_joueur` pour ce match avec son `equipe_joueur_id` (ou son compte, pour les 3 lignes au format compte).

Pourquoi le doute penche vers « ne compte pas » : un match compté à tort libère un joueur encore suspendu (match perdu sur tapis vert) ; un match oublié le garde bloqué un match de trop, et l'éducateur corrige d'un clic. On se trompe toujours du côté sûr.

Reste à N matchs = matchs fermes − matchs purgés − correction manuelle. Une sanction « jusqu'au JJ/MM » se termine à la date, sans compter les matchs. Une sanction peut avoir les deux (D4).

**Statut stocké en base : seulement `active` ou `annulee`.** « Purgée » est calculé à l'affichage, jamais écrit : un score saisi en retard met tout à jour tout seul, sans tâche de nuit ni risque de décalage.

Correction du formulaire (bloc 2) : le champ « compétition » du scanner de feuille devient la même liste fixe que le formulaire principal (Championnat, Coupe, Amical). La colonne `type_competition` n'est pas touchée ni lue. Les 42 matchs existants au type libre ou vide ne sont pas modifiés par nous : ce sont les données des clubs.

---

## 4. Tables prévues (structure, le SQL vient au bloc 1)

**`sanctions_discipline`** : `equipe_joueur_id`, `joueur_id`, `club_id`, `club_categorie_id`, `categorie_id`, `educateur_id`, `saison`, `motif` (liste fermée, section 6), `precision_interne` (texte court, staff seulement), `date_decision`, `date_effet`, `nb_matchs_fermes`, `nb_matchs_sursis` (information, ne bloque jamais), `date_fin`, `correction_matchs` + `correction_motif` + qui et quand, `amende_centimes`, `statut` (active, annulee), `annulation_motif`, `origine_alerte` (lien vers le carton qui l'a déclenchée), auteur, créé le, modifié le, modifié par.
Contrôle : au moins un de `nb_matchs_fermes` ou `date_fin` rempli.

**`forcages_convocation`** : `convocation_id`, `sanction_id`, `equipe_joueur_id`, `club_id`, `force_par`, `force_le`, `raison` (liste courte : « sanction déjà purgée ailleurs », « erreur de saisie », « autre »). Jamais modifié, jamais supprimé.

**`alertes_discipline_traitees`** : `equipe_joueur_id`, `nature` (rouge, cumul), `match_id` du carton concerné, `decision` (pas_de_sanction), qui, quand. Une sanction saisie depuis l'alerte n'a pas besoin de ligne ici (elle porte `origine_alerte`).

Blocs 8 à 10 : **`chartes_discipline`** (club ou éducateur indépendant, saison, version, texte), **`validations_charte`** (charte, joueur ou parent, date, version validée ; jamais modifiée), **`ecarts_internes`** (ligne d'effectif, date, type, conséquence, `commentaire_staff`, auteur).

Aucun accès anonyme sur aucune de ces tables. Pas de suppression physique d'une sanction : on l'annule avec un motif, la trace reste.

---

## 5. Matrice de droits

Légende : **L** lire · **É** créer et modifier · **A** annuler · **—** rien.
« Staff couvrant » = membre du staff dont le rôle couvre la catégorie selon `secu_staff_couvre_categorie` (directeur sportif, préparateur physique, responsables formation, école de foot, préformation selon leurs catégories, ou ce que le club a réglé dans `role_categories_access`).

| Qui | Sanctions officielles | Précision interne | Forçage convocation | Alertes « décision à saisir » | Registre club et amendes | Charte | Validations de charte | Écarts internes | Commentaire staff d'un écart |
|---|---|---|---|---|---|---|---|---|---|
| Éducateur de la catégorie (accepté au club) | L É A | L É | É (crée) · L | L, traite | — (voit ses catégories dans ses écrans) | L | L (son équipe) | L É | L É |
| Autre éducateur du même club | — | — | — | — | — | L | — | — | — |
| Compte club et président | L É A | L É | L | L, traite | L | L É | L (tout le club) | L (D7) | L (D7) |
| Staff couvrant la catégorie | L (D6) | L | L | L | L (D6) | L | L | L (D7) | — |
| Secrétaire, trésorier | D6 | — | — | — | D6 | L | — | — | — |
| Éducateur indépendant (sans club) | L É A sur ses joueurs | L É | É · L | L, traite | pas de registre | L É (charte de son équipe) | L | L É | L É |
| Joueur (compte relié à la ligne d'effectif) | L ses propres sanctions | — | — | — | — | L | É (la sienne, D9) | L les siens | — |
| Parent accepté du joueur | L celles de son enfant | — | — | — | — | L | É (pour son enfant) | L ceux de son enfant | — |
| Coéquipier, autre parent | — | — | — | — | — | L (charte du club) | — | — | — |
| Anonyme | — | — | — | — | — | — | — | — | — |

Règles fixes :
- Un éducateur qui quitte le club perd l'accès immédiatement (`secu_educateur_accepte_club`), comme pour les évaluations.
- Le joueur et le parent ne voient jamais : la précision interne, les forçages, les corrections de compteur, le commentaire staff.
- Ce que voit la famille d'une sanction : motif, « reste N matchs » ou « jusqu'au JJ/MM », date de décision, montant de l'amende (D8).
- Droits par colonne : chaque colonne modifiable reçoit son `GRANT update` dans le même fichier SQL ; `auteur`, `club_id`, `equipe_joueur_id` et dates de création ne sont jamais modifiables.

---

## 6. Vocabulaire (textes destinés aux clients)

### Motifs officiels (liste fermée)
| Code | Libellé affiché |
|---|---|
| cumul_avertissements | Cumul d'avertissements |
| exclusion_deux_avertissements | Exclusion après deux avertissements dans le match |
| exclusion_faute_grossiere | Exclusion directe pour faute grossière |
| exclusion_occasion_but | Exclusion directe pour occasion de but annihilée |
| exclusion_propos | Exclusion directe pour propos ou gestes injurieux |
| comportement_officiel | Comportement envers un officiel (arbitre, délégué) |
| comportement_adversaire | Comportement envers un adversaire ou le public |
| autre | Autre décision de la commission |

Liste générique faute d'exemple réel de décision : à ajuster si tu m'en fournis un (D1).

### Libellés d'état
- Joueur : « Tu es suspendu. Reste 1 match. » · « Tu es suspendu jusqu'au 14/12. » · « Ta suspension est terminée. »
- Parent : « Votre enfant est suspendu. Reste 1 match. »
- Éducateur, grille : « Suspendu · reste 1 match · Cumul d'avertissements ».
- Alerte : « Carton rouge contre Saint-Jean le 23/11 : décision de la commission à saisir. » Boutons : « Saisir la décision » et « Pas de sanction ».
- Forçage : « Ce joueur est suspendu (reste 1 match). Le convoquer quand même ? Le club sera informé de ce choix. »

### Types d'écart interne
Retard · Absence non prévenue · Comportement envers un coéquipier · Comportement envers un éducateur · Comportement envers l'arbitre ou un adversaire · Matériel oublié · Règles de vie du groupe (vestiaire, horaires, téléphone) · Autre

### Conséquences internes
Rappel oral · Échange avec la famille · Commence sur le banc au prochain match · Non convoqué au prochain match · Participation au rangement du matériel · Aucune conséquence

Pas de texte libre visible par la famille : « Autre » s'affiche tel quel, le détail va dans le commentaire staff.

---

## 7. Modèle de charte proposé aux clubs

Le club le reçoit pré-rempli et le modifie. `{club}` est remplacé automatiquement par le nom du club.

> **Charte du joueur et de sa famille · {club} · Saison 2026-2027**
>
> **Le joueur s'engage à :**
> 1. Arriver à l'heure aux entraînements et aux matchs, et prévenir son éducateur en cas d'absence.
> 2. Respecter l'arbitre, ses décisions et les adversaires, à chaque match, quel que soit le score.
> 3. Respecter ses coéquipiers et ses éducateurs, dans les paroles comme dans les gestes.
> 4. Venir avec sa tenue et son matériel, et prendre soin des équipements du club.
> 5. Laisser le vestiaire propre et participer au rangement du matériel.
> 6. Représenter le club avec fierté, au stade comme en déplacement.
>
> **Les parents s'engagent à :**
> 7. Encourager toute l'équipe depuis la tribune, sans donner de consignes pendant le match.
> 8. Respecter les choix de l'éducateur et en parler avec lui en dehors du terrain.
> 9. Respecter l'arbitre, souvent un jeune du club ou un bénévole.
>
> **Le club s'engage à :**
> 10. Encadrer chaque joueur avec des éducateurs formés et bienveillants.
> 11. Expliquer chaque décision au joueur et à sa famille.
> 12. Faire progresser chaque joueur, quel que soit son niveau.
>
> En validant cette charte, je confirme l'avoir lue et je m'engage à la respecter pendant la saison.

[IDÉE] La partie « Le club s'engage à » : une charte réciproque est beaucoup mieux acceptée par les familles qu'une liste d'interdits, et elle donne au club une phrase à citer quand un parent conteste.

---

## 8. Alertes « décision à saisir » (pour le bloc 4)

- Déclenchées par : un carton rouge dans `stats_match_joueur`, ou l'état « trois » de `disciplineCartons.js` (3 avertissements dans la règle des 3 mois, logique existante non modifiée).
- Seulement pour les cartons de la saison en cours (D10).
- Disparaissent quand une sanction est saisie depuis l'alerte, ou quand on clique « Pas de sanction » (ligne dans `alertes_discipline_traitees`).
- Visibles : éducateur de la catégorie, club et président, staff couvrant. Jamais le joueur ni le parent (pour eux, l'alerte actuelle « suspension potentielle » reste telle quelle jusqu'à la saisie d'une décision).

---

## 9. Décisions à trancher (réponds par numéro, « ok » = ma recommandation)

**Réponses de Kevin (2026-11-27, début du bloc 1) : recommandation retenue pour D1 à D12.** D3 : blocage dans toutes les équipes du club. D6 : staff couvrant en lecture, secrétaire et trésorier en lecture du registre (sans la précision interne). D8 : la famille voit l'amende.

| N° | Question | Ma recommandation |
|---|---|---|
| **D1** | As-tu un exemple réel de décision de commission (anonymisé) ? | Sinon, je garde la liste générique de la section 6. |
| **D2** | Date à partir de laquelle les matchs comptent | Un champ « à partir du », pré-rempli avec la date de décision et modifiable (les districts fixent souvent une date d'effet distincte). Matchs comptés si datés ce jour-là ou après. |
| **D3** | Le joueur suspendu est-il bloqué dans **toutes** les grilles de convocation du club, ou seulement dans son équipe ? | Toutes les équipes du club : un joueur suspendu ne peut en principe jouer dans aucune équipe tant qu'il n'a pas purgé. Le forçage reste possible partout. |
| **D4** | Une sanction peut-elle avoir à la fois des matchs et une date de fin ? | Oui : elle se termine quand les deux conditions sont remplies. Couvre « 2 matchs ferme, et au minimum jusqu'au 15/01 ». |
| **D5** | Sursis | Champ « dont N matchs avec sursis », affiché pour information seulement, ne bloque jamais. |
| **D6** | Secrétaire et trésorier : accès au registre ? Staff couvrant : accès en lecture aux sanctions ? | Secrétaire et trésorier : registre en lecture (le trésorier paie les amendes, la secrétaire reçoit les PV). Staff couvrant : lecture. Personne d'autre que l'éducateur et le club ne saisit. |
| **D7** | Le club et le staff voient-ils les écarts internes ? | Le club et le président : oui en lecture (ils gèrent les conflits avec les familles). Le staff couvrant : oui, sans le commentaire staff. Les autres éducateurs : non. |
| **D8** | La famille voit-elle le montant de l'amende ? | Oui : c'est souvent la famille qui la rembourse au club, autant que le chiffre soit le même pour tous. |
| **D9** | Qui valide la charte pour un mineur ? | Moins de 18 ans : le parent valide, le joueur peut cliquer « J'ai lu ». Majeur : le joueur seul. [IDÉE] Si aucun parent n'est relié, l'éducateur peut cocher « charte signée sur papier », pour que les familles sans compte ne restent pas « non validées » toute la saison. |
| **D10** | Alertes pour les anciens cartons | Seulement les cartons de la saison en cours (sinon le seul rouge en base, déjà réglé hors appli, apparaîtrait). |
| **D11** | Un écart « Non convoqué au prochain match » bloque-t-il la grille ? | Non : interne et officiel restent séparés. Il s'affiche en simple rappel discret dans la grille, sans blocage ni forçage. |
| **D12** | Matchs au type libre ou vide (42 en base) | Ne comptent pas pour la purge et s'affichent « type à préciser » avec un lien. On corrige le formulaire du scanner (bloc 2), on ne touche pas aux données existantes. |
