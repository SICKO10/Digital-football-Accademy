import { useColors } from '../lib/theme'
import { initialesClub } from '../lib/initialesClub'

// Logo d'un club, ou à défaut un écusson aux initiales — cartes de résultats
// (Compétition > Résultats). Initiales : cf. lib/initialesClub.js.
export default function EcussonClub({ nom, logo, taille = 44, pastille = false }) {
  const colors = useColors()
  if (logo && pastille) {
    // Pastille à fond uni : encadre proprement un logo dont le fichier est tranché.
    const marge = Math.round(taille * 0.12)
    return (
      <span style={{ width: taille, height: taille, borderRadius: '50%', background: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0, boxSizing: 'border-box', padding: marge }}>
        <img src={logo} alt={nom || ''} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
      </span>
    )
  }
  if (logo) {
    return <img src={logo} alt={nom || ''} style={{ width: taille, height: taille, objectFit: 'contain', flexShrink: 0 }} />
  }
  return (
    <svg width={taille} height={taille * 1.1} viewBox="0 0 40 44" style={{ flexShrink: 0 }} role="img" aria-label={nom || ''}>
      <path d="M20 2 L36 7 V20 C36 31 29 38.5 20 42 C11 38.5 4 31 4 20 V7 Z" fill={colors.background.raised} stroke={colors.border.strong} strokeWidth="1.5" />
      <text x="20" y="25.5" textAnchor="middle" fontSize="12" fontWeight="800" fontFamily="Barlow, sans-serif" fill={colors.text.secondary}>{initialesClub(nom)}</text>
    </svg>
  )
}
