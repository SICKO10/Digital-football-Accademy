import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'
import { messageErreurSponsor } from '../../lib/secteursSponsor'
import { formatDate } from './formatSponsor'
import { Pastille } from './PetitsElements'
import AcceptationCgu from './AcceptationCgu'


const styles = colors => ({
  carte: { background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '14px', padding: '16px', marginBottom: '14px' },
  titre: { margin: '0 0 12px', fontSize: '15px', fontWeight: 700 },
  etiquette: { display: 'block', fontSize: '12px', color: colors.text.muted, marginBottom: '4px' },
  champ: { width: '100%', boxSizing: 'border-box', background: colors.background.raised, color: colors.text.primary, border: `1px solid ${colors.border.strong}`, borderRadius: '8px', padding: '10px 12px', fontSize: '14px', fontFamily: 'inherit' },
  texteDoux: { margin: 0, color: colors.text.secondary, fontSize: '14px', lineHeight: 1.6 },
  bouton: { border: 'none', borderRadius: '8px', padding: '12px 20px', fontSize: '14px', fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' },
  boutonDiscret: { background: 'transparent', color: colors.text.secondary, border: `1px solid ${colors.border.strong}`, borderRadius: '8px', padding: '10px 14px', cursor: 'pointer', fontSize: '13px', fontFamily: 'inherit' },
  STATUTS: {
  brouillon: { label: 'Brouillon', couleur: colors.text.muted },
  soumise: { label: 'À relire par le club', couleur: colors.accent.amber },
  publiee: { label: 'Publiée', couleur: colors.accent.green },
  retiree: { label: 'Retirée', couleur: colors.accent.red },
},
})

const FORM_VIDE = { type: 'aucune', valeur: '', conditions: '', debut: '', fin: '', majeurs: false, alcool: false }

function formDepuis(o) {
  if (!o || !o.offre_id || o.statut === 'retiree') return { ...FORM_VIDE, majeurs: !!o?.majeurs_obligatoire }
  return {
    type: o.type_remise || 'aucune',
    valeur: o.valeur == null ? '' : String(o.valeur),
    conditions: o.conditions || '',
    debut: o.date_debut || '',
    fin: o.date_fin || '',
    majeurs: !!o.reservee_majeurs || !!o.majeurs_obligatoire,
    alcool: !!o.declaration_non_alcool,
  }
}

function resume(o) {
  if (o.type_remise === 'pourcentage') return `${Number(o.valeur).toLocaleString('fr-FR')} % de remise`
  if (o.type_remise === 'montant') return `${Number(o.valeur).toLocaleString('fr-FR')} € de remise`
  return 'Avantage sans remise chiffrée'
}

// Offre QR d'une fiche club, côté sponsor (gérant seulement).
// Masqué pour un vendeur ou si la lecture est refusée.
function OffreQr({ sponsorId }) {
  const colors = useColors()
  const { carte, titre, etiquette, champ, texteDoux, bouton, boutonDiscret, STATUTS } = styles(colors)
  const [o, setO] = useState(null)
  const [etat, setEtat] = useState('chargement') // chargement | ok | masque | erreur
  const [form, setForm] = useState(FORM_VIDE)
  const [modif, setModif] = useState(false) // formulaire ouvert
  const [envoi, setEnvoi] = useState(false)
  const [confirmRetrait, setConfirmRetrait] = useState(false)
  const [message, setMessage] = useState(null)

  const charger = useCallback(async () => {
    const { data, error } = await supabase.rpc('offre_qr_de_fiche', { p_sponsor_id: sponsorId })
    if (error) { setEtat('erreur'); return }
    if (!data || data.length === 0) { setEtat('masque'); return }
    setO(data[0])
    setForm(formDepuis(data[0]))
    setModif(false)
    setEtat('ok')
  }, [sponsorId])

  useEffect(() => {
    let actif = true
    ;(async () => { await charger(); if (!actif) return })()
    return () => { actif = false }
  }, [charger])

  const maj = (k, v) => setForm(f => ({ ...f, [k]: v }))

  async function appeler(nom, args, texteOk) {
    setEnvoi(true); setMessage(null)
    const { error } = await supabase.rpc(nom, args)
    setEnvoi(false)
    if (error) { setMessage({ type: 'erreur', texte: messageErreurSponsor(error) }); return false }
    await charger()
    if (texteOk) setMessage({ type: 'ok', texte: texteOk })
    return true
  }

  const enregistrer = () => appeler('sauver_offre_qr', {
    p_sponsor_id: sponsorId,
    p_type_remise: form.type,
    p_valeur: form.type === 'aucune' ? null : Number(String(form.valeur).replace(',', '.')),
    p_conditions: form.conditions,
    p_date_debut: form.debut || null,
    p_date_fin: form.fin || null,
    p_reservee_majeurs: form.majeurs,
    p_declaration_non_alcool: form.alcool,
  }, 'Brouillon enregistré. Envoyez-le au club quand il est prêt.')

  const soumettre = () => appeler('soumettre_offre_qr', { p_offre_id: o.offre_id }, 'Offre envoyée au club pour relecture.')
  const retirer = async () => {
    setConfirmRetrait(false)
    await appeler('retirer_offre_qr', { p_offre_id: o.offre_id }, 'Offre retirée.')
  }

  if (etat === 'chargement') return null
  if (etat === 'masque') return null
  if (etat === 'erreur') {
    return <div style={carte}><h2 style={titre}>Offre QR</h2><p style={{ ...texteDoux, color: colors.accent.red }}>L'offre n'a pas pu être chargée. Réessayez dans un instant.</p></div>
  }

  const enCours = o.offre_id && o.statut !== 'retiree'
  const st = o.offre_id ? STATUTS[o.statut] : null

  // 1. Secteur sans offre possible
  if (!o.offre_possible) {
    const jeux = o.secteur === 'jeux_argent'
    return (
      <div style={carte}>
        <h2 style={titre}>Offre QR</h2>
        <p style={texteDoux}>
          {jeux
            ? 'Les offres en caisse ne sont pas ouvertes aux jeux d\'argent et aux paris : le public des clubs compte de nombreux mineurs. Votre partenariat avec le club n\'est pas modifié.'
            : 'Votre secteur d\'activité ne permet pas de proposer une offre en caisse.'}
        </p>
      </div>
    )
  }

  // 2. CGU à accepter avant la première offre
  if (!o.cgu_acceptees_le) {
    return (
      <div style={{ marginBottom: '14px' }}>
        <h2 style={titre}>Offre QR</h2>
        <AcceptationCgu onAccepte={() => charger()} />
      </div>
    )
  }

  const alcool = !!o.declaration_alcool_requise
  const formulaireOuvert = modif || !enCours
  const bloque = envoi || (alcool && !form.alcool) || (form.type !== 'aucune' && String(form.valeur).trim() === '')

  return (
    <div style={carte}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
        <h2 style={{ ...titre, margin: 0 }}>Offre QR</h2>
        {st && <Pastille texte={st.label} couleur={st.couleur} />}
      </div>

      {o.contrat_termine && (
        <p style={{ ...texteDoux, color: colors.accent.amber, marginBottom: '12px' }}>Le contrat avec ce club est terminé : plus de nouvelle offre possible.</p>
      )}

      {!enCours && !modif && (
        <p style={{ ...texteDoux, marginBottom: '14px' }}>
          {o.offre_id
            ? `Votre dernière offre a été retirée${o.retiree_le ? ` le ${formatDate(o.retiree_le)}` : ''}. Vous pouvez en préparer une nouvelle.`
            : 'Proposez un avantage aux adhérents du club : ils le présenteront chez vous avec leur carte QR. Le club relit votre offre avant de la publier.'}
        </p>
      )}

      {enCours && !modif && (
        <div style={{ marginBottom: '12px' }}>
          <div style={{ fontSize: '16px', fontWeight: 700 }}>{resume(o)}</div>
          {o.conditions && <p style={{ ...texteDoux, marginTop: '6px', overflowWrap: 'anywhere' }}>{o.conditions}</p>}
          <p style={{ ...texteDoux, marginTop: '6px', color: colors.text.muted, fontSize: '13px' }}>
            Du {formatDate(o.date_debut)}{o.date_fin ? ` au ${formatDate(o.date_fin)}` : ', sans date de fin'}
            {o.reservee_majeurs ? ' · réservée aux majeurs' : ''}
          </p>
          {o.statut === 'brouillon' && <p style={{ ...texteDoux, marginTop: '8px' }}>Ce brouillon n'est pas encore visible du club. Envoyez-le pour qu'il le relise.</p>}
          {o.statut === 'soumise' && <p style={{ ...texteDoux, marginTop: '8px' }}>Le club a reçu votre offre et la relit avant de la publier.</p>}
          {o.statut === 'publiee' && <p style={{ ...texteDoux, marginTop: '8px' }}>Offre publiée par le club{o.publiee_le ? ` le ${formatDate(o.publiee_le)}` : ''}. La modifier la repassera en brouillon : le club devra la relire.</p>}
        </div>
      )}

      {formulaireOuvert && !o.contrat_termine && (
        <div style={{ display: 'grid', gap: '12px' }}>
          <div>
            <label style={etiquette}>Type d'avantage</label>
            <select value={form.type} onChange={e => maj('type', e.target.value)} style={champ}>
              <option value="aucune">Sans remise chiffrée (avantage à décrire)</option>
              <option value="pourcentage">Pourcentage de remise</option>
              <option value="montant">Montant de remise en euros</option>
            </select>
          </div>
          {form.type !== 'aucune' && (
            <div>
              <label style={etiquette}>{form.type === 'pourcentage' ? 'Remise en % (de 1 à 100)' : 'Remise en € (jusqu\'à 10 000)'}</label>
              <input type="number" inputMode="decimal" min="0" step="0.01" value={form.valeur} onChange={e => maj('valeur', e.target.value)} style={champ} />
            </div>
          )}
          <div>
            <label style={etiquette}>Conditions (500 caractères au plus)</label>
            <textarea rows={3} maxLength={500} value={form.conditions} onChange={e => maj('conditions', e.target.value)}
              placeholder="Ex : sur présentation de la carte, une fois par semaine, hors menu du jour."
              style={{ ...champ, resize: 'vertical' }} />
          </div>
          <div style={{ display: 'grid', gap: '12px', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
            <div>
              <label style={etiquette}>Début (aujourd'hui si vide)</label>
              <input type="date" value={form.debut} onChange={e => maj('debut', e.target.value)} style={champ} />
            </div>
            <div>
              <label style={etiquette}>Fin (facultative)</label>
              <input type="date" value={form.fin} onChange={e => maj('fin', e.target.value)} style={champ} />
            </div>
          </div>

          <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: o.majeurs_obligatoire ? 'default' : 'pointer' }}>
            <input type="checkbox" checked={form.majeurs || !!o.majeurs_obligatoire} disabled={!!o.majeurs_obligatoire}
              onChange={e => maj('majeurs', e.target.checked)}
              style={{ marginTop: '2px', accentColor: colors.accent.green, width: '16px', height: '16px', flexShrink: 0 }} />
            <span style={{ fontSize: '13px', color: colors.text.secondary, lineHeight: 1.5 }}>
              Offre réservée aux majeurs{o.majeurs_obligatoire ? ' (obligatoire pour votre secteur)' : ''}
            </span>
          </label>

          {alcool && (
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer' }}>
              <input type="checkbox" checked={form.alcool} onChange={e => maj('alcool', e.target.checked)}
                style={{ marginTop: '2px', accentColor: colors.accent.green, width: '16px', height: '16px', flexShrink: 0 }} />
              <span style={{ fontSize: '13px', color: colors.text.secondary, lineHeight: 1.5 }}>
                Cette offre ne porte pas sur de l'alcool.
              </span>
            </label>
          )}

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button onClick={enregistrer} disabled={bloque} style={{ ...bouton, background: bloque ? colors.border.strong : colors.accent.green, color: bloque ? colors.text.dim : colors.black, cursor: bloque ? 'not-allowed' : 'pointer' }}>
              {envoi ? 'Enregistrement...' : 'Enregistrer le brouillon'}
            </button>
            {modif && <button onClick={() => { setForm(formDepuis(o)); setModif(false); setMessage(null) }} disabled={envoi} style={boutonDiscret}>Annuler</button>}
          </div>
        </div>
      )}

      {enCours && !modif && (
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          {o.statut === 'brouillon' && !o.contrat_termine && (
            <button onClick={soumettre} disabled={envoi} style={{ ...bouton, background: colors.accent.green, color: colors.black, opacity: envoi ? 0.6 : 1 }}>
              {envoi ? 'Envoi...' : 'Envoyer au club'}
            </button>
          )}
          {!o.contrat_termine && <button onClick={() => { setModif(true); setMessage(null) }} disabled={envoi} style={boutonDiscret}>Modifier</button>}
          {!confirmRetrait
            ? <button onClick={() => setConfirmRetrait(true)} disabled={envoi} style={boutonDiscret}>Retirer l'offre</button>
            : (
              <span style={{ display: 'inline-flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '13px', color: colors.text.secondary }}>Retirer cette offre ?</span>
                <button onClick={retirer} disabled={envoi} style={{ ...boutonDiscret, color: colors.accent.red, borderColor: colors.accent.red }}>Oui, retirer</button>
                <button onClick={() => setConfirmRetrait(false)} style={boutonDiscret}>Non</button>
              </span>
            )}
        </div>
      )}

      {message && <p style={{ margin: '12px 0 0', fontSize: '14px', lineHeight: 1.6, color: message.type === 'ok' ? colors.accent.green : colors.accent.red }}>{message.texte}</p>}
    </div>
  )
}


export default OffreQr
