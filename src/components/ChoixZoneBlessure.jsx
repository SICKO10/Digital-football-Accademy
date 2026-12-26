import { useState } from 'react'
import { useColors } from '../lib/theme'
import { fontSize, forme, spacing } from '../tokens'
import { ZONES_CORPS } from '../lib/zonesCorps'
import CorpsHumain from './CorpsHumain'

// Fenêtre « Où as-tu mal ? » : le joueur touche la zone sur le dessin (ou la
// choisit dans la liste) et peut préciser le ressenti. Rien n'est enregistré
// tant qu'il n'a pas validé ; onConfirmer({ zone, gravite }) fait le travail.
export default function ChoixZoneBlessure({ onConfirmer, onAnnuler, envoiEnCours = false, erreur = '' }) {
  const colors = useColors()
  const [zone, setZone] = useState('')
  const [gravite, setGravite] = useState('legere')

  const champ = { width: '100%', background: colors.background.raised, border: `1px solid ${colors.border.strong}`, borderRadius: forme.rayonPastille, padding: `${spacing.base} ${spacing.lg}`, color: colors.text.primary, fontSize: fontSize.lg, fontFamily: 'Barlow, sans-serif', boxSizing: 'border-box' }
  const etiquette = { color: colors.text.faint, fontSize: fontSize.base, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: spacing.xs, display: 'block', fontWeight: 700 }

  return (
    <div role="dialog" aria-modal="true" aria-label="Où as-tu mal ?"
      onClick={e => { if (e.target === e.currentTarget && !envoiEnCours) onAnnuler() }}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: spacing['2xl'] }}>
      <div style={{ background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '16px', padding: spacing['3xl'], width: '100%', maxWidth: '440px', maxHeight: '100%', overflowY: 'auto', boxSizing: 'border-box' }}>
        <p style={{ margin: 0, fontWeight: 800, fontSize: '20px', color: colors.text.primary }}>Où as-tu mal ?</p>
        <p style={{ margin: `${spacing.xs} 0 ${spacing.xl}`, fontSize: fontSize.lg, color: colors.text.faint, lineHeight: 1.5 }}>
          Touche la zone sur le dessin. Ton éducateur sera prévenu.
        </p>

        <div style={{ display: 'flex', gap: spacing['2xl'], alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <div style={{ width: '120px', flexShrink: 0 }}>
            <CorpsHumain selectedZone={zone} onZoneClick={setZone} />
          </div>
          <div style={{ flex: 1, minWidth: '160px' }}>
            <div style={{ marginBottom: spacing.base }}>
              <label style={etiquette} htmlFor="zone-blessure">Zone du corps</label>
              <select id="zone-blessure" style={champ} value={zone} onChange={e => setZone(e.target.value)}>
                <option value="">Choisir…</option>
                {ZONES_CORPS.map(z => <option key={z} value={z}>{z}</option>)}
              </select>
            </div>
            <div>
              <label style={etiquette} htmlFor="gravite-blessure">Ressenti (facultatif)</label>
              <select id="gravite-blessure" style={champ} value={gravite} onChange={e => setGravite(e.target.value)}>
                <option value="legere">Légère gêne</option>
                <option value="moderee">Douleur modérée</option>
                <option value="grave">Douleur forte</option>
              </select>
            </div>
          </div>
        </div>

        {erreur && <p style={{ margin: `${spacing.xl} 0 0`, color: colors.accent.red, fontSize: fontSize.lg }}>{erreur}</p>}

        <div style={{ display: 'flex', gap: spacing.md, marginTop: spacing['2xl'] }}>
          <button disabled={!zone || envoiEnCours} onClick={() => onConfirmer({ zone, gravite })}
            style={{ background: colors.accent.orange, color: colors.black, border: 'none', borderRadius: forme.rayonPastille, padding: `${spacing.base} ${spacing['3xl']}`, fontWeight: 700, cursor: !zone || envoiEnCours ? 'default' : 'pointer', opacity: !zone || envoiEnCours ? 0.5 : 1, fontSize: fontSize.lg, fontFamily: 'Barlow, sans-serif' }}>
            {envoiEnCours ? 'Envoi…' : 'Valider'}
          </button>
          <button disabled={envoiEnCours} onClick={onAnnuler}
            style={{ background: 'transparent', color: colors.text.faint, border: `1px solid ${colors.border.default}`, borderRadius: forme.rayonPastille, padding: `${spacing.md} ${spacing['2xl']}`, fontWeight: 600, cursor: 'pointer', fontSize: fontSize.lg, fontFamily: 'Barlow, sans-serif' }}>
            Annuler
          </button>
        </div>
      </div>
    </div>
  )
}
