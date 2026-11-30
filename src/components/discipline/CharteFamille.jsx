import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'
import { libelleSaison } from '../../lib/saison'

// Carte « Charte du club à lire et valider » côté joueur et parent (bloc 9).
// Données : discipline_mes_chartes() (une ligne par joueur et charte en vigueur).
// Mineur : le joueur peut seulement indiquer « J'ai lu » ; seul un parent valide.
export default function CharteFamille({ nomClub = '' }) {
  const colors = useColors()
  const [lignes, setLignes] = useState(null)
  const [textes, setTextes] = useState({})
  const [ouvert, setOuvert] = useState(null)
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(null)

  const charger = useCallback(async () => {
    const { data, error } = await supabase.rpc('discipline_mes_chartes')
    if (error) { setErreur(`Impossible de charger la charte : ${error.message}`); setLignes([]); return }
    setLignes(data || [])
  }, [])
  useEffect(() => { charger() }, [charger])

  const lire = async (charteId) => {
    if (ouvert === charteId) { setOuvert(null); return }
    setOuvert(charteId)
    if (textes[charteId] !== undefined) return
    const { data, error } = await supabase.from('chartes_discipline').select('texte').eq('id', charteId).maybeSingle()
    setTextes(t => ({ ...t, [charteId]: error ? `Lecture impossible : ${error.message}` : (data?.texte || '') }))
  }

  const valider = async (l) => {
    const cle = `${l.charte_id}_${l.equipe_joueur_id}`
    setEnCours(cle); setErreur('')
    const { error } = await supabase.from('validations_charte').insert({
      charte_id: l.charte_id, equipe_joueur_id: l.equipe_joueur_id, qui: l.lien === 'parent' ? 'parent' : 'joueur',
    })
    setEnCours(null)
    if (error) setErreur(`Validation impossible : ${error.message}`)
    else charger()
  }

  if (!lignes || lignes.length === 0) return null

  return (
    <div style={{ marginBottom: 12 }}>
      {erreur && <p role="alert" style={{ color: colors.accent.red, fontSize: 13, fontWeight: 700, margin: '0 0 8px' }}>{erreur}</p>}
      {lignes.map(l => {
        const cle = `${l.charte_id}_${l.equipe_joueur_id}`
        const estParent = l.lien === 'parent'
        const dejaFait = !!l.ma_portee
        let etat
        if (l.valide) etat = 'La charte est validée.'
        else if (l.lu_par_joueur) etat = 'Lue par le joueur. Un parent doit encore la valider.'
        else etat = 'Pas encore validée.'
        const peutAgir = !l.valide && !dejaFait
        const libBouton = estParent ? 'Je valide la charte'
          : l.joueur_mineur ? 'J\'ai lu la charte' : 'Je valide la charte'
        return (
          <div key={cle} style={{ background: colors.background.surface, border: `1px solid ${colors.border.subtle}`, borderLeft: `3px solid ${l.valide ? colors.accent.green : colors.accent.amber}`, borderRadius: 12, padding: 14, marginBottom: 8 }}>
            <p style={{ margin: 0, fontWeight: 800, fontSize: 14, color: colors.text.primary }}>
              {l.titre || `Charte du club ${nomClub}`.trim()}
            </p>
            <p style={{ margin: '2px 0 8px', fontSize: 12, color: colors.text.faint }}>
              Saison {libelleSaison(l.saison)}{estParent ? ` · pour ${l.joueur_nom}` : ''}
            </p>
            <p style={{ margin: '0 0 8px', fontSize: 13, color: l.valide ? colors.accent.green : colors.text.secondary }}>{etat}</p>
            {ouvert === l.charte_id && (
              <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 13, lineHeight: 1.55, color: colors.text.secondary, margin: '0 0 10px', maxHeight: 360, overflowY: 'auto' }}>
                {textes[l.charte_id] === undefined ? 'Chargement…' : textes[l.charte_id]}
              </pre>
            )}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" onClick={() => lire(l.charte_id)}
                style={{ minHeight: 40, padding: '8px 14px', borderRadius: 10, fontSize: 13, fontWeight: 700, cursor: 'pointer', border: `1px solid ${colors.accent.blue}`, background: 'transparent', color: colors.accent.blue }}>
                {ouvert === l.charte_id ? 'Masquer la charte' : 'Lire la charte'}
              </button>
              {peutAgir && (
                <button type="button" disabled={enCours === cle} onClick={() => valider(l)}
                  style={{ minHeight: 40, padding: '8px 14px', borderRadius: 10, fontSize: 13, fontWeight: 700, cursor: 'pointer', border: `1px solid ${colors.accent.blue}`, background: colors.accent.blue, color: '#fff' }}>
                  {enCours === cle ? 'Enregistrement…' : libBouton}
                </button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
