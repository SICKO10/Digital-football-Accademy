import { useColors } from '../../lib/theme'
import { forme, spacing } from '../../tokens'

// En-tête compact des rubriques de l'espace joueur (PLAN-dashboard-joueur.md, lot 1) :
// un petit sur-titre, un titre d'environ 32 px (police sportive condensée, en majuscules),
// et une seule ligne de description. Plus de grand cadre ni de fond : le contenu de la page
// monte, les pages se ressemblent toutes.
// `accentMot` : le mot du titre mis en couleur (facultatif).
// `droite` : élément aligné à droite du titre (ex. un lien), facultatif.
export default function EnTetePage({ kicker, titre, accentMot, sousTitre, isMobile = false, droite, style }) {
  const colors = useColors()
  const couleur = colors.accent.green
  const parties = accentMot && titre.endsWith(accentMot) ? [titre.slice(0, titre.length - accentMot.length), accentMot] : [titre, null]

  return (
    <header style={{ paddingBottom: spacing.xl, borderBottom: `1px solid ${colors.border.subtle}`, ...style }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: spacing['2xl'], flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0 }}>
          {kicker && (
            <p style={{ margin: '0 0 4px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', fontWeight: 700, letterSpacing: '1.5px', textTransform: 'uppercase', color: couleur }}>
              <span aria-hidden="true" style={{ width: '20px', height: '3px', borderRadius: forme.rayonPastille, background: couleur, flexShrink: 0 }} />
              {kicker}
            </p>
          )}
          <h1 style={{ margin: 0, fontFamily: "'Barlow Condensed', 'Barlow', sans-serif", fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.5px', lineHeight: 1.05, fontSize: isMobile ? '28px' : '32px', color: colors.text.primary }}>
            {parties[0]}{parties[1] && <span style={{ color: couleur }}>{parties[1]}</span>}
          </h1>
          {sousTitre && (
            <p style={{ margin: `${spacing.sm} 0 0`, maxWidth: '720px', fontSize: '14px', color: colors.text.faint, lineHeight: 1.45 }}>{sousTitre}</p>
          )}
        </div>
        {droite}
      </div>
    </header>
  )
}
