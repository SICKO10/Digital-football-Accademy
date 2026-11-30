import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'
import { formaterDate } from '../../lib/sanctions'
import { TYPES_ECART, CONSEQUENCES_ECART, libelleTypeEcart, libelleConsequenceEcart, trierEcarts } from '../../lib/ecarts'

// Section « Vie d'équipe » d'une fiche joueur (bloc 10 du chantier Discipline).
// Écarts internes : distincts des sanctions officielles. L'éducateur saisit ;
// club et président lisent. Le commentaire reste au staff : la famille ne le
// voit jamais (la base ne le lui donne pas). lectureSeule : écran du club,
// qui consulte sans saisir (règle de la base). ficheId = equipe_joueurs.id.

const aujourdhui = () => {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

const messageErreur = (e) => {
  const t = String(e?.message || '')
  if (/droit insuffisant|row-level|permission denied/i.test(t)) return 'Tu n\'as pas le droit de noter ou modifier un écart pour ce joueur.'
  if (/futur/i.test(t)) return 'La date de l\'écart ne peut pas être dans le futur.'
  if (/annulé/i.test(t)) return 'Cet écart est annulé : il ne peut plus être modifié.'
  return `Enregistrement impossible : ${t || 'erreur inconnue'}`
}

const FORM_VIDE = () => ({ date_ecart: aujourdhui(), type_ecart: 'retard', consequence: 'rappel_oral', commentaire: '' })

export default function EcartsInternes({ ficheId, lectureSeule = false }) {
  const colors = useColors()
  const [ecarts, setEcarts] = useState(null)
  const [commentaires, setCommentaires] = useState({})
  const [formulaire, setFormulaire] = useState(null) // null | { id?, valeurs }
  const [annulation, setAnnulation] = useState(null) // null | { ecart, motif }
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(false)
  const [indisponible, setIndisponible] = useState(false)

  const charger = useCallback(async () => {
    const { data, error } = await supabase.from('ecarts_internes')
      .select('id, date_ecart, type_ecart, consequence, statut, annulation_motif, created_at')
      .eq('equipe_joueur_id', ficheId)
    if (error) { console.warn('Écarts : lecture impossible', error.message); setIndisponible(true); return }
    const liste = trierEcarts(data || [])
    const ids = liste.map(e => e.id)
    let parId = {}
    if (ids.length) {
      const { data: coms } = await supabase.from('ecarts_internes_commentaire').select('ecart_id, commentaire').in('ecart_id', ids)
      parId = Object.fromEntries((coms || []).map(c => [c.ecart_id, c.commentaire]))
    }
    setCommentaires(parId)
    setEcarts(liste)
  }, [ficheId])
  useEffect(() => { charger() }, [charger])

  if (indisponible || ecarts === null) return null

  const carte = { background: colors.background.surface, borderRadius: 10, padding: 12, border: `1px solid ${colors.border.subtle}` }
  const etiquette = { fontSize: 11, fontWeight: 700, color: colors.text.faint, display: 'block', marginBottom: 4 }
  const champ = { width: '100%', boxSizing: 'border-box', padding: '8px 10px', minHeight: 40, fontSize: 14, borderRadius: 8, border: `1px solid ${colors.border.default}`, background: colors.background.sunken, color: colors.text.primary, fontFamily: 'inherit' }
  const bouton = (couleur, plein = false) => ({
    background: plein ? couleur : 'none', color: plein ? '#fff' : couleur, border: `1px solid ${couleur}`, borderRadius: 8,
    padding: '8px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer', minHeight: 40, fontFamily: 'inherit',
  })

  const ouvrirNouveau = () => { setErreur(''); setFormulaire({ valeurs: FORM_VIDE() }) }
  const ouvrirModif = (e) => { setErreur(''); setFormulaire({ id: e.id, valeurs: { date_ecart: e.date_ecart, type_ecart: e.type_ecart, consequence: e.consequence, commentaire: commentaires[e.id] || '' } }) }

  const enregistrer = async () => {
    const v = formulaire.valeurs
    setEnCours(true); setErreur('')
    try {
      let id = formulaire.id
      if (id) {
        const { error } = await supabase.from('ecarts_internes').update({ date_ecart: v.date_ecart, type_ecart: v.type_ecart, consequence: v.consequence }).eq('id', id)
        if (error) throw error
      } else {
        const { data, error } = await supabase.from('ecarts_internes')
          .insert({ equipe_joueur_id: ficheId, date_ecart: v.date_ecart, type_ecart: v.type_ecart, consequence: v.consequence })
          .select('id').single()
        if (error) throw error
        id = data.id
      }
      const texte = (v.commentaire || '').trim()
      if (texte || commentaires[id] !== undefined) {
        const { error } = await supabase.from('ecarts_internes_commentaire').upsert({ ecart_id: id, commentaire: texte }, { onConflict: 'ecart_id' })
        if (error) throw error
      }
      setFormulaire(null)
      await charger()
    } catch (e) {
      setErreur(messageErreur(e))
    }
    setEnCours(false)
  }

  const annuler = async () => {
    const motif = annulation.motif.trim()
    if (!motif) { setErreur('Indique la raison de l\'annulation.'); return }
    setEnCours(true); setErreur('')
    const { error } = await supabase.from('ecarts_internes').update({ statut: 'annule', annulation_motif: motif }).eq('id', annulation.ecart.id)
    setEnCours(false)
    if (error) { setErreur(messageErreur(error)); return }
    setAnnulation(null)
    await charger()
  }

  const set = (k) => (ev) => setFormulaire(f => ({ ...f, valeurs: { ...f.valeurs, [k]: ev.target.value } }))

  return (
    <div style={{ ...carte, marginBottom: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <div>
          <p style={{ margin: 0, fontSize: 14, fontWeight: 800, color: colors.text.primary }}>Vie d'équipe</p>
          <p style={{ margin: '2px 0 0', fontSize: 12, color: colors.text.faint }}>Écarts internes. Ce n'est pas une sanction officielle.</p>
        </div>
        {!formulaire && !lectureSeule && <button onClick={ouvrirNouveau} style={bouton(colors.accent.blue)}>Noter un écart</button>}
      </div>

      {erreur && <p role="alert" style={{ color: colors.accent.red, fontSize: 13, fontWeight: 700, margin: '8px 0 0' }}>{erreur}</p>}

      {formulaire && (
        <div style={{ marginTop: 10, display: 'grid', gap: 10 }}>
          <div>
            <label style={etiquette} htmlFor={`ec-date-${ficheId}`}>Date</label>
            <input id={`ec-date-${ficheId}`} type="date" max={aujourdhui()} value={formulaire.valeurs.date_ecart} onChange={set('date_ecart')} style={champ} />
          </div>
          <div>
            <label style={etiquette} htmlFor={`ec-type-${ficheId}`}>Type d'écart</label>
            <select id={`ec-type-${ficheId}`} value={formulaire.valeurs.type_ecart} onChange={set('type_ecart')} style={champ}>
              {TYPES_ECART.map(t => <option key={t.cle} value={t.cle}>{t.libelle}</option>)}
            </select>
          </div>
          <div>
            <label style={etiquette} htmlFor={`ec-cons-${ficheId}`}>Conséquence</label>
            <select id={`ec-cons-${ficheId}`} value={formulaire.valeurs.consequence} onChange={set('consequence')} style={champ}>
              {CONSEQUENCES_ECART.map(c => <option key={c.cle} value={c.cle}>{c.libelle}</option>)}
            </select>
          </div>
          <div>
            <label style={etiquette} htmlFor={`ec-com-${ficheId}`}>Commentaire interne (jamais visible du joueur ni des parents)</label>
            <textarea id={`ec-com-${ficheId}`} rows={3} maxLength={1000} value={formulaire.valeurs.commentaire} onChange={set('commentaire')} style={{ ...champ, resize: 'vertical' }} />
          </div>
          <p style={{ margin: 0, fontSize: 12, color: colors.text.faint }}>Le joueur et ses parents verront la date, le type et la conséquence, rien d'autre.</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button onClick={enregistrer} disabled={enCours} style={bouton(colors.accent.blue, true)}>{enCours ? 'Enregistrement…' : 'Enregistrer'}</button>
            <button onClick={() => { setFormulaire(null); setErreur('') }} disabled={enCours} style={bouton(colors.text.faint)}>Fermer</button>
          </div>
        </div>
      )}

      {ecarts.length === 0 && !formulaire && (
        <p style={{ margin: '10px 0 0', fontSize: 13, color: colors.text.secondary }}>Aucun écart noté pour ce joueur.</p>
      )}

      <div style={{ display: 'grid', gap: 8, marginTop: ecarts.length ? 10 : 0 }}>
        {ecarts.map(e => {
          const annule = e.statut === 'annule'
          return (
            <div key={e.id} style={{ border: `1px solid ${colors.border.subtle}`, borderRadius: 8, padding: 10, opacity: annule ? 0.7 : 1 }}>
              <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: colors.text.primary, textDecoration: annule ? 'line-through' : 'none' }}>
                {libelleTypeEcart(e.type_ecart)} · {libelleConsequenceEcart(e.consequence)}
              </p>
              <p style={{ margin: '2px 0 0', fontSize: 12, color: colors.text.faint }}>
                {formaterDate(e.date_ecart)}{annule ? ` · annulé : ${e.annulation_motif}` : ''}
              </p>
              {commentaires[e.id] && (
                <p style={{ margin: '6px 0 0', fontSize: 13, color: colors.text.secondary }}>
                  <span style={{ fontWeight: 700 }}>Note interne : </span>{commentaires[e.id]}
                </p>
              )}
              {!annule && !lectureSeule && !formulaire && !annulation && (
                <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                  <button onClick={() => ouvrirModif(e)} style={bouton(colors.accent.blue)}>Modifier</button>
                  <button onClick={() => { setErreur(''); setAnnulation({ ecart: e, motif: '' }) }} style={bouton(colors.accent.red)}>Annuler l'écart</button>
                </div>
              )}
              {annulation?.ecart.id === e.id && (
                <div style={{ marginTop: 8, display: 'grid', gap: 8 }}>
                  <label style={etiquette} htmlFor={`ec-motif-${e.id}`}>Raison de l'annulation</label>
                  <input id={`ec-motif-${e.id}`} maxLength={300} value={annulation.motif} onChange={ev => setAnnulation(a => ({ ...a, motif: ev.target.value }))} style={champ} />
                  <p style={{ margin: 0, fontSize: 12, color: colors.text.faint }}>L'écart disparaît pour la famille et reste visible du staff.</p>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button onClick={annuler} disabled={enCours} style={bouton(colors.accent.red, true)}>Confirmer l'annulation</button>
                    <button onClick={() => { setAnnulation(null); setErreur('') }} disabled={enCours} style={bouton(colors.text.faint)}>Garder l'écart</button>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
