# Brief — Espace sponsor Digital Football

11/12/2026 · Kevin Amorim · export du document « Brief — Espace sponsor Digital Football »

Un espace gratuit où chaque sponsor retrouve ses clubs partenaires, ses contrats, ses QR codes de remise et le chiffre d'affaires généré par chaque club. Rien n'est appliqué dans l'app : ce brief sert de base au développement.

## Décisions validées

Validé par Kevin le 10/12/2026 : chaque adhérent a un QR code personnel, scanné en caisse par le sponsor qui saisit le montant ; le sponsor ne voit jamais de nom, seulement le club d'origine de chaque achat.

| Sujet | Décision |
| --- | --- |
| Inscription sponsor | Gratuite, compte propre (plus seulement un lien privé par club) |
| Données des adhérents | Le sponsor voit le club d'origine et des totaux, jamais d'identité |
| Mesure du chiffre d'affaires | QR personnel de l'adhérent, scanné en caisse, montant saisi par le commerçant |
| QR code | Avec ou sans remise, rattaché à un seul club, publié par le club à ses membres |
| Termes du contrat | Saisis par le club, confirmés par le sponsor : mêmes chiffres des deux côtés |
| Encarts publicitaires | Modifiés par le sponsor, validés par le club avant mise en ligne ; option offerte ou payante, activable par sponsor |
| Secteurs sensibles | Règles légales respectées (alcool, paris sportifs, mineurs) |
| Clôture du contrat | QR codes et publicités coupés immédiatement ; historique des chiffres conservé |
| Politique de confidentialité | À compléter avant la mise en ligne |

## Ce qui existe déjà

La gestion des sponsors côté club est déjà riche : le nouvel espace sponsor réutilise ces données au lieu de les recréer. Relevé dans le code le 11/12/2026, sans modification.

| Élément existant | Où | Ce qu'il contient | Réutilisé pour |
| --- | --- | --- | --- |
| Table `sponsors` (une ligne par club et par saison) | `GestionSponsors.jsx` | entreprise, montant_contrat, paiements, date_signature, date_fin, niveau_id, contreparties_suivi, logo_url, lien_url, banniere_url, afficher_bandeau | Fiche contrat, sommes versées, encart |
| `niveaux_partenariat` | `GestionSponsors.jsx` | offre du club et liste des contreparties | « L'offre et ses privilèges » |
| `offres_sponsoring` + `club_valorisation` | `CatalogueOffres.jsx`, `ValorisationClub.jsx` | catalogue d'offres, audience du club | Présentation du club au sponsor |
| `sponsor_clics_log` | `StatsSponsors.jsx`, `SponsorsBar.jsx` | clics bannière et bouton, par club | Chiffres d'audience des encarts |
| Portail partenaire par lien privé | `PartenairePublic.jsx`, RPC `sponsor_portail` | vue d'un contrat sans compte, demande de renouvellement | Gardé en lecture seule + bouton vers le compte sponsor |
| Fonction `sponsors_est_membre_club` | `supabase_sponsors_phase1_fonctions_rpc.sql` | qui est membre d'un club (staff, éducateur, dirigeant, joueur, parent acceptés) | Qui reçoit le QR code du club |

Ce qui manque : un compte sponsor qui regroupe plusieurs clubs, les QR codes, l'enregistrement des achats et la validation des encarts par le club.

## Parcours sponsor

Le sponsor crée un compte gratuit, puis chaque club le rattache à son contrat : il n'accède qu'aux clubs qui l'ont invité.

1. **Inscription gratuite.** Nouveau type de compte `sponsor` sur la page d'inscription : raison sociale, SIRET, secteur d'activité (liste fermée, voir Secteurs sensibles), adresse, contact. Aucun paiement.
2. **Rattachement à un club.** Le club envoie une invitation depuis sa fiche sponsor (e-mail du sponsor). En l'acceptant, le sponsor relie son compte à la ligne `sponsors` du club. Un sponsor existant peut aussi demander à rejoindre un club ; le club accepte ou refuse.
3. **Accueil : « Mes clubs ».** Une carte par club partenaire : logo, nom, statut du contrat (actif, à renouveler, clôturé), CA généré sur la saison, nombre d'utilisations du QR code.
4. **Fiche club.** En cliquant sur un club :
   - les termes du contrat : dates, montant, échéancier, documents signés ;
   - les sommes versées et restant dues ;
   - l'offre souscrite et ses privilèges, avec l'état de chaque contrepartie (à faire, fait, preuve) ;
   - les chiffres du partenariat (voir Chiffres partagés).
