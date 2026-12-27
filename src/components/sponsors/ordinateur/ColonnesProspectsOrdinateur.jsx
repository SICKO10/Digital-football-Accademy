import { useColors } from '../../../lib/theme'
import { useSt } from '../../../lib/useStFinance'

const jourMois = (d) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })

// Pipeline des prospects sur ordinateur : une colonne par étape, cartes allégées
// (nom, montant, relance en rouge si elle est dépassée). Les colonnes se partagent
// la largeur disponible ; le défilement horizontal ne sert que sur écran très étroit.
export default function ColonnesProspectsOrdinateur({ prospects, statuts, onOuvrir }) {
  const colors = useColors()
  const st = useSt()
  const aujourdhui = new Date().toISOString().split('T')[0]

  return (
    <div style={{ display: 'flex', gap: '12px', overflowX: 'auto', paddingBottom: '8px', alignItems: 'flex-start' }}>
      {statuts.map(statut => {
        const colonne = prospects.filter(p => p.statut === statut.val)
        const total = colonne.reduce((s, p) => s + (Number(p.montant_potentiel) || 0), 0)
        return (
          <div key={statut.val} style={{ flex: '1 1 0', minWidth: '190px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px', padding: '4px 2px', marginBottom: '8px' }}>
              <span style={{ color: colors.text.primary, fontWeight: 700, fontSize: '13px', boxShadow: `inset 0 -2px 0 ${statut.couleur}`, paddingBottom: '2px' }}>{statut.label}</span>
              <span style={{ color: st.textFaint, fontSize: '12px', fontVariantNumeric: 'tabular-nums' }}>
                {colonne.length}{total > 0 ? ` · ${total.toLocaleString('fr-FR')} €` : ''}
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {colonne.map(p => {
                const relanceDepassee = p.date_relance && p.date_relance < aujourdhui && !['gagne', 'perdu'].includes(p.statut)
                return (
                  <button key={p.id} type="button" onClick={() => onOuvrir(p)}
                    style={{ ...st.card, padding: '10px 12px', cursor: 'pointer', textAlign: 'left', width: '100%', color: colors.text.primary, font: 'inherit' }}>
                    <span style={{ display: 'block', fontWeight: 700, fontSize: '14px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.nom_entreprise}</span>
                    {p.montant_potentiel != null && (
                      <span style={{ display: 'block', marginTop: '2px', fontSize: '13px', fontVariantNumeric: 'tabular-nums' }}>{Number(p.montant_potentiel).toLocaleString('fr-FR')} €</span>
                    )}
                    {p.date_relance && (
                      <span style={{ display: 'block', marginTop: '4px', fontSize: '12px', color: relanceDepassee ? colors.accent.red : st.textFaint, fontWeight: relanceDepassee ? 700 : 400 }}>
                        Relance {jourMois(p.date_relance)}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
