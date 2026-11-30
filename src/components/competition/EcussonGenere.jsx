import { useId } from 'react'
import { initialesClub } from '../../lib/initialesClub'

// Écusson fictif d'un club adverse (données d'exemple) : initiales sur les deux
// couleurs du club. Si le club connecté a un logo, on l'affiche tel quel.
function luminance(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '')
  if (!m) return 0
  const n = parseInt(m[1], 16)
  const lin = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255)
}

export default function EcussonGenere({ nom, couleurs, logoUrl, taille = 32 }) {
  const id = useId().replace(/:/g, '')
  if (logoUrl) {
    return <img src={logoUrl} alt="" style={{ width: taille, height: taille, objectFit: 'contain', flexShrink: 0 }} />
  }
  const [c1 = '#1e3a8a', c2 = '#ffffff'] = couleurs || []
  const texte = luminance(c1) > 0.4 ? '#111' : '#fff'
  const forme = 'M20 2 L36 7 V20 C36 31 29 38.5 20 42 C11 38.5 4 31 4 20 V7 Z'
  return (
    <svg width={taille} height={taille * 1.1} viewBox="0 0 40 44" style={{ flexShrink: 0 }} aria-hidden="true">
      <defs><clipPath id={id}><path d={forme} /></clipPath></defs>
      <g clipPath={`url(#${id})`}>
        <rect x="0" y="0" width="40" height="44" fill={c1} />
        <rect x="0" y="31" width="40" height="13" fill={c2} />
      </g>
      <path d={forme} fill="none" stroke="rgba(128,128,128,0.55)" strokeWidth="1.2" />
      <text x="20" y="25" textAnchor="middle" fontSize="13" fontWeight="800" fontFamily="Barlow, sans-serif" fill={texte}>{initialesClub(nom)}</text>
    </svg>
  )
}