5. **QR code.** Depuis la fiche club, le sponsor crée une offre QR : avec remise (pourcentage ou montant) ou sans remise, conditions, dates de validité. Le club la publie ensuite à ses membres.
6. **Mode caisse.** Un écran simple, utilisable sur téléphone par le commerçant ou ses vendeurs : scanner le QR de l'adhérent, voir « valide · club X · remise Y », saisir le montant du ticket, valider. Aucun nom ne s'affiche.
7. **Encarts publicitaires.** Si le club a activé l'option pour ce sponsor : le sponsor change ses visuels, son texte et son lien, puis soumet. Le club valide avant la mise en ligne.
8. **Fin de contrat.** Le club clôture : la carte passe en « clôturé », QR et encarts s'arrêtent, les chiffres restent consultables en lecture seule.

Le sponsor peut ajouter des comptes « vendeur » qui n'ont accès qu'au mode caisse, sans voir les contrats ni les montants.

## Parcours club

Le club garde la main sur tout ce qui touche ses membres : rattachement, publication du QR, validation des encarts et clôture. Tout part de l'écran Sponsors existant (`GestionSponsors.jsx`).

1. **Inviter le sponsor** depuis sa fiche : un bouton « Donner accès à l'espace sponsor » envoie l'invitation. Les fiches déjà saisies (montant, paiements, offre, contreparties) sont reprises telles quelles.
2. **Termes du contrat** : le club les saisit comme aujourd'hui, puis le sponsor les confirme. Toute modification après confirmation repasse en « à confirmer », avec l'ancienne version visible.
3. **Publier le QR code** créé par le sponsor : le club relit l'offre, puis la publie à ses membres (notification + section « Avantages partenaires » dans les espaces joueur, parent, éducateur et staff). Le club peut la retirer à tout moment.
4. **Option encarts** par sponsor : un interrupteur « Le sponsor gère ses encarts », avec le mode « offert » ou « payant » (montant ajouté au contrat).
5. **Valider les encarts** : chaque modification du sponsor arrive dans une file « À valider » avec un aperçu ; le club accepte ou refuse avec un motif. L'ancien encart reste en ligne tant que le nouveau n'est pas validé.
6. **Clôturer le contrat** : bouton sur la fiche sponsor, avec confirmation. Effets immédiats : QR codes invalides en caisse, encarts retirés, offre retirée des espaces membres. Les chiffres restent visibles des deux côtés en lecture seule.

Les droits suivent les rôles déjà en place (`supabase_sponsors_phase3_droits_roles.sql`) : seuls les rôles autorisés à gérer les sponsors peuvent inviter, publier, valider et clôturer.

## Le QR code en caisse

Un achat n'existe dans les chiffres que si le commerçant a scanné un QR valide et saisi le montant : c'est ce qui rend le chiffre d'affaires fiable.

Flux : offre du sponsor (avec ou sans remise) → publication par le club (visible des membres) → QR de l'adhérent (personnel, renouvelé en arrière-plan) → scan en caisse + montant du ticket → contrôles (QR encore valide, offre publiée, contrat actif non clôturé, adhérent membre du club, âge pour les secteurs sensibles) → si oui : achat enregistré (club, montant, remise) → chiffres partagés par club, sans nom ; si non : refusé en caisse, rien n'est enregistré.

Le QR n'affiche aucun nom au commerçant ; un contrat clôturé fait échouer le contrôle, donc le QR cesse de fonctionner aussitôt.

## Chiffres partagés

Club et sponsor voient exactement les mêmes chiffres pour leur partenariat, calculés à partir des passages en caisse et des clics ; le sponsor voit en plus la comparaison entre ses clubs.

