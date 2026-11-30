import { useState, useEffect } from 'react'
import { useColors } from '../../lib/theme'
import { styleCarteLiseree } from '../../lib/identite'
import { police } from '../../tokens'
import { chargerEntreesClub } from '../../lib/competition/chargerClub'
import { agregerClub } from '../../lib/competition/bilanClub'
import EtiquetteStatut from '../identite/EtiquetteStatut'

// Encart de l'accueil club : bilan du dernier week-end de toutes les équipes.
// Maquette locale (données d'exemple) : le parent ne l'affiche qu'en développement.
export default function EncartBilanClub({ equipes, club, onOuvrir }) {
  const colors = useColors()
  const [bilan, setBilan] = useState(null)
  const clubCle = JSON.stringify(club || {})
  const equipesCle = JSON.stringify((equipes || []).map(e => [e.id, e.nom]))

  useEffect(() => {
    let annule = false
    chargerEntreesClub(JSON.parse(equipesCle).map(([id, nom]) => ({ id, nom })), JSON.parse(clubCle))
      .then(entrees => { if (!annule) setBilan(agregerClub(entrees)) })
      .catch(() => { if (!annule) setBilan(null) })
    return () => { annule = true }
  }, [equipesCle, clubCle])

  if (!bilan?.weekend) return null
  const { weekend } = bilan
  const texte = { margin: 0, fontFamily: police.texte, fontSize: '13px', color: colors.text.secondary, lineHeight: 1.4 }
  return (
    <div style={{ marginBottom: '1.75rem' }}>
      <button type="button" onClick={onOuvrir} aria-label="Ouvrir la compétition du club"
        style={{ ...styleCarteLiseree(colors), padding: '14px 18px', paddingLeft: '21px', textAlign: 'left', cursor: 'pointer', width: '100%', font: 'inherit', color: 'inherit', display: 'block' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
          <p style={{ margin: 0, fontFamily: police.titre, fontWeight: 700, fontSize: '16px', color: colors.text.primary }}>Le dernier week-end du club</p>
          <EtiquetteStatut couleur={colors.accent.amber}>Données d'exemple</EtiquetteStatut>
        </div>
        <p style={{ margin: 0, fontFamily: police.titre, fontWeight: 700, fontSize: '22px', color: colors.text.primary, fontVariantNumeric: 'tabular-nums' }}>
          {weekend.G} victoire{weekend.G > 1 ? 's' : ''}, {weekend.N} nul{weekend.N > 1 ? 's' : ''}, {weekend.P} défaite{weekend.P > 1 ? 's' : ''}
        </p>
        <p style={{ ...texte, marginTop: '4px' }}>{weekend.J} match{weekend.J > 1 ? 's' : ''} joué{weekend.J > 1 ? 's' : ''} · {weekend.BP} buts marqués, {weekend.BC} encaissés</p>
      </button>
    </div>
  )
}
