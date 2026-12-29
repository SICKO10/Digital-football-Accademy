import { useColors } from '../../lib/theme'
import { coqueVars } from '../../lib/menuLateral'

// Barre de sous-onglets d'une entrée regroupée du menu club (Finance, Organisation…),
// même rendu que celle du dashboard éducateur. Un seul sous-onglet accessible : pas de barre.
export default function SousOngletsGroupe({ items, actif, onChoisir }) {
  const colors = useColors()
  if (items.length < 2) return null
  return (
    <div role="tablist" className="df-onglets df-onglets-groupe" style={coqueVars(colors, colors.accent.green)}>
      <style>{`
        .df-onglets-groupe { margin-bottom: 22px; }
        .df-onglets-groupe .df-onglet { font-size: 22px; padding: 12px 22px 13px; color: var(--df-texte, #111111); opacity: 0.72; }
        .df-onglets-groupe .df-onglet:hover, .df-onglets-groupe .df-onglet[aria-selected="true"] { opacity: 1; }
        .df-onglets-groupe .df-onglet[aria-selected="true"] { box-shadow: inset 0 -4px 0 var(--df-accent, #1F7A4D); }
        @media (max-width: 639px) { .df-onglets-groupe .df-onglet { font-size: 19px; padding: 11px 16px 12px; } }
      `}</style>
      {items.map(it => (
        <button key={it.id} role="tab" aria-selected={actif === it.id} className="df-onglet" onClick={() => onChoisir(it.id)}>
          {it.label}
        </button>
      ))}
    </div>
  )
}
