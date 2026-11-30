import { useEffect, useState } from 'react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'
import { formaterDate } from '../../lib/sanctions'
import { InfoRgpdEcarts } from '../RgpdJoueur'
import { libelleTypeEcart, libelleConsequenceEcart } from '../../lib/ecarts'

// Carte « Vie d'équipe » côté joueur et parent (bloc 10 du chantier Discipline).
// Données : discipline_mes_ecarts() : date, type, conséquence. Jamais le
// commentaire du staff, jamais l'auteur, jamais un écart annulé. Ton neutre.
export default function EcartsFamille({ role = 'joueur' }) {
  const colors = useColors()
  const [lignes, setLignes] = useState([])
  const [ouvert, setOuvert] = useState(false)

  useEffect(() => {
    let annule = false
    ;(async () => {
      const { data, error } = await supabase.rpc('discipline_mes_ecarts')
      if (error) { console.warn('Écarts : lecture impossible', error.message); return }
      if (!annule) setLignes(data || [])
    })()
    return () => { annule = true }
  }, [])

  if (lignes.length === 0) return null
  const nomsDifferents = new Set(lignes.map(l => l.joueur_nom)).size > 1

  return (
    <>
    <div style={{ background: colors.background.surface, border: `1px solid ${colors.border.subtle}`, borderRadius: 12, padding: 14, marginBottom: 12 }}>
      <button onClick={() => setOuvert(o => !o)} aria-expanded={ouvert}
        style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'none', border: 'none', cursor: 'pointer', padding: 0, minHeight: 36, textAlign: 'left', fontFamily: 'inherit' }}>
        <span style={{ color: colors.text.primary, fontSize: 14, fontWeight: 800 }}>Vie d'équipe : points notés par l'éducateur</span>
        <span style={{ color: colors.text.faint, fontSize: 18 }}>{ouvert ? '−' : '+'}</span>
      </button>
      {ouvert && (
        <div style={{ marginTop: 8 }}>
          <p style={{ margin: '0 0 10px', fontSize: 12, color: colors.text.faint, lineHeight: 1.5 }}>
            Ce sont des repères internes à l'équipe, pour avancer ensemble. Ce ne sont pas des sanctions officielles. Un doute ou une erreur : parlez-en à l'éducateur.
          </p>
          <div style={{ display: 'grid', gap: 8 }}>
            {lignes.map(l => (
              <div key={l.ecart_id} style={{ border: `1px solid ${colors.border.subtle}`, borderRadius: 8, padding: 10 }}>
                <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: colors.text.primary }}>
                  {libelleTypeEcart(l.type_ecart)}{l.consequence !== 'aucune' ? ` · ${libelleConsequenceEcart(l.consequence)}` : ''}
                </p>
                <p style={{ margin: '2px 0 0', fontSize: 12, color: colors.text.faint }}>
                  {formaterDate(l.date_ecart)}{nomsDifferents ? ` · ${l.joueur_nom}` : ''}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
    {ouvert && <InfoRgpdEcarts role={role} />}
    </>
  )
}
