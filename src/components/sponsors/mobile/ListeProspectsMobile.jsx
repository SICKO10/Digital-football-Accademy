import { useState } from 'react'
import { useColors } from '../../../lib/theme'
import { useSt } from '../../../lib/useStFinance'

const jourMois = (d) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })

// Prospects en liste verticale (mobile) : pastilles par étape, une ligne par prospect.
export default function ListeProspectsMobile({ prospects, statuts, onOuvrir }) {
  const colors = useColors()
  const st = useSt()
  const [etape, setEtape] = useState('tous')
  const aujourdhui = new Date().toISOString().split('T')[0]
  const affiches = prospects.filter(p => etape === 'tous' || p.statut === etape)
  const pastilles = [{ val: 'tous', label: 'Tous', n: prospects.length }, ...statuts.map(s => ({ val: s.val, label: s.label, n: prospects.filter(p => p.statut === s.val).length }))]

  return (
    <div>
      <div style={{ display: 'flex', gap: '8px', marginBottom: '12px', overflowX: 'auto', paddingBottom: '4px' }}>
        {pastilles.map(p => {
          const actif = etape === p.val
          return (
            <button key={p.val} type="button" onClick={() => setEtape(p.val)} aria-pressed={actif}
              style={{ flexShrink: 0, minHeight: '36px', padding: '0 14px', borderRadius: '999px', cursor: 'pointer', fontSize: '13px', fontWeight: 600, whiteSpace: 'nowrap', border: `1px solid ${actif ? colors.accent.brand : colors.border.default}`, background: actif ? colors.accent.brand : 'transparent', color: actif ? colors.accent.onBrand : colors.text.primary }}>
              {p.label} ({p.n})
            </button>
          )
        })}
      </div>
      {affiches.length === 0 ? (
        <div style={{ ...st.card, textAlign: 'center', padding: '2rem 1rem', color: colors.text.secondary }}>Aucun prospect à cette étape.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {affiches.map(p => {
            const s = statuts.find(x => x.val === p.statut)
            const relanceDepassee = p.date_relance && p.date_relance < aujourdhui && !['gagne', 'perdu'].includes(p.statut)
            return (
              <button key={p.id} type="button" onClick={() => onOuvrir(p)}
                style={{ ...st.card, display: 'block', width: '100%', textAlign: 'left', cursor: 'pointer', padding: '12px 14px 12px 17px', boxShadow: `inset 4px 0 0 ${s?.couleur || colors.border.default}`, color: colors.text.primary }}>
                <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '15px', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.nom_entreprise}</span>
                  {s && <span style={{ flexShrink: 0, fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', border: `1px solid ${s.couleur}`, color: colors.text.primary }}>{s.label}</span>}
                </span>
                <span style={{ display: 'block', marginTop: '4px', fontSize: '12px', color: colors.text.secondary }}>
                  {[p.secteur, p.probabilite != null ? `${p.probabilite} %` : null].filter(Boolean).join(' · ')}
                  {p.date_relance && (
                    <span style={{ color: relanceDepassee ? colors.accent.red : undefined, fontWeight: relanceDepassee ? 700 : 400 }}>
                      {p.secteur || p.probabilite != null ? ' · ' : ''}relance {jourMois(p.date_relance)}
                    </span>
                  )}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
