import { useState } from 'react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'
import { messageErreurSponsor } from '../../lib/secteursSponsor'

// Case d'acceptation des CGU sponsor (E15), à afficher au gérant tant que
// cgu_acceptees_le est vide, avant la première offre.
// La base garde la première date d'acceptation (accepter_cgu_sponsor).
// onAccepte(date) est appelé quand l'acceptation est enregistrée.
function AcceptationCgu({ onAccepte }) {
  const colors = useColors()
  const [coche, setCoche] = useState(false)
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')

  async function accepter() {
    if (!coche || envoi) return
    setEnvoi(true)
    setErreur('')
    const { data, error } = await supabase.rpc('accepter_cgu_sponsor')
    setEnvoi(false)
    if (error) {
      setErreur(messageErreurSponsor(error))
      return
    }
    onAccepte?.(data)
  }

  const bloque = !coche || envoi

  return (
    <div style={{ background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '14px', padding: '18px' }}>
      <p style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: 700 }}>Avant votre première offre</p>
      <p style={{ margin: '0 0 14px', fontSize: '14px', color: colors.text.secondary, lineHeight: 1.6 }}>
        Lisez les conditions d'utilisation de l'espace sponsor : respect des adhérents, montants réels saisis en caisse, règles de votre secteur.
      </p>
      <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', marginBottom: '14px' }}>
        <input type="checkbox" checked={coche} onChange={e => setCoche(e.target.checked)}
          style={{ marginTop: '2px', accentColor: colors.accent.green, width: '16px', height: '16px', flexShrink: 0 }} />
        <span style={{ fontSize: '13px', color: colors.text.secondary, lineHeight: 1.5 }}>
          J'ai lu et j'accepte les{' '}
          <a href="/cgu-sponsor" target="_blank" rel="noreferrer" style={{ color: colors.accent.green }}>
            conditions d'utilisation de l'espace sponsor
          </a>.
        </span>
      </label>
      {erreur && <p style={{ color: colors.accent.red, fontSize: '13px', margin: '0 0 12px' }}>{erreur}</p>}
      <button onClick={accepter} disabled={bloque}
        style={{ background: bloque ? colors.border.strong : colors.accent.green, color: bloque ? colors.text.dim : colors.black, border: 'none', padding: '12px 20px', borderRadius: '8px', fontSize: '14px', fontWeight: 700, cursor: bloque ? 'not-allowed' : 'pointer', fontFamily: 'inherit' }}>
        {envoi ? 'Enregistrement...' : 'Accepter et continuer'}
      </button>
    </div>
  )
}

export default AcceptationCgu
