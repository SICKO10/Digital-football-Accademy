import { supabase } from '../supabase'
import { filtreDeRubrique } from './voileBanniere'
import { demanderSignatureImage, ajouterChampsSignes, urlUploadCloudinary } from './signatureUpload'

// Bannières photo personnalisées du dashboard club (PLAN-bannieres-club.md, bloc 1).
// Service Digital Football : seul un compte admin dépose les photos (outil du bloc 2),
// le club les lit. Stockage privé « bannieres-clubs », chemin club/<id du club>/<rubrique>.webp.
// Le fichier fait foi : présent = photo personnalisée, absent = photo Digital Football.
// Les droits sont posés côté base (supabase_bannieres_clubs.sql) : ce fichier ne fait que
// parler au stockage.

const BUCKET = 'bannieres-clubs'
const DUREE_URL_S = 3600
const MARGE_MS = 60 * 1000 // on renouvelle les adresses une minute avant leur expiration
const ABSENCE_MS = 30 * 1000 // une absence ou un échec est gardé peu de temps

// Les 15 rubriques acceptées par la base (même liste que supabase_bannieres_clubs.sql).
export const RUBRIQUES_BANNIERE_CLUB = [
  'bibliotheque', 'categories', 'configuration', 'deplacements', 'discipline', 'educateurs', 'evenements',
  'finance', 'mon-club', 'newsletter', 'planning', 'profil', 'projet-sportif', 'stats-equipe', 'taches',
]

export function cheminBanniereClub(clubId, rubrique) {
  if (!clubId || !RUBRIQUES_BANNIERE_CLUB.includes(rubrique)) return null
  return `club/${clubId}/${rubrique}.webp`
}

const memoire = new Map() // clubId -> { urls: { rubrique: url }, expire }
const enCours = new Map() // clubId -> promesse (évite deux listes simultanées)

// Photos personnalisées d'un club : { rubrique: adresse signée }. Objet vide s'il n'y en a pas,
// ou si la liste n'est pas lisible : le dashboard garde alors les photos Digital Football.
export async function banniereClubUrls(clubId, { forcer = false } = {}) {
  if (!clubId) return {}
  const connu = memoire.get(clubId)
  if (!forcer && connu && connu.expire > Date.now()) return connu.urls
  if (!forcer && enCours.has(clubId)) return enCours.get(clubId)

  const promesse = (async () => {
    let urls = {}
    let duree = DUREE_URL_S * 1000 - MARGE_MS
    try {
      const { data: fichiers, error } = await supabase.storage.from(BUCKET).list(`club/${clubId}`, { limit: 100 })
      if (error) throw error
      const rubriques = (fichiers || [])
        .map(f => (f.name || '').replace(/\.webp$/, ''))
        .filter(nom => RUBRIQUES_BANNIERE_CLUB.includes(nom))
      if (rubriques.length) {
        const { data: signees, error: errSign } = await supabase.storage
          .from(BUCKET)
          .createSignedUrls(rubriques.map(r => `club/${clubId}/${r}.webp`), DUREE_URL_S)
        if (errSign) throw errSign
        for (const s of signees || []) {
          if (!s.signedUrl || s.error) continue
          const rubrique = (s.path || '').split('/').pop().replace(/\.webp$/, '')
          if (rubrique) urls[rubrique] = s.signedUrl
        }
      } else {
        duree = ABSENCE_MS
      }
    } catch {
      urls = {}
      duree = ABSENCE_MS
    }
    memoire.set(clubId, { urls, expire: Date.now() + duree })
    return urls
  })()

  enCours.set(clubId, promesse)
  try { return await promesse } finally { enCours.delete(clubId) }
}

export function oublierBanniereClub(clubId) {
  memoire.delete(clubId)
  memoireReglages.delete(clubId)
}

// ── Réglage du filtre (voile) des photos : table bannieres_clubs_reglages (bloc 4) ──
// Une ligne par rubrique ; la rubrique '*' est le réglage par défaut du club. Aucune ligne = voile standard.
const memoireReglages = new Map() // clubId -> { reglages: { rubrique: { mode, couleur, intensite } }, expire }
const reglagesEnCours = new Map()

