#!/bin/zsh
# Bloc 5 du PLAN-nettoyage-stockage.md : suppression unique de 14 fichiers non référencés (102 Mo).
# Liste validée par Kevin le 2026-12-17. Copie des 14 fichiers :
#   ~/Sauvegardes-DigitalFootball/stockage-avant-bloc5-2026-12-17/
# Sauvegarde de la base : ~/Sauvegardes-DigitalFootball/2026-12-17_1308
# Aucun dossier entier n'est supprimé : uniquement ces 14 fichiers, nommés un par un.

cd ~/digital-football || exit 1

FICHIERS=(
  clips/308a5dc7-7f1f-4a2e-b189-3113a2408155/1781981522124_12_005304_-_Shot_on_goal.mp4
  clips/308a5dc7-7f1f-4a2e-b189-3113a2408155/1782038048412_04_002116_-_Shot_on_goal.mp4
  clips/308a5dc7-7f1f-4a2e-b189-3113a2408155/1782038063661_04_002116_-_Shot_on_goal.mp4
  clips/308a5dc7-7f1f-4a2e-b189-3113a2408155/1782038413759_06_002918_-_Shot_on_goal.mp4
  clips/308a5dc7-7f1f-4a2e-b189-3113a2408155/1782038641980_13_005453_-_Shot_on_goal.mp4
  videos/47bd5898-bed1-49f9-8fbc-cb726121c6d1/1781182276678_IMG_4042.mov
  videos/47bd5898-bed1-49f9-8fbc-cb726121c6d1/1781182343063_IMG_4042.mov
  documents/sponsors/87effbaf-9224-4f2b-9bf0-45aed22b3eb2/logo_1795286850357_Logo_de_boulangerie_rustique_et_elegante-2.png
  documents/sponsors/e205f936-38a0-4cb3-90da-41587a6811eb/logo_1797456960914_Image_ChatGPT_29_sept._2026_a_13_43_10.png
  documents/sponsors/fc6ad4dd-3b30-4af7-99e2-b1c8aac6fb47/banniere_1790640292897_Image_ChatGPT_29_sept._2026_a_02_03_28.png
  documents/sponsors/fc6ad4dd-3b30-4af7-99e2-b1c8aac6fb47/logo_1790638263941_ChatGPT_Image_5_sept._2026_a_17_58_05.png
  documents/sponsors/fc6ad4dd-3b30-4af7-99e2-b1c8aac6fb47/logo_1790639927197_Image_ChatGPT_29_sept._2026_a_01_57_48.png
  documents/sponsors/fc6ad4dd-3b30-4af7-99e2-b1c8aac6fb47/logo_1790640224137_Image_ChatGPT_29_sept._2026_a_02_03_28.png
  proofs/prep_physique/e16c5cd5-166b-4efc-b920-b2345bdddb22/4956cb5b-caf1-4a2c-9107-635bbe96403a_1785457473514.jpeg
)

echo "Suppression de ${#FICHIERS} fichiers..."
supabase storage rm --linked --experimental ${FICHIERS/#/ss:///}

echo ""
echo "Contrôle (attendu : 400 = fichier absent, pour les 14) :"
REF=$(cat supabase/.temp/project-ref)
ABSENTS=0
for f in $FICHIERS; do
  code=$(curl -s -o /dev/null -w "%{http_code}" -I "https://$REF.supabase.co/storage/v1/object/public/$f")
  echo "$code  $f"
  [[ $code == 400 || $code == 404 ]] && ABSENTS=$((ABSENTS+1))
done
echo ""
echo "Résultat : $ABSENTS / ${#FICHIERS} fichiers absents."
