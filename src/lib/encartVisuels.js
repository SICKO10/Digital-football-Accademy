// Encart du bandeau côté sponsor (bloc 7 de PLAN-espace-sponsor-etape3.md).
// Envoi des visuels dans <compte>/encarts/ du stockage « logos-sponsors » (ajout seul : un fichier
// envoyé ne se retire pas), et messages d'erreur des fonctions mon_encart_sponsor / soumettre_encart.
import { supabase } from '../supabase'
import { BUCKET_LOGOS, FORMATS_LOGO, chargerImage } from './identiteSponsor'

export const TAILLE_MAX_VISUEL = 10 * 1024 * 1024 // fichier choisi, avant réduction
export const TAILLE_MAX_ENVOI = 2 * 1024 * 1024 // limite du stockage, après réduction

export function verifierFichierVisuel(fichier) {
  if (!fichier) return 'Aucun fichier choisi.'
  if (!FORMATS_LOGO.includes(fichier.type)) return 'Format refusé : choisissez une image PNG, JPEG ou WebP.'
  if (fichier.size > TAILLE_MAX_VISUEL) return 'Image trop lourde : 10 Mo au maximum.'
  return null
}

// Réduit l'image (côté le plus long limité). PNG gardé (transparence), le reste en WebP, sinon JPEG.
async function reduireVisuel(fichier, coteMax) {
  const img = await chargerImage(fichier)
  const echelle = Math.min(1, coteMax / Math.max(img.naturalWidth, img.naturalHeight))
  const l = Math.max(1, Math.round(img.naturalWidth * echelle))
  const h = Math.max(1, Math.round(img.naturalHeight * echelle))
  const canvas = document.createElement('canvas')
  canvas.width = l; canvas.height = h
  canvas.getContext('2d').drawImage(img, 0, 0, l, h)
  const essais = fichier.type === 'image/png' ? ['image/png'] : ['image/webp', 'image/jpeg']
  for (const type of essais) {
    const blob = await new Promise(r => canvas.toBlob(r, type, 0.88))
    if (blob && blob.type === type) return { blob, type }
  }
  throw new Error('réduction impossible')
}

export const reduireLogoEncart = fichier => reduireVisuel(fichier, 512)
export const reduireBanniere = fichier => reduireVisuel(fichier, 1600)

export async function envoyerVisuelEncart(dossier, prefixe, blob, type) {
  if (blob.size > TAILLE_MAX_ENVOI) return { url: null, erreur: { message: 'TROP_LOURD' } }
  const ext = type === 'image/png' ? 'png' : type === 'image/jpeg' ? 'jpg' : 'webp'
  const chemin = `${dossier}${prefixe}-${Date.now()}.${ext}`
  const { error } = await supabase.storage.from(BUCKET_LOGOS).upload(chemin, blob, { contentType: type, upsert: false, cacheControl: '3600' })
  if (error) return { url: null, erreur: error }
  return { url: supabase.storage.from(BUCKET_LOGOS).getPublicUrl(chemin).data.publicUrl, erreur: null }
}

// Même règle que la base : https:// obligatoire, un vrai nom de site, 500 caractères au plus.
export function lienValide(lien) {
  const l = (lien || '').trim()
  if (!l) return true
  return l.length <= 500 && /^https:\/\/[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}(:[0-9]{1,5})?([/?#]\S*)?$/.test(l)
}

const MESSAGES = {
  RESERVE_GERANT: 'Seul le gérant du compte peut gérer les encarts.',
  ACCES_REFUSE: 'Ce contrat n\'est plus rattaché à votre compte.',
  PARTENARIAT_CLOTURE: 'Ce partenariat est clôturé.',
  ENCARTS_NON_AUTORISES: 'Le club ne vous a pas ouvert la gestion de vos encarts.',
  SECTEUR_EXCLU: 'Les encarts ne sont pas proposés pour les jeux d\'argent.',
  DECLARATION_REQUISE: 'Cochez la case : l\'encart ne doit pas faire de publicité pour une boisson alcoolique.',
  ENCART_VIDE: 'Ajoutez au moins un logo, une bannière, une accroche ou un lien.',
  VISUEL_INVALIDE: 'Une des images n\'est pas acceptée. Déposez-la à nouveau.',
  ACCROCHE_INVALIDE: 'L\'accroche tient sur une ligne de 80 caractères au plus.',
  LIEN_INVALIDE: 'Le lien doit commencer par https:// et viser un site.',
  TROP_DE_SOUMISSIONS: 'Vous avez déjà soumis 10 encarts en 24 heures. Réessayez demain.',
  TROP_LOURD: 'Image trop lourde même après réduction (2 Mo au maximum). Choisissez une image plus simple.',
}

export function messageErreurEncart(erreur) {
  const m = `${erreur?.message || ''}`
  const cle = Object.keys(MESSAGES).find(k => m.includes(k))
  return cle ? MESSAGES[cle] : 'L\'opération n\'a pas abouti. Réessayez dans un instant.'
}
