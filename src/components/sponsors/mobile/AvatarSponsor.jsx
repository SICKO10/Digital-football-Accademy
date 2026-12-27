import { useState } from 'react'
import { useColors } from '../../../lib/theme'

const initiales = (nom = '') => nom.trim().split(/\s+/).slice(0, 2).map(m => m[0]?.toUpperCase() || '').join('') || '?'

// Rond avec le logo du sponsor, ou ses initiales s'il n'en a pas (ou si l'image ne charge pas).
export default function AvatarSponsor({ sponsor, taille = 40 }) {
  const colors = useColors()
  const [imageCassee, setImageCassee] = useState(null) // adresse du logo qui a échoué
  const base = { width: taille, height: taille, borderRadius: '50%', flexShrink: 0, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', background: colors.background.raised, border: `1px solid ${colors.border.subtle}` }
  if (sponsor.logo_url && imageCassee !== sponsor.logo_url) return <div style={base}><img src={sponsor.logo_url} alt="" onError={() => setImageCassee(sponsor.logo_url)} style={{ width: '100%', height: '100%', objectFit: 'contain' }} /></div>
  // Sans logo : un rond discret teinté de la couleur du niveau (si elle existe), initiales en gris doux.
  const teinte = /^#[0-9a-f]{6}$/i.test(sponsor.niveaux_partenariat?.couleur || '') ? sponsor.niveaux_partenariat.couleur : null
  return (
    <div aria-hidden="true" style={{ ...base, background: teinte ? `${teinte}1f` : colors.background.raised, border: `1px solid ${teinte ? `${teinte}55` : colors.border.subtle}`, color: colors.text.secondary, fontSize: `${Math.round(taille * 0.34)}px`, fontWeight: 600, letterSpacing: '0.04em' }}>
      {initiales(sponsor.entreprise)}
    </div>
  )
}
