import { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { useColors } from '../lib/theme'
import { lireEtatChiffres, reglerChiffres } from '../lib/nutritionMineurs'

// Fiche d'un joueur, côté éducateur et côté club : interrupteur « Chiffres nutrition (calories, poids) ».
// Pour un joueur mineur (ou dont l'âge est inconnu), l'app cache par défaut l'objectif de calories, les kcal
// et le suivi du poids. L'éducateur ou le club peut les réactiver si un professionnel de santé le conseille.
// Rien n'est affiché pour un joueur majeur ou sans compte. Aucune raison n'est saisie ni stockée.
export default function ReglageChiffresNutrition({ joueurId, style }) {
  const colors = useColors()
  const [etat, setEtat] = useState(null)
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState('')

  useEffect(() => {
    if (!joueurId) return undefined
    let annule = false
    lireEtatChiffres(supabase, { joueurId }).then(e => { if (!annule) setEtat(e) })
    return () => { annule = true }
  }, [joueurId])

  if (!joueurId || !etat || etat.mineur === 'non') return null

  const bascule = async () => {
    setEnCours(true); setErreur('')
    const r = await reglerChiffres(supabase, joueurId, !etat.reactive)
    if (r.erreur) setErreur(r.erreur)
    else if (r.etat) setEtat(r.etat)
    setEnCours(false)
  }

  const actif = etat.reactive
  return (
    <div style={{ background: colors.background.surface, border: `1px solid ${colors.border.subtle}`, borderRadius: 12, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', ...style }}>
      <div style={{ flex: 1, minWidth: 200 }}>
        <div style={{ color: colors.text.primary, fontWeight: 700, fontSize: 13 }}>Chiffres nutrition (calories, poids)</div>
        <div style={{ color: colors.text.faint, fontSize: 12, marginTop: 2, lineHeight: 1.4 }}>
          {actif
            ? 'Affichés pour ce joueur. À garder seulement si un professionnel de santé le conseille.'
            : 'Cachés pour ce joueur, qui est mineur ou dont l\'âge n\'est pas connu. À afficher seulement si un professionnel de santé le conseille.'}
        </div>
        {erreur && <div role="alert" style={{ color: colors.accent.red, fontSize: 12, marginTop: 4 }}>{erreur}</div>}
      </div>
      <button type="button" role="switch" aria-checked={actif} aria-label="Chiffres nutrition (calories, poids)" onClick={bascule} disabled={enCours}
        style={{ minHeight: 44, minWidth: 96, padding: '8px 14px', borderRadius: 999, fontWeight: 700, fontSize: 13, fontFamily: 'Barlow, sans-serif', cursor: enCours ? 'wait' : 'pointer',
          background: actif ? colors.accent.green : 'transparent', color: actif ? colors.black : colors.text.secondary,
          border: `1px solid ${actif ? colors.accent.green : colors.border.default}` }}>
        {actif ? 'Affichés' : 'Cachés'}
      </button>
    </div>
  )
}
