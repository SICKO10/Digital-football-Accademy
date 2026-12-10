import { useColors } from '../../lib/theme'
import { spacing, fontSize, forme } from '../../tokens'
import Carte from './Carte'
import { libelleTour } from '../../lib/coupes'

// Carte « parcours » d'une coupe : statut, frise des tours, prochain tour, buts.
// `parcours` vient de parcoursCoupes() (src/lib/coupes.js). Aucun point en coupe.
export default function ParcoursCoupe({ parcours, isMobile, style }) {
  const colors = useColors()
  const couleurStatut = {
    en_lice: colors.accent.green,
    vainqueur: colors.accent.green,
    elimine: colors.accent.red,
    a_confirmer: colors.accent.amber,
  }[parcours.statut] || colors.text.faint

  const texteStatut = (() => {
    if (parcours.statut === 'vainqueur') return 'Vainqueur'
    if (parcours.statut === 'elimine') {
      return parcours.tourElimination ? `Éliminé en ${parcours.tourElimination.label}` : 'Éliminé'
    }
    if (parcours.statut === 'a_confirmer') return 'Résultat à confirmer'
    return parcours.tourAtteint ? `En lice, ${parcours.tourAtteint.label}` : 'En lice'
  })()

  const couleurRes = (res) => res === 'V' ? colors.accent.green : res === 'N' ? colors.accent.amber : res === 'D' ? colors.accent.red : colors.border.default
  const diff = parcours.pour - parcours.contre

  return (
    <Carte identite isMobile={isMobile} style={{ borderLeft: `${forme.lisere} solid ${couleurStatut}`, ...style }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.lg, flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0 }}>
          <div className="dj-eyebrow" style={{ color: colors.text.faint }}>Coupe</div>
          <div style={{ fontSize: fontSize['4xl'], fontWeight: 800, color: colors.text.primary, marginTop: spacing.xs }}>{parcours.nom}</div>
        </div>
        <span style={{
          fontSize: fontSize.base, fontWeight: 700, padding: `${spacing.xs} ${spacing.base}`,
          borderRadius: forme.rayonPastille, background: `${couleurStatut}22`, color: couleurStatut, whiteSpace: 'nowrap',
        }}>{texteStatut}</span>
      </div>

      {parcours.tours.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing['2xl'] }}>
          {parcours.tours.map(t => {
            const joue = t.resultat !== null
            const c = couleurRes(t.resultat)
            return (
              <span key={t.code} style={{
                fontSize: fontSize.md, fontWeight: 700, padding: `${spacing.xs} ${spacing.base}`,
                borderRadius: forme.rayonPastille, whiteSpace: 'nowrap',
                background: joue ? `${c}22` : 'transparent',
                color: joue ? c : colors.text.faint,
                border: `1px ${joue ? 'solid' : 'dashed'} ${joue ? c : colors.border.default}`,
              }}>
                {t.label}{joue ? ` · ${t.resultat}` : ' · à venir'}
              </span>
            )
          })}
        </div>
      )}

      {parcours.prochainTour && (
        <p style={{ margin: `${spacing.lg} 0 0`, fontSize: fontSize.lg, color: colors.text.secondary }}>
          Prochain tour : {parcours.prochainTour}
          {parcours.prochainMatch?.adversaire ? ` contre ${parcours.prochainMatch.adversaire}` : ''}
        </p>
      )}

      {parcours.matchsSansTour.length > 0 && (
        <p style={{ margin: `${spacing.lg} 0 0`, fontSize: fontSize.md, color: colors.text.dim }}>
          {parcours.matchsSansTour.length} match{parcours.matchsSansTour.length > 1 ? 's' : ''} sans tour précisé
          {parcours.matchsSansTour.some(m => m.coupe_tour) ? ` (${[...new Set(parcours.matchsSansTour.map(m => libelleTour(m.coupe_tour)).filter(Boolean))].join(', ')})` : ''}
        </p>
      )}

      {parcours.joues > 0 && (
        <div style={{ display: 'flex', gap: spacing['2xl'], flexWrap: 'wrap', marginTop: spacing.lg, fontSize: fontSize.md, color: colors.text.dim }}>
          <span>{parcours.joues} match{parcours.joues > 1 ? 's' : ''} joué{parcours.joues > 1 ? 's' : ''}</span>
          <span>Buts pour {parcours.pour}</span>
          <span>Buts contre {parcours.contre}</span>
          <span>Diff {diff > 0 ? `+${diff}` : diff}</span>
        </div>
      )}
    </Carte>
  )
}
