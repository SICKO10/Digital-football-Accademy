// Petits formats partagés par les écrans de l'espace sponsor.
import { colors } from '../../tokens'

export function formatEuros(n) {
  const v = Number(n)
  if (!Number.isFinite(v)) return '0 €'
  return v.toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' €'
}

export function formatDate(d) {
  if (!d) return ''
  const x = new Date(String(d).length === 10 ? d + 'T12:00:00' : d)
  if (Number.isNaN(x.getTime())) return ''
  return x.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

// Couleur du club : seulement un hex valide, sinon la couleur de marque.
export function couleurClub(c) {
  return /^#[0-9a-fA-F]{6}$/.test(c || '') ? c : colors.accent.green
}

// Lien ouvrable : http(s) uniquement.
export function lienSur(url) {
  return /^https?:\/\//i.test(url || '') ? url : null
}

export const STATUTS_CONTRAT = {
  actif: { label: 'Actif', couleur: colors.accent.green },
  a_renouveler: { label: 'À renouveler', couleur: colors.accent.amber },
  cloture: { label: 'Clôturé', couleur: '#64748b' },
  termine: { label: 'Terminé', couleur: '#64748b' },
}

