import { useColors } from '../../../lib/theme'

const initiales = (nom = '') => nom.trim().split(/\s+/).slice(0, 2).map(m => m[0]?.toUpperCase() || '').join('') || '?'

// Rond avec le logo du sponsor, ou ses initiales s'il n'en a pas.
export default function AvatarSponsor({ sponsor, taille = 40 }) {
  const colors = useColors()
  const base = { width: taille, height: taille, borderRadius: '50%', flexShrink: 0, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', background: colors.background.raised, border: `1px solid ${colors.border.subtle}` }
  if (sponsor.logo_url) return <div style={base}><img src={sponsor.logo_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /></div>
  return <div aria-hidden="true" style={{ ...base, color: colors.text.primary, fontSize: `${Math.round(taille * 0.36)}px`, fontWeight: 700 }}>{initiales(sponsor.entreprise)}</div>
}
