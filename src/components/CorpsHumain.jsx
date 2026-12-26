import { useColors } from '../lib/theme'
import { alpha } from '../tokens'
import { BODY_ZONES } from '../lib/zonesCorps'

// Dessin du corps vu de face (zones cliquables). Partagé entre Santé joueur et
// la fenêtre « Où as-tu mal ? » du sondage.
export default function CorpsHumain({ blessures = [], onZoneClick, selectedZone }) {
  const colors = useColors()
  const zonesBlessees = new Set(blessures.filter(b => b.statut !== 'gueri').map(b => b.zone_corps))

  const zoneStyle = (id) => {
    if (selectedZone === id) return { fill: colors.accent.blue + alpha.soft, stroke: colors.accent.blue }
    if (zonesBlessees.has(id)) return { fill: colors.accent.orange + alpha.medium, stroke: colors.accent.orange }
    return { fill: colors.background.raised, stroke: colors.border.subtle }
  }

  return (
    <svg viewBox="0 0 160 320" style={{ width: '100%', maxWidth: '170px', display: 'block' }}>
      {BODY_ZONES.map((z, i) => {
        const { fill, stroke } = zoneStyle(z.id)
        const common = { fill, stroke, strokeWidth: 1.2, cursor: onZoneClick ? 'pointer' : 'default', onClick: () => onZoneClick?.(z.id) }
        if (z.shape === 'circle') return <circle key={i} cx={z.cx} cy={z.cy} r={z.r} {...common} />
        if (z.shape === 'ellipse') return <ellipse key={i} cx={z.cx} cy={z.cy} rx={z.rx} ry={z.ry} {...common} />
        return <rect key={i} x={z.x} y={z.y} width={z.w} height={z.h} rx={z.rx} {...common} />
      })}
    </svg>
  )
}
