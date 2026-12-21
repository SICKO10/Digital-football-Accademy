import { useCallback, useEffect, useMemo, useState } from 'react'
import { PorteeThemeClub } from '../../lib/ThemeProvider'
import { useDonnerCouleurClub } from '../../lib/clubTheme'
import { useColors } from '../../lib/theme'
import { texteSur } from '../../lib/identite'
import { police } from '../../tokens'
import { lireIdentiteSponsor } from '../../lib/identiteSponsor'
import { IdentiteSponsorContext, useIdentiteSponsor } from '../../lib/identiteSponsorContexte'

// Identité du sponsor (logo + couleur de marque) pour tout son espace et sa caisse.
// Sans couleur ou si la lecture échoue : vert habituel, rien ne casse.

function Fournisseur({ children }) {
  const [identite, setIdentite] = useState(null)
  const recharger = useCallback(() => lireIdentiteSponsor().then(({ identite: i }) => setIdentite(i)), [])
  useEffect(() => {
    let actif = true
    lireIdentiteSponsor().then(({ identite: i }) => { if (actif) setIdentite(i) })
    return () => { actif = false }
  }, [])
  // Hors lecture réussie : undefined garde la couleur mémorisée, null = vert par défaut.
  useDonnerCouleurClub(identite?.couleur_marque || null)
  const valeur = useMemo(() => ({ identite, recharger }), [identite, recharger])
  return <IdentiteSponsorContext.Provider value={valeur}>{children}</IdentiteSponsorContext.Provider>
}

// À poser autour de l'espace sponsor et de la caisse : les statuts restent verts.
export default function PorteeSponsor({ children }) {
  return (
    <PorteeThemeClub accentVert="statut">
      <Fournisseur>{children}</Fournisseur>
    </PorteeThemeClub>
  )
}

const initiales = nom => (nom || '').split(/\s+/).filter(Boolean).slice(0, 2).map(m => m[0]).join('').toUpperCase() || 'S'

// Logo du sponsor, ou ses initiales dans une pastille à sa couleur.
export function LogoSponsor({ nom, taille = 40, surMarque = false }) {
  const colors = useColors()
  const { identite } = useIdentiteSponsor()
  const [urlCassee, setUrlCassee] = useState(null)
  if (identite?.logo_url && urlCassee !== identite.logo_url) {
    // Sur un fond de marque, le logo est posé sur une tuile neutre pour rester lisible.
    const img = <img src={identite.logo_url} alt="" onError={() => setUrlCassee(identite.logo_url)} style={{ width: taille, height: taille, objectFit: 'contain', borderRadius: 8, flexShrink: 0, background: 'transparent', display: 'block' }} />
    return surMarque ? <div style={{ padding: 4, borderRadius: 12, background: colors.background.surface, flexShrink: 0, alignSelf: 'flex-start' }}>{img}</div> : img
  }
  const marque = colors.accent.brand || colors.accent.green
  // Sur la navigation peinte à la couleur de marque, la pastille s'inverse.
  const fond = surMarque ? colors.background.surface : marque
  const encre = surMarque ? colors.text.primary : texteSur(marque)
  return (
    <div aria-hidden="true" style={{ width: taille, height: taille, borderRadius: 8, flexShrink: 0, background: fond, color: encre, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: police.titre, fontWeight: 700, fontSize: Math.round(taille * 0.38) }}>
      {initiales(nom)}
    </div>
  )
}
