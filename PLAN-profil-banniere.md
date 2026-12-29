# PLAN : « Mon profil » éducateur, bannière plus basse et largeur utilisée
Date : 2026-12-29 · Statut : codé et build OK (2026-12-29), reste tes tests ; aucun commit. Décisions : image calée en bas, texte sous la bannière, photo d'affichage, 2 colonnes élargies

## Ce que j'ai constaté
- La page d'un éducateur est contenue dans une zone de 1400 px max (`DashboardEducateur.jsx` ligne 7398). La bannière prend toute cette largeur.
- Sous la bannière, la barre d'onglets fait environ 1200 px, et le contenu des onglets Profil et CV est limité à **900 px** (`profil-grid`, lignes 13380 et 13554). Les onglets Joueurs affiliés, Mes stats, Parrainage et Mes avantages sont aussi limités à 900 px. D'où le vide à droite.
- La bannière actuelle est `BanniereImage.jsx`, utilisée **à un seul endroit** : cet onglet. Le joueur n'a pas de bannière de ce type. La page « Profil du club » a sa propre bannière photo (`BanniereEcran`, 1100 px de contenu), qui est un autre composant : je n'y touche pas, sauf si tu me le demandes.
- **Problème de l'image :** le texte « PROFIL ÉDUCATEUR » est dessiné dans l'image. À 180 px de haut sur 1200 px de large, on ne voit que 45 % de la hauteur de l'image. Si je centre, on verrait le titre de l'image coupé en deux, en plus du vrai texte HTML.

## Ce que je propose
1. **Largeur unique** : toute la page profil (en-tête, onglets, contenu) dans un bloc de 1200 px max, centré. Sur les onglets Profil et CV, les 2 colonnes (déjà là) remplissent les 1200 px. Aux autres onglets, le conteneur passe de 900 à 1200 px.
2. **Bannière** : 180 px de haut sur ordinateur, 140 px sur téléphone, `object-fit: cover`. Je cale l'image **en bas** plutôt qu'au centre : on voit alors la scène du bureau (ordinateur, tableau tactique, sifflet, plots, ballon), sans le titre ni le logo écrits dans l'image. Pas de double titre.
3. **Texte en HTML, sous la bannière** (lisible en clair comme en sombre, aux couleurs du thème) : photo de profil ronde (96 px, 72 px sur téléphone) qui chevauche le bas de la bannière, puis prénom et nom en grand, puis « Éducateur · nom du club ». Le titre « Mon profil » reste dans la page pour les lecteurs d'écran.
4. **Téléphone 375 px** : 1 colonne (règle existante `profil-grid` conservée), en-tête empilé, photo 72 px.
5. **Pas de 3 colonnes** : les onglets Profil et CV ont deux groupes de blocs (formulaire, puis infos et club). Passer à 3 colonnes obligerait à redécouper les blocs, donc à déplacer des fonctions. Je reste à 2 colonnes égales jusqu'à 1200 px. Dis-moi si tu veux quand même tenter les 3 colonnes.

## Fichiers touchés
| Fichier | Changement |
|---|---|
| `src/components/identite/EnTeteProfil.jsx` | nouveau : bannière 180/140 px + photo ronde + nom, rôle, club |
| `src/pages/DashboardEducateur.jsx` | section Profil (lignes 13373 à 13860) : bloc 1200 px centré, en-tête remplacé, `maxWidth: 900px` remplacé par 100 % du bloc |
| `src/components/identite/BanniereImage.jsx` | plus utilisé, je le laisse en place (supprimable ensuite) |

Sauvegarde avant modification : `backups/profil-banniere-20261229/DashboardEducateur.jsx`.
Aucune donnée, aucune requête, aucune fonction modifiée. Aucun commit ni push.

## Décisions à prendre (toi)
1. Image calée **en bas** (scène du bureau, sans texte), ou tu fournis une version de l'image **sans** le texte « Profil éducateur » et je la centre comme demandé ?
2. Nom, rôle et club **sous** la bannière avec la photo qui chevauche (mon choix, lisible en clair et sombre), ou **sur** la bannière, en blanc sur voile sombre ?
3. La photo ronde de l'en-tête est **un affichage** : le bouton pour changer la photo reste dans le bloc « Informations » juste dessous (je ne déplace pas cette fonction). Ça te va ?
4. 2 colonnes (mon choix) ou tentative de 3 colonnes au-dessus de 1600 px ?

Je m'arrête ici et j'attends ton « ok ».