| Indicateur | Calcul | Vu par |
| --- | --- | --- |
| CA généré | Somme des montants saisis en caisse pour ce club | Club et sponsor |
| Remises accordées | Somme des remises appliquées | Club et sponsor |
| Passages en caisse | Nombre d'achats validés | Club et sponsor |
| Adhérents utilisateurs | Nombre d'adhérents différents ayant utilisé l'offre (un chiffre, jamais une liste) | Club et sponsor |
| Panier moyen | CA ÷ passages | Club et sponsor |
| Retour sur investissement | CA généré ÷ montant du contrat | Club et sponsor |
| Audience des encarts | Affichages et clics (table `sponsor_clics_log` existante) | Club et sponsor |
| Contreparties livrées | Nombre faites / prévues | Club et sponsor |
| Comparaison des clubs | CA, passages et ROI côte à côte pour tous ses clubs | Sponsor seul |

Périodes proposées : 30 jours, 6 mois, 12 mois, saison en cours, depuis le début du contrat, et dates libres. Un graphique mensuel du CA et un export CSV ou PDF pour la comptabilité complètent chaque vue.

Seuil d'anonymat : tant qu'une période compte moins de 5 adhérents utilisateurs, le nombre d'adhérents s'affiche « moins de 5 », pour qu'aucun achat ne puisse être rattaché à une personne.

## Données et règles d'accès

Six nouvelles tables et quelques colonnes sur `sponsors` suffisent ; aucune ne donne au sponsor un accès direct à l'identité d'un adhérent. Ce schéma est une proposition : la migration sera écrite et exécutée séparément, après relecture.

| Table | Rôle | Champs principaux |
| --- | --- | --- |
| `sponsors` (existante) | Le contrat club × sponsor × saison | + `compte_sponsor_id`, `contrat_confirme_le`, `contrat_version`, `encarts_autorises`, `encarts_mode` (offert, payant), `cloture_le` |
| `comptes_sponsors` | L'entreprise sponsor | raison_sociale, siret, secteur, adresse, contact ; liée à un compte `profiles` de type sponsor |
| `sponsor_membres_compte` | Qui agit pour l'entreprise | user_id, rôle (gérant, vendeur) |
| `sponsor_invitations` | Rattachement club → sponsor | ligne `sponsors`, e-mail, jeton, statut, expiration |
| `sponsor_offres_qr` | L'offre QR d'un contrat | type de remise (aucune, pourcentage, montant), valeur, conditions, dates, statut (brouillon, publiée, retirée), réservée aux majeurs |
| `sponsor_passages` | Un achat validé en caisse | offre, club, montant du ticket, remise appliquée, vendeur, date, annulé ; l'adhérent est stocké mais jamais lisible par le sponsor |
| `sponsor_encarts` | Un encart et ses versions | visuel, texte, lien, statut (soumis, validé, refusé, en ligne, archivé), motif de refus, validé par |

**Règles d'accès (RLS et fonctions)**

