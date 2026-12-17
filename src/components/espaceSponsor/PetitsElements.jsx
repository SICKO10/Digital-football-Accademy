import { useColors } from '../../lib/theme'
import { initialesClub } from '../../lib/chiffresSponsor'

export function Pastille({ texte, couleur }) {
  return (
    <span style={{ display: 'inline-block', fontSize: '11px', fontWeight: 700, padding: '3px 9px', borderRadius: '999px', color: couleur, border: `1px solid ${couleur}55`, background: `${couleur}14`, whiteSpace: 'nowrap' }}>
      {texte}
    </span>
  )
}

export function Logo({ url, nom, couleur, taille = 48 }) {
  const colors = useColors()
  const base = { width: taille, height: taille, borderRadius: '12px', flexShrink: 0 }
  if (url) return <img src={url} alt="" style={{ ...base, objectFit: 'cover', background: colors.background.raised }} />
  return (
    <div style={{ ...base, background: `${couleur}22`, border: `1px solid ${couleur}55`, color: couleur, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: Math.round(taille * 0.36), letterSpacing: '0.03em' }}>
      {initialesClub(nom)}
    </div>
  )
}
