// Contrôles du logo d'un club avant envoi (outil admin « Bannières clubs », bloc 8).
// Logique pure, sans écran ni réseau. La base accepte seulement png, jpg, jpeg et webp
// (supabase_logo_club.sql) : gif et heic sont filtrés ici, avant l'envoi.

export const FORMATS_LOGO = ['image/png', 'image/jpeg', 'image/webp']
export const POIDS_MAX_LOGO = 5 * 1024 * 1024 // 5 Mo
export const COTE_MIN_LOGO = 128
export const COTE_CONSEILLE_LOGO = 512
const RATIO_CARRE_MAX = 1.15

const mo = (octets) => `${(octets / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`

// type : type MIME du fichier ; size en octets ; width et height en pixels (null si pas encore lus).
// Rend { erreur, avertissements } : une erreur bloque l'envoi, un avertissement le laisse possible.
export function evaluerLogo({ type, size, width = null, height = null } = {}) {
  if (!FORMATS_LOGO.includes(type)) {
    return { erreur: 'Format non accepté : choisis une image PNG, JPG ou WebP (pas de GIF, HEIC ni SVG).', avertissements: [] }
  }
  if (!size || size <= 0) return { erreur: 'Ce fichier est vide.', avertissements: [] }
  if (size > POIDS_MAX_LOGO) {
    return { erreur: `Image trop lourde (${mo(size)}) : 5 Mo au maximum. Réduis-la puis réessaie.`, avertissements: [] }
  }
  const avertissements = []
  if (width && height) {
    if (Math.min(width, height) < COTE_MIN_LOGO) {
      return { erreur: `Image trop petite (${width} x ${height} px) : au moins ${COTE_MIN_LOGO} px de côté, ${COTE_CONSEILLE_LOGO} px conseillés.`, avertissements: [] }
    }
    if (Math.min(width, height) < COTE_CONSEILLE_LOGO) {
      avertissements.push(`Image petite (${width} x ${height} px) : le logo risque d'être flou sur grand écran. ${COTE_CONSEILLE_LOGO} px de côté ou plus sont conseillés.`)
    }
    if (Math.max(width, height) / Math.min(width, height) > RATIO_CARRE_MAX) {
      avertissements.push('Image pas carrée : le logo sera affiché entier avec des marges. Un carré donne un meilleur rendu.')
    }
  }
  if (type === 'image/jpeg') {
    avertissements.push("Le JPG n'a pas de fond transparent : un fond blanc restera visible sur les bannières sombres. Un PNG ou WebP transparent est conseillé.")
  }
  return { erreur: null, avertissements }
}
