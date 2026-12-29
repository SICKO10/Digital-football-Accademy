import { useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { useColors } from '../../lib/theme'
import { police } from '../../tokens'

// « Ce que la page apporte » : tuiles d'information repliables, partagées par Stages et Tournois.
// Déplié tant que `videParDefaut` est vrai (aucun élément dans la page), replié ensuite.
// Le choix de l'utilisateur est gardé dans localStorage sous `cle` (si disponible).
// tuiles : [{ Icone, titre, texte, bientot? }]
export default function BlocApport({ cle, titre, titreReplie, tuiles, accent, videParDefaut }) {
  const colors = useColors()
  const [choix, setChoix] = useState(() => {
    try { const v = localStorage.getItem(cle); return v === null ? null : v === '1' } catch { return null }
  })
  const ouvert = choix ?? videParDefaut
  const basculer = () => {
    const v = !ouvert
    setChoix(v)
    try { localStorage.setItem(cle, v ? '1' : '0') } catch { /* navigation privée : pas de mémoire */ }
  }
  if (!ouvert) {
    return (
      <button onClick={basculer} style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '10px', padding: '12px 16px', marginBottom: '18px', color: colors.text.primary, fontSize: '13px', fontWeight: 600, cursor: 'pointer', fontFamily: police.texte }}>
        {titreReplie}
        <ChevronDown size={18} color={accent} />
      </button>
    )
  }
  return (
    <div style={{ background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '12px', padding: '1.25rem', marginBottom: '18px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
        <p style={{ margin: 0, fontWeight: 800, fontSize: '15px', color: colors.text.primary }}>{titre}</p>
        <button onClick={basculer} style={{ background: 'transparent', border: 'none', color: colors.text.dim, fontSize: '12px', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontFamily: police.texte }}>
          Replier <ChevronUp size={16} />
        </button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '10px' }}>
        {tuiles.map(a => (
          <div key={a.titre} style={{ border: `1px solid ${colors.border.subtle}`, borderRadius: '10px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '6px', opacity: a.bientot ? 0.7 : 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
              <a.Icone size={20} color={accent} />
              {a.bientot && <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: colors.text.dim, border: `1px solid ${colors.border.default}`, borderRadius: '4px', padding: '2px 6px' }}>Bientôt</span>}
            </div>
            <p style={{ margin: 0, fontWeight: 700, fontSize: '13px', color: colors.text.primary }}>{a.titre}</p>
            <p style={{ margin: 0, fontSize: '12px', color: colors.text.dim, lineHeight: 1.4 }}>{a.texte}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
