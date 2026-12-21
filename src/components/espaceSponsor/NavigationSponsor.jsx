import { NavLink } from 'react-router-dom'
import { Home, Building2, Users, UserRound, ScanLine } from 'lucide-react'
import { useColors } from '../../lib/theme'
import { ThemeToggleButton } from '../../lib/ThemeProvider'
import { police } from '../../tokens'
import { CLASSE_CLIQUABLE } from '../../lib/identite'
import { LogoSponsor } from './PorteeSponsor'
import { useIdentiteSponsor } from '../../lib/identiteSponsorContexte'

// Navigation de l'espace sponsor : barre du bas sur téléphone, colonne à gauche sur ordinateur.
// Chaque entrée est une adresse (/sponsor, /sponsor/clubs...) : le bouton retour du téléphone marche.
function entreesSponsor(gerant) {
  return [
    { to: '/sponsor', fin: true, label: 'Accueil', Icone: Home },
    { to: '/sponsor/clubs', label: 'Clubs', Icone: Building2 },
    ...(gerant ? [{ to: '/sponsor/vendeurs', label: 'Vendeurs', Icone: Users }] : []),
    { to: '/sponsor/compte', label: 'Compte', Icone: UserRound },
    { to: '/caisse', label: 'Caisse', Icone: ScanLine },
  ]
}

export default function NavigationSponsor({ gerant, large, nomEntreprise, onDeconnexion }) {
  const colors = useColors()
  const { identite } = useIdentiteSponsor()
  // Avec une couleur de marque : la navigation est peinte à cette couleur, le texte
  // vient de `onBrand` (blanc ou encre, calculé pour rester lisible). Sans : look neutre.
  const marque = !!identite?.couleur_marque
  const fond = marque ? colors.accent.brand : null
  const encre = marque ? colors.accent.onBrand : null
  const entrees = entreesSponsor(gerant)
  const lien = (e, actif) => ({
    display: 'flex', alignItems: 'center', textDecoration: 'none', fontFamily: police.texte, boxSizing: 'border-box',
    color: marque ? encre : (actif ? colors.text.primary : colors.text.secondary), opacity: marque && !actif ? 0.88 : 1, fontWeight: actif ? 700 : 500,
    ...(large
      ? { gap: '12px', padding: '11px 12px', minHeight: '44px', fontSize: '15px', borderRadius: '6px', background: actif ? (marque ? 'rgba(0,0,0,0.16)' : colors.background.raised) : 'transparent', borderLeft: `3px solid ${actif ? (marque ? encre : colors.accent.green) : 'transparent'}` }
      : { flexDirection: 'column', justifyContent: 'center', gap: '3px', flex: 1, minHeight: '56px', fontSize: '11.5px', borderTop: `3px solid ${actif ? (marque ? encre : colors.accent.green) : 'transparent'}` }),
  })
  const items = entrees.map(e => (
    <NavLink key={e.to} to={e.to} end={e.fin} className={CLASSE_CLIQUABLE} style={({ isActive }) => lien(e, isActive)} aria-label={e.label}>
      <e.Icone size={large ? 20 : 22} strokeWidth={2} aria-hidden="true" />
      <span>{e.label}</span>
    </NavLink>
  ))

  if (!large) {
    return (
      <nav aria-label="Navigation de l'espace sponsor" style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 20, display: 'flex', background: fond || colors.background.surface, borderTop: `1px solid ${marque ? 'transparent' : colors.border.default}`, paddingBottom: 'env(safe-area-inset-bottom)' }}>
        {items}
      </nav>
    )
  }
  return (
    <nav aria-label="Navigation de l'espace sponsor" style={{ position: 'sticky', top: 0, alignSelf: 'flex-start', width: '230px', flexShrink: 0, minHeight: '100vh', boxSizing: 'border-box', padding: '28px 14px', background: fond || undefined, color: encre || undefined, borderRight: `1px solid ${marque ? 'transparent' : colors.border.default}`, display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <div style={{ padding: '0 12px 18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <LogoSponsor nom={nomEntreprise} taille={52} surMarque={marque} />
        <div>
          <div style={{ fontFamily: police.titre, fontSize: '17px', fontWeight: 700, lineHeight: 1.25, overflowWrap: 'anywhere' }}>{nomEntreprise || 'Mon espace'}</div>
          <div style={{ fontFamily: police.texte, fontSize: '12px', color: marque ? encre : colors.text.dim, opacity: marque ? 0.85 : 1, marginTop: '2px' }}>avec Digital Football</div>
        </div>
      </div>
      {items}
      <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: '8px' }}>
      <button type="button" onClick={onDeconnexion} style={{ flex: 1, background: 'transparent', color: marque ? encre : colors.text.secondary, border: `1px solid ${marque ? encre : colors.border.default}`, borderRadius: '6px', padding: '10px 14px', minHeight: '44px', cursor: 'pointer', fontFamily: police.texte, fontSize: '14px' }}>
        Se déconnecter
      </button>
      <ThemeToggleButton style={{ width: '44px', height: '44px', flexShrink: 0, ...(marque ? { color: encre, border: `1px solid ${encre}` } : {}) }} />
      </div>
    </nav>
  )
}
