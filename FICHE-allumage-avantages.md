# Fiche : allumer les avantages partenaires (QR en caisse)

Écrite le 2026-12-16 (bloc 17, étape 2 de l'espace sponsor). Tant que l'interrupteur est éteint, aucune carte, aucun scan, aucun achat n'est possible en production.

## 1. Avant d'allumer (tout doit être coché)

1. Le code est en production (commit, push, déploiement Vercel faits avec ton « ok »).
2. Les 6 fichiers SQL de l'étape 2 sont appliqués : `select` de contrôle = **34 contrôles sur 34 vrais** (Claude le relance avec `supabase_espace_sponsor_etape2_verification.sql`).
3. `supabase_espace_sponsor_etape2_tests.sql` lancé par toi : dernière ligne « TOTAL · true · 16 tests sur 16 réussis ».
4. Parcours réel passé avec les comptes de test (voir la liste du bloc 17 dans `PLAN-espace-sponsor-etape2.md`), sur un iPhone et un Android.
5. Le juriste a répondu sur : politique de confidentialité, CGU sponsor, alcool, jeux d'argent, tabac, âge de 15 ans (les 9 points sont listés au bloc 7 du plan). Les textes sont corrigés si besoin.
6. Sauvegarde faite : `~/Sauvegardes-DigitalFootball/sauvegarder.sh`.
7. La liste de testeurs est vidée (voir ci-dessous), sinon elle ne gêne pas mais n'a plus lieu d'être.
8. Les achats et cartes de test sont annulés ou effacés (demande-moi de les repérer, lecture seule).

## 2. Allumer (une ligne, dans l'éditeur SQL Supabase)

```sql
update public.sponsor_reglages set avantages_actifs = true;
```

Vider la liste de testeurs en même temps :

```sql
update public.sponsor_reglages set testeurs = array[]::uuid[];
```

Effet immédiat : les adhérents de 15 ans et plus voient « Avantages partenaires » dans leur espace, la caisse répond.

## 3. Éteindre en cas de problème (immédiat, rien n'est perdu)

```sql
update public.sponsor_reglages set avantages_actifs = false;
```

Les cartes cessent de fonctionner, les scans sont refusés, la section disparaît chez les joueurs. Les achats déjà enregistrés restent en base. Pour rallumer, refaire l'étape 2.

## 4. Pendant les tests (interrupteur éteint)

Les comptes listés dans `sponsor_reglages.testeurs` (20 au plus) voient la fonction ouverte, les autres non :

```sql
update public.sponsor_reglages set testeurs = array['id-gerant','id-vendeur','id-joueur']::uuid[];
```

Le gérant, le vendeur et le joueur de test doivent tous être dans la liste.

## 5. Chaque fin de saison (rappel)

La politique de confidentialité promet l'effacement du lien achat-adhérent à la fin de la saison suivante. L'app ne le fait pas seule, c'est à toi de le lancer :

1. Simulation, ne change rien : `select * from public.purger_liens_passages();`
2. Lis le nombre de lignes concernées.
3. Seulement ensuite : `select * from public.purger_liens_passages(false);`

Les montants restent, sans nom.

## 6. Pièges connus

- Un adhérent sans date de naissance dans `equipe_joueurs` voit « date de naissance manquante, voyez votre éducateur ».
- Un vendeur se déconnecte aujourd'hui depuis un autre écran : aucun bouton dans `/caisse` (petit ajout possible).
- Un lien d'invitation vendeur ne s'affiche qu'à sa création : réinviter la même adresse pour en obtenir un nouveau.
- Les offres sur alcool, tabac et jeux d'argent sont refusées en caisse par la base.
- Le fichier `supabase_espace_sponsor_etape2_ANNULATION_NE_PAS_EXECUTER.sql` ne se lance qu'en cas de retour arrière complet, jamais sans moi.