// Réglages d'un club : { rubrique: { mode, couleur, intensite } }. Objet vide si aucun réglage
// ou si la lecture échoue : le dashboard garde alors le voile standard.
export async function banniereClubReglages(clubId, { forcer = false } = {}) {
  if (!clubId) return {}
  const connu = memoireReglages.get(clubId)
  if (!forcer && connu && connu.expire > Date.now()) return connu.reglages
  if (!forcer && reglagesEnCours.has(clubId)) return reglagesEnCours.get(clubId)

  const promesse = (async () => {
    let reglages = {}
    let duree = DUREE_URL_S * 1000 - MARGE_MS
    try {
      const { data, error } = await supabase
        .from('bannieres_clubs_reglages')
        .select('rubrique, mode, couleur, intensite')
        .eq('club_id', clubId)
      if (error) throw error
      for (const l of data || []) reglages[l.rubrique] = { mode: l.mode, couleur: l.couleur || null, intensite: l.intensite }
      if (!Object.keys(reglages).length) duree = ABSENCE_MS
    } catch {
      reglages = {}
      duree = ABSENCE_MS
    }
    memoireReglages.set(clubId, { reglages, expire: Date.now() + duree })
    return reglages
  })()

  reglagesEnCours.set(clubId, promesse)
  try { return await promesse } finally { reglagesEnCours.delete(clubId) }
}

export { filtreDeRubrique }

// Réservés à l'outil admin (bloc 2) : la base refuse tout autre compte.
export async function envoyerBanniereClub(clubId, rubrique, blob) {
  const chemin = cheminBanniereClub(clubId, rubrique)
  if (!chemin) throw new Error('Rubrique inconnue')
  const { error } = await supabase.storage.from(BUCKET).upload(chemin, blob, { contentType: blob.type || 'image/webp', upsert: true, cacheControl: '3600' })
  memoire.delete(clubId)
  if (error) throw error
}

export async function supprimerBanniereClub(clubId, rubrique) {
  const chemin = cheminBanniereClub(clubId, rubrique)
  if (!chemin) throw new Error('Rubrique inconnue')
  const { error } = await supabase.storage.from(BUCKET).remove([chemin])
  memoire.delete(clubId)
  if (error) throw error
}

// ── Écritures du filtre et de l'identité (outil admin, bloc 6) ──
// La base refuse tout compte qui n'est pas admin Digital Football (droits posés par le bloc 4).

// Applique l'action calculée par actionDepuisFormulaire() (src/lib/reglageBanniere.js).
export async function enregistrerReglageBanniere(clubId, rubrique, action) {
  if (!clubId || !rubrique) throw new Error('Club ou rubrique manquant')
  if (action?.action === 'supprimer') {
    const { error } = await supabase.from('bannieres_clubs_reglages').delete().eq('club_id', clubId).eq('rubrique', rubrique)
    oublierBanniereClub(clubId)
    if (error) throw error
    return
  }
  if (action?.action === 'ecrire') {
    const { error } = await supabase.from('bannieres_clubs_reglages').upsert({
      club_id: clubId,
      rubrique,
      mode: action.ligne.mode,
      couleur: action.ligne.couleur ? action.ligne.couleur.toLowerCase() : null,
      intensite: action.ligne.intensite,
    }, { onConflict: 'club_id,rubrique' })
    oublierBanniereClub(clubId)
    if (error) throw error
    return
  }
  throw new Error('Action inconnue')
}

// Couleurs principale et secondaire du club : fonction SQL réservée aux admins (ne touche que ces 2 colonnes).
export async function enregistrerIdentiteClub(clubId, principale, secondaire) {
  const { data, error } = await supabase.rpc('admin_identite_club', { p_club_id: clubId, p_principale: principale, p_secondaire: secondaire })
  if (error) throw error
  return data
}

// ── Logo du club posé par Digital Football (outil admin, bloc 8) ──
// Envoi : signature demandée au serveur (l'API accepte un admin pour l'usage avatar_club), puis
// envoi chez Cloudinary dans le dossier du club. Enregistrement : fonction SQL admin_logo_club
// (la base refuse tout compte non admin, tout club non payant et toute adresse hors du dossier du club).
export async function envoyerLogoClub(clubId, fichier) {
  if (!clubId || !fichier) throw new Error('Club ou fichier manquant')
  const sig = await demanderSignatureImage({ usage: 'avatar_club', clubId })
  const formData = ajouterChampsSignes(new FormData(), sig)
  formData.append('file', fichier)
  const res = await fetch(urlUploadCloudinary(sig), { method: 'POST', body: formData })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.secure_url) throw new Error(data?.error?.message || `Envoi refusé (${res.status})`)
  return data.secure_url
}

export async function enregistrerLogoClub(clubId, url) {
  const { data, error } = await supabase.rpc('admin_logo_club', { p_club_id: clubId, p_url: url })
  if (error) throw error
  return data?.avatar_url || url
}
