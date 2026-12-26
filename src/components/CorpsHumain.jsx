import { useState } from 'react'
import { useColors } from '../lib/theme'
import { alpha } from '../tokens'
import { BODY_ZONES, BODY_ZONES_DOS } from '../lib/zonesCorps'

// Dessin du corps, vu de face ou de dos (zones cliquables). Partagé entre Santé joueur et
// la fenêtre « Où as-tu mal ? » du sondage.
export default function CorpsHumain({ blessures = [], onZoneClick, selectedZone }) {
  const colors = useColors()
  const [vue, setVue] = useState('face')
  const zones = vue === 'dos' ? BODY_ZONES_DOS : BODY_ZONES
  const zonesBlessees = new Set(blessures.filter(b => b.statut !== 'gueri').map(b => b.zone_corps))

  const zoneStyle = (id) => {
    if (selectedZone === id) return { fill: colors.accent.blue + alpha.soft, stroke: colors.accent.blue }
    if (zonesBlessees.has(id)) return { fill: colors.accent.orange + alpha.medium, stroke: colors.accent.orange }
    return { fill: colors.background.raised, stroke: colors.border.subtle }
  }

  const boutonVue = (id, label) => (
    <button type="button" onClick={() => setVue(id)} aria-pressed={vue === id}
      style={{
        flex: 1, minHeight: '32px', cursor: 'pointer', fontSize: '12px', fontWeight: 600,
        borderRadius: '8px', border: `1px solid ${vue === id ? colors.accent.blue : colors.border.subtle}`,
        background: vue === id ? colors.accent.blue + alpha.soft : 'transparent',
        color: vue === id ? colors.accent.blue : colors.text.secondary,
      }}>{label}</button>
  )

  return (
    <div style={{ width: '100%', maxWidth: '170px' }}>
    <div style={{ display: 'flex', gap: '6px', marginBottom: '6px' }}>
      {boutonVue('face', 'Face')}
      {boutonVue('dos', 'Dos')}
    </div>
    <svg viewBox="0 0 160 320" style={{ width: '100%', display: 'block' }}>
      {zones.map((z, i) => {
        const { fill, stroke } = zoneStyle(z.id)
        const common = { fill, stroke, strokeWidth: 1.2, cursor: onZoneClick ? 'pointer' : 'default', onClick: () => onZoneClick?.(z.id) }
        if (z.shape === 'circle') return <circle key={i} cx={z.cx} cy={z.cy} r={z.r} {...common} />
        if (z.shape === 'ellipse') return <ellipse key={i} cx={z.cx} cy={z.cy} rx={z.rx} ry={z.ry} {...common} />
        return <rect key={i} x={z.x} y={z.y} width={z.w} height={z.h} rx={z.rx} {...common} />
      })}
    </svg>
    </div>
  )
}
