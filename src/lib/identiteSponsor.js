// Logo et couleur de marque d'un sponsor (bloc 2 de PLAN-sponsor-design.md).
// Tout passe par les fonctions de la base : mon_identite_sponsor (lecture) et
// modifier_identite_sponsor (gérant seul). Le logo vit dans le stockage « logos-sponsors »,
// dans le dossier du compte.
import { supabase } from '../supabase'

export const BUCKET_LOGOS = 'logos-sponsors'
export const TAILLE_MAX_LOGO = 2 * 1024 * 1024
export const FORMATS_LOGO = ['image/png', 'image/jpeg', 'image/webp']
const COTE_MAX = 512

export async function lireIdentiteSponsor() {
  const { data, error } = await supabase.rpc('mon_identite_sponsor')
  if (error) return { identite: null, erreur: error }
  return { identite: data?.[0] || null, erreur: null }
}

export async function enregistrerIdentiteSponsor(logoUrl, couleur) {
  const { error } = await supabase.rpc('modifier_identite_sponsor', { p_logo_url: logoUrl || null, p_couleur: couleur || null })
  return { erreur: error }
}

export function messageErreurIdentite(erreur) {
  const m = `${erreur?.message || ''}`
  if (m.includes('RESERVE_GERANT')) return 'Seul le gérant du compte peut modifier le logo et la couleur.'
  if (m.includes('COULEUR_INVALIDE')) return 'Cette couleur n\'est pas valide. Choisissez-en une autre.'
  if (m.includes('LOGO_INVALIDE')) return 'Ce logo n\'est pas accepté. Déposez-le à nouveau.'
  return 'L\'enregistrement n\'a pas abouti. Réessayez dans un instant.'
}

// Vérifie le fichier avant tout envoi. Renvoie un message ou null.
export function verifierFichierLogo(fichier) {
  if (!fichier) return 'Aucun fichier choisi.'
  if (!FORMATS_LOGO.includes(fichier.type)) return 'Format refusé : choisissez une image PNG, JPEG ou WebP (pas de SVG).'
  if (fichier.size > TAILLE_MAX_LOGO) return 'Fichier trop lourd : 2 Mo au maximum.'
  return null
}

export function chargerImage(fichier) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(fichier)
    const img = new Image()
    img.onload = () => { URL.revokeObjectURL(url); resolve(img) }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image illisible')) }
    img.src = url
  })
}

// Réduit l'image à 512 px de côté au plus. PNG gardé (transparence), le reste en WebP.
export async function reduireLogo(fichier) {
  const img = await chargerImage(fichier)
  const echelle = Math.min(1, COTE_MAX / Math.max(img.naturalWidth, img.naturalHeight))
  const l = Math.max(1, Math.round(img.naturalWidth * echelle))
  const h = Math.max(1, Math.round(img.naturalHeight * echelle))
  const canvas = document.createElement('canvas')
  canvas.width = l; canvas.height = h
  canvas.getContext('2d').drawImage(img, 0, 0, l, h)
  const type = fichier.type === 'image/png' ? 'image/png' : 'image/webp'
  const blob = await new Promise(r => canvas.toBlob(r, type, 0.9))
  if (!blob) throw new Error('réduction impossible')
  return { blob, type, canvas }
}

// Couleur dominante (hors transparent, blanc et gris très clairs ou très sombres), ou null.
export function couleurDominante(canvas) {
  const p = document.createElement('canvas')
  p.width = 32; p.height = 32
  const c = p.getContext('2d', { willReadFrequently: true })
  c.drawImage(canvas, 0, 0, 32, 32)
  const px = c.getImageData(0, 0, 32, 32).data
  const seaux = new Map()
  for (let i = 0; i < px.length; i += 4) {
    const [r, g, b, a] = [px[i], px[i + 1], px[i + 2], px[i + 3]]
    if (a < 200) continue
    const max = Math.max(r, g, b), min = Math.min(r, g, b)
    if (max - min < 28 || max > 245 || max < 25) continue
    const cle = `${r >> 5}-${g >> 5}-${b >> 5}`
    const s = seaux.get(cle) || { n: 0, r: 0, g: 0, b: 0 }
    s.n++; s.r += r; s.g += g; s.b += b
    seaux.set(cle, s)
  }
  let meilleur = null
  for (const s of seaux.values()) if (!meilleur || s.n > meilleur.n) meilleur = s
  if (!meilleur) return null
  const h = v => Math.round(v / meilleur.n).toString(16).padStart(2, '0')
  return `#${h(meilleur.r)}${h(meilleur.g)}${h(meilleur.b)}`.toUpperCase()
}

// Envoie le logo dans le dossier du compte. Renvoie { url, chemin }.
export async function envoyerLogo(compteId, blob, type) {
  const ext = type === 'image/png' ? 'png' : 'webp'
  const chemin = `${compteId}/logo-${Date.now()}.${ext}`
  const { error } = await supabase.storage.from(BUCKET_LOGOS).upload(chemin, blob, { contentType: type, upsert: false, cacheControl: '3600' })
  if (error) return { url: null, chemin: null, erreur: error }
  const { data } = supabase.storage.from(BUCKET_LOGOS).getPublicUrl(chemin)
  return { url: data.publicUrl, chemin, erreur: null }
}

// Chemin dans le stockage d'après l'adresse publique (pour retirer l'ancien fichier).
export function cheminDepuisUrl(url) {
  const repere = `/object/public/${BUCKET_LOGOS}/`
  const i = url ? url.indexOf(repere) : -1
  return i === -1 ? null : decodeURIComponent(url.slice(i + repere.length).split('?')[0])
}

export async function retirerFichierLogo(url) {
  const chemin = cheminDepuisUrl(url)
  if (!chemin) return
  await supabase.storage.from(BUCKET_LOGOS).remove([chemin])
}
