import { useColors } from '../../../lib/theme'
import { useSt } from '../../../lib/useStFinance'
import { ChevronRight, ChevronLeft, Plus } from 'lucide-react'
import { Icone } from '../../identite'
import { ENTREES, RUBRIQUES_PLUS, entreeActive, saisonCourte } from './rubriquesMobile'

// Navigation mobile de Finance > Sponsors : barre segmentée à 4 entrées, liste
// « Plus », pastille de saison et bouton « + » flottant. Aucune donnée ici :
// tout vient de GestionSponsors par props.

export function NavSponsorsMobile({ vue, onChoisir, saison, saisons, onSaison, nbProspects = 0 }) {
  const colors = useColors()
  const active = entreeActive(vue)
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1rem' }}>
      <div role="tablist" aria-label="Rubriques sponsors"
        style={{ flex: 1, display: 'flex', background: colors.background.raised, border: `1px solid ${colors.border.subtle}`, borderRadius: '10px', padding: '3px', gap: '2px', minWidth: 0 }}>
        {ENTREES.map(e => {
          const actif = active === e.id
          return (
            <button key={e.id} type="button" role="tab" aria-selected={actif} onClick={() => onChoisir(e.id)}
              style={{
                flex: 1, minHeight: '38px', padding: '0 4px', border: 'none', borderRadius: '8px', cursor: 'pointer',
                fontSize: '13px', fontWeight: actif ? 700 : 600, whiteSpace: 'nowrap',
                background: actif ? colors.accent.brand : 'transparent',
                color: actif ? colors.accent.onBrand : colors.text.secondary,
              }}>
              {e.label}{e.id === 'prospects' && nbProspects > 0 ? ` ${nbProspects}` : ''}
            </button>
          )
        })}
      </div>
      <label style={{ position: 'relative', flexShrink: 0 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', minHeight: '38px', padding: '0 10px', borderRadius: '999px', border: `1px solid ${colors.border.default}`, color: colors.text.primary, fontSize: '12px', fontWeight: 600, background: colors.background.surface }}>
          {saisonCourte(saison)} ⌄
        </span>
        <select aria-label="Saison" value={saison} onChange={e => onSaison(e.target.value)}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer', fontSize: '16px' }}>
          {saisons.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </label>
    </div>
  )
}

// Liste affichée quand l'entrée « Plus » est ouverte.
export function ListePlus({ onChoisir }) {
  const colors = useColors()
  const st = useSt()
  return (
    <div style={{ ...st.card, padding: 0, overflow: 'hidden' }}>
      {RUBRIQUES_PLUS.map((r, i) => (
        <button key={r.id} type="button" onClick={() => onChoisir(r.id)}
          style={{ width: '100%', minHeight: '52px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 16px', background: 'none', border: 'none', borderTop: i ? `1px solid ${colors.border.subtle}` : 'none', color: colors.text.primary, fontSize: '15px', fontWeight: 600, cursor: 'pointer', textAlign: 'left' }}>
          {r.label}
          <Icone icone={ChevronRight} taille={18} />
        </button>
      ))}
    </div>
  )
}

// Retour vers la liste « Plus » depuis une de ses rubriques.
export function RetourPlus({ onRetour, titre }) {
  const colors = useColors()
  return (
    <button type="button" onClick={onRetour}
      style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', minHeight: '40px', padding: 0, marginBottom: '8px', background: 'none', border: 'none', color: colors.text.secondary, fontSize: '14px', fontWeight: 600, cursor: 'pointer' }}>
      <Icone icone={ChevronLeft} taille={18} /> Plus{titre ? ` · ${titre}` : ''}
    </button>
  )
}

export function BoutonAjoutFlottant({ onClick, label }) {
  const colors = useColors()
  return (
    <button type="button" onClick={onClick} aria-label={label}
      style={{ position: 'fixed', right: '16px', bottom: 'calc(20px + env(safe-area-inset-bottom))', zIndex: 80, width: '56px', height: '56px', borderRadius: '50%', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', background: colors.accent.brand, color: colors.accent.onBrand, boxShadow: '0 4px 14px rgba(0,0,0,0.3)' }}>
      <Icone icone={Plus} taille={26} />
    </button>
  )
}
