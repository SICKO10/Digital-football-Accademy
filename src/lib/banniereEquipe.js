import { supabase } from '../supabase'

// Bannières photo des équipes (PLAN-bannieres.md, bloc 2).
// Stockage privé « bannieres-equipes », une seule photo par dossier, toujours nommée
// banniere.webp (remplacée à la place). Le fichier fait foi : présent = photo
// personnalisée, absent = photo générique. Les droits sont posés côté base
// (supabase_bannieres_equipes.sql) : ce fichier ne fait que parler au stockage.

const BUCKET = 'bannieres-equipes'
const DUREE_URL_S = 3600
const MARGE_MS = 60 * 1000 // on renouvelle l'adresse une minute avant son expiration

// Dossier de la photo : équipe d'un club, ou éducateur sans club.
export function cheminBanniere({ equipeId, educateurId }) {
  if (equipeId) return `equipe/${equipeId}/banniere.webp`
  if (educateurId) return `educateur/${educateurId}/banniere.webp`
  return null
}

const memoire = new Map() // chemin -> { url, expire } ; url null = pas de photo personnalisée

// Adresse signée de la photo, ou null s'il n'y en a pas (ou si elle n'est pas lisible).
export async function urlBanniere(chemin, { forcer = false } = {}) {
  if (!chemin) return null
  const connu = memoire.get(chemin)
  if (!forcer && connu && connu.expire > Date.now()) return connu.url
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(chemin, DUREE_URL_S)
  const url = error ? null : data?.signedUrl || null
  // Une absence est gardée peu de temps : un autre appareil a pu envoyer une photo entre-temps.
  memoire.set(chemin, { url, expire: Date.now() + (url ? DUREE_URL_S * 1000 - MARGE_MS : 30 * 1000) })
  return url
}

export async function envoyerBanniere(chemin, blob) {
  const { error } = await supabase.storage.from(BUCKET).upload(chemin, blob, { contentType: blob.type || 'image/webp', upsert: true, cacheControl: '3600' })
  memoire.delete(chemin)
  if (error) throw error
}

export async function supprimerBanniere(chemin) {
  const { error } = await supabase.storage.from(BUCKET).remove([chemin])
  memoire.delete(chemin)
  if (error) throw error
}
