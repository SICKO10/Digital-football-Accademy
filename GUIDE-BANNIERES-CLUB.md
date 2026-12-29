# Livrer une bannière à un club (service Digital Football)

Le club n'a aucun bouton : c'est toi qui poses ses photos, rubrique par rubrique. Une rubrique sans photo perso garde la photo Digital Football.

## 1. Fabriquer la photo
- Format 3:1, par exemple 2172 x 724 (l'outil la ramène à 1800 x 600).
- Aux couleurs du club : maillots, plots, tableau.
- Zone de gauche (environ 40 %) calme et sombre : le site y écrit le titre et pose l'écusson.
- Aucun texte dans l'image : le titre est ajouté par le site.
- Moins de 2 Mo avant recadrage. Formats acceptés : JPEG, PNG, WebP.
- Mon club : la photo s'affiche seule, sans titre. Elle peut donc avoir un sujet au centre.
- Profil et Configuration : le site les assombrit davantage. Prévoir une photo plutôt sombre.

## 2. Déposer la photo
1. Te connecter à `/coach` avec un compte admin.
2. Menu Outils, onglet **Bannières clubs**.
3. Choisir le club (seuls les clubs payants sont listés).
4. Cliquer **Personnaliser** sur la rubrique voulue, importer la photo, recadrer en 3:1, regarder l'aperçu (ordinateur et téléphone) puis valider.
5. La pastille de la rubrique passe de « Par défaut » à « Personnalisée ».

## 3. Remplacer ou revenir à la photo Digital Football
- **Remplacer** : même bouton, importer une autre photo.
- **Retirer** : dans la même fenêtre, bouton de retrait. Le club retrouve la photo Digital Football.

## 4. Ce que voit le club
- À sa prochaine ouverture du dashboard (la liste des photos est gardée 1 h dans le navigateur, 30 s si elle est vide) : actualiser la page ou se reconnecter si tu veux vérifier tout de suite.
- Président et staff du club voient les mêmes photos que le compte club.
- Les pages de l'éducateur ne changent pas.

## 5. Ce qui est protégé
- Seuls les 2 comptes admin peuvent déposer, remplacer ou retirer.
- Photos visibles par les admins, le compte du club, son président et son staff. Jamais par un autre club, un visiteur ou une adresse devinée (stockage privé, adresses signées qui expirent).
- Un club qui n'a plus l'abonnement club n'apparaît plus dans l'outil. Ses photos restent, retirables depuis le tableau de bord Supabase (stockage `bannieres-clubs`).

## Vérification technique
Fichier `supabase_bannieres_clubs_tests.sql` : tests des droits, sans rien laisser en base. À relancer après toute modification des règles du stockage.