- **Lecture sponsor** : uniquement les lignes `sponsors` rattachées à son compte, et jamais les notes internes ni les contacts du club (même principe que `sponsor_portail` aujourd'hui).
- **QR personnel** : une carte avantage par club et par offre, la même tant que le partenariat dure et à chaque reconduction ; le QR affiché se renouvelle en arrière-plan toutes les quelques minutes, sans que l'adhérent ait rien à faire, pour qu'une capture d'écran partagée ne fonctionne pas longtemps.
- **Scan en caisse** : une seule fonction (`valider_passage`) vérifie le jeton, l'offre publiée, le contrat actif, l'appartenance au club et la règle d'âge, enregistre l'achat et ne renvoie que « valide · club · remise ».
- **Chiffres** : lus uniquement par une fonction d'agrégation (`stats_partenariat`), qui applique le seuil de 5 adhérents. Le sponsor n'a aucun droit de lecture directe sur `sponsor_passages`.
- **Annulation** : un passage peut être annulé par le sponsor dans les 24 h (erreur de saisie) ; il reste tracé.
- **Clôture** : une fonction (`cloturer_partenariat`) date la clôture, retire les offres et archive les encarts en une seule opération ; le scan vérifie de toute façon l'état du contrat.
- **Fonctions** : `SECURITY DEFINER`, `search_path` vide, non exécutables par `anon`, comme les fonctions sponsors déjà en place.

## Secteurs sensibles

Le secteur choisi à l'inscription déclenche des règles automatiques ; pour l'alcool et les jeux d'argent, le compte reste bloqué jusqu'à validation manuelle par Digital Football. Ce résumé ne remplace pas l'avis d'un juriste.

| Secteur | Ce que dit le texte | Règle dans l'app |
| --- | --- | --- |
| Boissons alcooliques | Tout parrainage est interdit s'il a pour objet ou pour effet une publicité, directe ou indirecte, pour l'alcool (art. L. 3323-2 du code de la santé publique). Un bar ou une cave peut parrainer si son nom et son logo ne rappellent aucune boisson ([note juridique FFPJP, 2024](https://www.ffpjp06.fr/wp-content/uploads/2024/03/NOTE-JURIDIQUE-SPONSOR-et-ALCOOL.pdf)). | Compte validé à la main ; aucun encart ni offre QR portant sur l'alcool ; offres réservées aux majeurs |
| Jeux d'argent et paris sportifs | Communications commerciales encadrées, interdiction de toute publicité orientée vers les mineurs ou mettant en scène des mineurs ; un contrat de sponsoring compte comme une communication commerciale et doit porter un message de mise en garde (art. L. 320-12, D. 320-9 et D. 320-10 du code de la sécurité intérieure, [lignes directrices ANJ 2022](https://anj.fr/sites/default/files/2022-02/Communication%202022-C-001_Lignes%20directrices%20PUB.pdf)). | Refusé par défaut : un public d'écoles de foot est un public de mineurs ; ouverture éventuelle uniquement aux seniors, après avis juridique |
| Tabac et cigarette électronique | Publicité et parrainage interdits (à faire confirmer, texte non relu ici). | Refusé |
| Autres secteurs | Pas de règle spécifique relevée. | Validation du club sur chaque encart, comme pour tous |

Dans l'app : le secteur est obligatoire à l'inscription, l'option « réservée aux majeurs » est forcée pour les secteurs à risque, et le scan refuse un adhérent mineur sur ces offres (date de naissance déjà présente dans le profil). Le texte en vigueur de chaque article est à vérifier sur Légifrance avant la mise en ligne.

## Politique de confidentialité : ajouts à prévoir

La politique actuelle (`PolitiqueConfidentialite.jsx`, mise à jour de septembre 2026) ne couvre ni les comptes sponsors ni les achats en caisse : cinq de ses neuf sections sont à compléter avant la mise en ligne. Textes proposés, à relire par un juriste.

| Section actuelle | Texte à ajouter |
| --- | --- |
| 2. Données collectées | « **Avantages partenaires** : lorsque vous utilisez une offre d'un sponsor de votre club, nous enregistrons la date, le club, l'offre, le montant de l'achat et la remise appliquée. **Comptes sponsors** : raison sociale, SIRET, secteur d'activité, coordonnées du contact et des vendeurs. » |
| 3. Finalités et base légale | « **Consentement** : l'activation des avantages partenaires est facultative et repose sur votre accord, ou sur celui de votre représentant légal conjointement avec le vôtre si vous avez moins de 15 ans. Vous pouvez la désactiver à tout moment. » |
| 4. Destinataires des données | « **Les sponsors partenaires de votre club** reçoivent uniquement des chiffres globaux par club (chiffre d'affaires, nombre d'achats, nombre d'adhérents utilisateurs, jamais en dessous de 5). Ils ne reçoivent jamais votre nom, votre photo ni aucune information permettant de vous identifier. Au moment du passage en caisse, le commerçant voit seulement que l'offre est valide et le nom du club. » |
| 5. Durée de conservation | « Le lien entre un achat et votre compte est supprimé à la fin de la saison qui suit l'achat ; les montants sont ensuite conservés de façon anonyme pour les bilans des partenariats. » |
| 7. Mineurs | « Un adhérent de moins de 15 ans ne peut activer les avantages partenaires qu'avec l'accord de son représentant légal. Les offres de certains secteurs (notamment liés à l'alcool) sont réservées aux adhérents majeurs. » |

Pourquoi le consentement plutôt que le contrat : l'offre est un à-côté facultatif de l'adhésion. Pour les moins de 15 ans, l'article 45 de la loi Informatique et Libertés demande alors l'accord du parent avec celui de l'enfant ; la CNIL juge suffisant l'accord d'un seul parent, l'autre devant pouvoir s'y opposer ([CNIL, recommandation 4](https://www.cnil.fr/fr/recommandation-4-rechercher-le-consentement-dun-parent-pour-les-mineurs-de-moins-de-15-ans)).

À prévoir aussi : la date « Dernière mise à jour », les CGU côté sponsor (engagement à ne pas chercher à identifier les adhérents, à saisir les montants réels, à respecter les règles de son secteur) et une mention dans le registre des traitements.

## Découpage en étapes

Quatre étapes, chacune testable seule sur un compte de test avant la suivante ; la politique de confidentialité doit être en ligne avant l'étape 2, la première à enregistrer des achats.

1. **Compte sponsor et « Mes clubs »** : inscription gratuite avec secteur, invitation par le club, fiche club (contrat, sommes versées, offre, privilèges), confirmation des termes. Réutilise les données existantes.
2. **QR codes et chiffres** : offres avec ou sans remise, publication par le club, QR personnel de l'adhérent, mode caisse et comptes vendeurs, chiffres partagés avec périodes et export.
3. **Encarts publicitaires** : interrupteur par sponsor (offert ou payant), édition par le sponsor, file de validation côté club.
4. **Clôture et archives** : clôture en un geste, coupure immédiate des QR et encarts, historique en lecture seule, passage d'une saison à l'autre.

## Réponses aux questions ouvertes

Réponses de Kevin le 11/12/2026 ; une seule question reste ouverte (la commission).

| Question | Décision |
| --- | --- |
| Validité du QR code | L'adhérent garde la même carte avantage tant que le partenariat est actif ; s'il est reconduit, la même carte réapparaît dans son espace. Le QR affiché se renouvelle en arrière-plan (invisible pour l'adhérent) pour qu'une capture d'écran ne circule pas hors du club. Validé par Kevin le 11/12/2026. |
| Durée de conservation | Il ne s'agit pas du QR, mais du lien enregistré « tel adhérent a fait tel achat ». Validé par Kevin le 11/12/2026 : ce lien est effacé à la fin de la saison suivant l'achat ; les montants restent, sans nom, pour les bilans. |
| Adhérent membre de deux clubs | Il choisit le club : une carte par club dans son espace, et l'achat est attribué au club de la carte présentée. |
| Vente en ligne | Oui : un code promo par club et par offre ; le CA correspondant est déclaré par le sponsor et affiché « déclaré » dans les chiffres. |
| Portail partenaire sans compte | Conservé en lecture seule : le lien privé montre le contrat, les contreparties et un bouton « Créer mon compte sponsor gratuit ». Pas de QR, pas de chiffres, pas d'encarts sans compte. |
| Plafond de remise | Aucun : le sponsor configure librement sa remise et ses conditions. |
| Commission Digital Football | Ouverte : gratuit pour l'instant, à décider plus tard. |

## Sources

Pages consultées le 11/12/2026 :

- [Note juridique FFPJP « Parrainage et alcool » (mars 2024)](https://www.ffpjp06.fr/wp-content/uploads/2024/03/NOTE-JURIDIQUE-SPONSOR-et-ALCOOL.pdf)
- [ANJ, lignes directrices sur les communications commerciales des opérateurs de jeux (février 2022)](https://anj.fr/sites/default/files/2022-02/Communication%202022-C-001_Lignes%20directrices%20PUB.pdf)
- [CNIL, recommandation 4 : consentement d'un parent pour les moins de 15 ans](https://www.cnil.fr/fr/recommandation-4-rechercher-le-consentement-dun-parent-pour-les-mineurs-de-moins-de-15-ans)
- Code de l'app Digital Football (lecture seule) : `GestionSponsors.jsx`, `PartenairePublic.jsx`, `PolitiqueConfidentialite.jsx`, fichiers `supabase_sponsors_*.sql`.
