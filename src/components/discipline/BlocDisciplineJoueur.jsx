import { useEffect, useState } from 'react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'
import { alpha } from '../../tokens'
import { bornesDatesSaison, saisonActuelle } from '../../lib/saison'
import {
  MOTIFS_SANCTION, libelleMotif, libelleSuspension, libelleDuree, formaterDate,
  avertissementsDecompte, chargerSanctions, cartonsCompteDansMatch,
} from '../../lib/sanctions'

// Bloc Discipline d'une fiche joueur (bloc 3 du chantier Discipline).
// Affiche l'état officiel (suspendu ou non), les cartons de la saison et
// l'historique des sanctions ; permet de saisir, modifier, corriger le compteur
// et annuler une décision de la commission. Les droits sont ceux de la base
// (RLS) : un compte en lecture seule voit tout mais ses enregistrements sont
// refusés avec un message clair. Aucun écart interne ici (bloc 10).
// ficheId = identifiant de la ligne d'effectif (equipe_joueurs.id).

const aujourdhui = () => {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

const euros = (centimes) => (centimes == null ? '' : `${(centimes / 100).toLocaleString('fr-FR', { minimumFractionDigits: centimes % 100 ? 2 : 0 })} €`)

const messageErreur = (e) => {
  const t = String(e?.message || '')
  if (/droit insuffisant|row-level|permission denied/i.test(t)) return 'Tu n\'as pas le droit de modifier une sanction pour ce joueur (lecture seule).'
  if (/annulée/i.test(t)) return 'Cette sanction est annulée : elle ne peut plus être modifiée.'
  if (/motif de la correction/i.test(t)) return 'Indique la raison de la correction du compteur.'
  if (/motif d'annulation/i.test(t)) return 'Indique la raison de l\'annulation.'
  return `Enregistrement impossible : ${t || 'erreur inconnue'}`
}

const FORM_VIDE = () => ({
  motif: '', nbMatchs: '', nbSursis: '', dateFin: '', amende: '',
  dateDecision: aujourdhui(), dateEffet: aujourdhui(), precision: '',
})

// lectureSeule : l'éducateur d'un club voit les sanctions mais ne les saisit pas
// (décision du président ou du responsable de la discipline, côté club).
export default function BlocDisciplineJoueur({ ficheId, prefill = null, onChange, lectureSeule = false }) {
  const colors = useColors()
  const [etat, setEtat] = useState({ chargement: true })
  // Ouverture depuis une alerte (bloc 4) : formulaire déjà pré-rempli.
  const [formulaire, setFormulaire] = useState(() => (prefill ? { valeurs: { ...FORM_VIDE(), ...prefill } } : null)) // null | { id?, valeurs }
  const [rechargement, setRechargement] = useState(0)
  const [correction, setCorrection] = useState(null) // null | { sanction, reste, motif }
  const [annulation, setAnnulation] = useState(null) // null | { sanction, motif }
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(false)

  useEffect(() => {
    let annule = false
    ;(async () => {
      try {
        const tout = await chargerSanctions(supabase)
        const sanctions = tout.filter(s => s.equipe_joueur_id === ficheId)
        const ids = sanctions.map(s => s.id)
        const [{ data: internes }, cartons] = await Promise.all([
          ids.length ? supabase.from('sanctions_discipline_interne').select('sanction_id, precision_interne').in('sanction_id', ids) : Promise.resolve({ data: [] }),
          chargerCartonsSaison(ficheId),
        ])
        const parId = new Map((internes || []).map(i => [i.sanction_id, i.precision_interne]))
        if (!annule) setEtat({ chargement: false, sanctions: sanctions.map(s => ({ ...s, precision_interne: parId.get(s.id) || '' })), cartons })
      } catch (e) {
        console.warn('Discipline : lecture impossible', e?.message)
        if (!annule) setEtat({ chargement: false, indisponible: true })
      }
    })()
    return () => { annule = true }
  }, [ficheId, rechargement])

  if (etat.chargement) return null
  if (etat.indisponible) return null

  const { sanctions, cartons } = etat
  const actives = sanctions.filter(s => s.statutAffiche === 'suspendu')

  const carte = { background: colors.background.surface, borderRadius: '10px', padding: '12px', border: `1px solid ${colors.border.subtle}` }
  const etiquette = { fontSize: '11px', fontWeight: 700, color: colors.text.faint, display: 'block', marginBottom: '4px' }
  const champ = { width: '100%', boxSizing: 'border-box', padding: '8px 10px', minHeight: '40px', fontSize: '14px', borderRadius: '8px', border: `1px solid ${colors.border.default}`, background: colors.background.sunken, color: colors.text.primary, fontFamily: 'inherit' }
  const bouton = (couleur, plein = false) => ({
    background: plein ? couleur : 'none', color: plein ? '#fff' : couleur, border: `1px solid ${couleur}`, borderRadius: '8px',
    padding: '8px 12px', fontSize: '12px', fontWeight: 700, cursor: 'pointer', minHeight: '40px', fontFamily: 'inherit',
  })

  const ouvrirAjout = () => { setErreur(''); setCorrection(null); setAnnulation(null); setFormulaire({ valeurs: FORM_VIDE() }) }
  const ouvrirModif = (s) => {
    setErreur(''); setCorrection(null); setAnnulation(null)
    setFormulaire({
      id: s.id,
      valeurs: {
        motif: s.motif, nbMatchs: s.nb_matchs_fermes ?? '', nbSursis: s.nb_matchs_sursis || '', dateFin: s.date_fin || '',
        amende: s.amende_centimes != null ? String(s.amende_centimes / 100).replace('.', ',') : '',
        dateDecision: s.date_decision, dateEffet: s.date_effet, precision: s.precision_interne || '',
      },
    })
  }

  const fermerTout = () => { setFormulaire(null); setCorrection(null); setAnnulation(null); setErreur('') }
  const apresEnregistrement = () => { fermerTout(); setRechargement(n => n + 1); onChange?.() }

  const enregistrer = async () => {
    const v = formulaire.valeurs
    setErreur('')
    if (!v.motif) { setErreur('Choisis le motif de la décision.'); return }
    const nbMatchs = v.nbMatchs === '' ? null : parseInt(v.nbMatchs, 10)
    if (nbMatchs != null && (!(nbMatchs >= 1) || nbMatchs > 99)) { setErreur('Le nombre de matchs doit être compris entre 1 et 99.'); return }
    if (nbMatchs == null && !v.dateFin) { setErreur('Indique un nombre de matchs, une date de fin, ou les deux.'); return }
    const nbSursis = v.nbSursis === '' ? 0 : parseInt(v.nbSursis, 10)
    if (!(nbSursis >= 0) || nbSursis > 99) { setErreur('Le nombre de matchs avec sursis est incorrect.'); return }
    let amende = null
    if (String(v.amende).trim() !== '') {
      const n = Number(String(v.amende).replace(',', '.').replace(/\s/g, ''))
      if (!(n >= 0) || n > 100000) { setErreur('Le montant de l\'amende est incorrect.'); return }
      amende = Math.round(n * 100)
    }
    if (!v.dateDecision) { setErreur('Indique la date de la décision.'); return }
    if (v.dateFin && v.dateFin < (v.dateEffet || v.dateDecision)) { setErreur('La date de fin ne peut pas être avant le début de la sanction.'); return }
    const champs = {
      motif: v.motif, date_decision: v.dateDecision, date_effet: v.dateEffet || v.dateDecision,
      nb_matchs_fermes: nbMatchs, nb_matchs_sursis: nbSursis, date_fin: v.dateFin || null, amende_centimes: amende,
    }
    setEnCours(true)
    try {
      let sanctionId = formulaire.id
      if (sanctionId) {
        const { error } = await supabase.from('sanctions_discipline').update(champs).eq('id', sanctionId)
        if (error) throw error
      } else {
        const { data, error } = await supabase.from('sanctions_discipline').insert({
          equipe_joueur_id: ficheId, ...champs,
          ...(prefill?.origineMatchId ? { origine_match_id: prefill.origineMatchId, origine_nature: prefill.origineNature } : {}),
        }).select('id').single()
        if (error) throw error
        sanctionId = data.id
      }
      const precision = (v.precision || '').trim()
      if (precision || formulaire.id) {
        const { error } = await supabase.from('sanctions_discipline_interne').upsert({ sanction_id: sanctionId, precision_interne: precision }, { onConflict: 'sanction_id' })
        if (error) throw error
      }
      await apresEnregistrement()
    } catch (e) { setErreur(messageErreur(e)) } finally { setEnCours(false) }
  }

  const corrigerCompteur = async () => {
    const { sanction, reste, motif } = correction
    setErreur('')
    const n = parseInt(reste, 10)
    if (!(n >= 0)) { setErreur('Indique combien de matchs il reste.'); return }
    if (!motif.trim()) { setErreur('Indique la raison de la correction.'); return }
    // restants = fermes - purgés - correction : on cherche la correction qui donne « reste n ».
    const total = (sanction.nb_matchs_fermes || 0) - (sanction.matchs_purges || 0) - n
    if (total < -50 || total > 50) { setErreur('Cette correction est trop grande.'); return }
    setEnCours(true)
    try {
      const { error } = await supabase.from('sanctions_discipline').update({ correction_matchs: total, correction_motif: motif.trim() }).eq('id', sanction.id)
      if (error) throw error
      await apresEnregistrement()
    } catch (e) { setErreur(messageErreur(e)) } finally { setEnCours(false) }
  }

  const annuler = async () => {
    setErreur('')
    if (!annulation.motif.trim()) { setErreur('Indique la raison de l\'annulation.'); return }
    setEnCours(true)
    try {
      const { error } = await supabase.from('sanctions_discipline').update({ statut: 'annulee', annulation_motif: annulation.motif.trim() }).eq('id', annulation.sanction.id)
      if (error) throw error
      await apresEnregistrement()
    } catch (e) { setErreur(messageErreur(e)) } finally { setEnCours(false) }
  }

  const majV = (cle, valeur) => setFormulaire(f => ({ ...f, valeurs: { ...f.valeurs, [cle]: valeur } }))

  const statutPastille = (s) => {
    if (s.statutAffiche === 'annulee') return { texte: 'Annulée', couleur: colors.text.faint }
    if (s.statutAffiche === 'suspendu') return { texte: 'En cours', couleur: colors.accent.red }
    return { texte: 'Terminée', couleur: colors.accent.green }
  }

  return (
    <div style={{ marginTop: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '10px', flexWrap: 'wrap' }}>
        <p style={{ margin: 0, fontWeight: 700, fontSize: '13px', color: colors.text.primary }}>Discipline</p>
        {!lectureSeule && !formulaire && <button type="button" onClick={ouvrirAjout} style={bouton(colors.accent.blue)}>Ajouter une sanction</button>}
      </div>

      {/* État actuel */}
      <div style={{ ...carte, marginBottom: '10px', borderColor: actives.length ? colors.accent.red + alpha.light : colors.border.subtle }}>
        {actives.length > 0 ? actives.map(s => (
          <p key={s.id} role="status" style={{ margin: '0 0 4px', fontSize: '14px', fontWeight: 800, color: colors.accent.red }}>{libelleSuspension(s, 'staff')}</p>
        )) : (
          <p style={{ margin: 0, fontSize: '13px', color: colors.text.primary }}>Aucune suspension en cours.</p>
        )}
        <p style={{ margin: '6px 0 0', fontSize: '12px', color: colors.text.faint }}>
          Saison en cours : {cartons.jaunes} carton{cartons.jaunes > 1 ? 's' : ''} jaune{cartons.jaunes > 1 ? 's' : ''}, {cartons.rouges} carton{cartons.rouges > 1 ? 's' : ''} rouge{cartons.rouges > 1 ? 's' : ''}.
        </p>
      </div>

      {/* Formulaire de saisie ou de modification */}
      {formulaire && (
        <div style={{ ...carte, marginBottom: '10px' }}>
          <p style={{ margin: '0 0 10px', fontWeight: 700, fontSize: '13px', color: colors.text.primary }}>
            {formulaire.id ? 'Modifier la sanction' : 'Décision de la commission'}
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px' }}>
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={etiquette} htmlFor="disc-motif">Motif</label>
              <select id="disc-motif" style={champ} value={formulaire.valeurs.motif} onChange={e => majV('motif', e.target.value)}>
                <option value="">Choisir un motif</option>
                {MOTIFS_SANCTION.map(m => <option key={m.code} value={m.code}>{m.libelle}</option>)}
              </select>
            </div>
            <div>
              <label style={etiquette} htmlFor="disc-matchs">Matchs de suspension ferme</label>
              <input id="disc-matchs" style={champ} type="number" min="1" max="99" inputMode="numeric" value={formulaire.valeurs.nbMatchs} onChange={e => majV('nbMatchs', e.target.value)} />
            </div>
            <div>
              <label style={etiquette} htmlFor="disc-sursis">Dont avec sursis (information)</label>
              <input id="disc-sursis" style={champ} type="number" min="0" max="99" inputMode="numeric" value={formulaire.valeurs.nbSursis} onChange={e => majV('nbSursis', e.target.value)} />
            </div>
            <div>
              <label style={etiquette} htmlFor="disc-fin">Jusqu'au (facultatif)</label>
              <input id="disc-fin" style={champ} type="date" value={formulaire.valeurs.dateFin} onChange={e => majV('dateFin', e.target.value)} />
            </div>
            <div>
              <label style={etiquette} htmlFor="disc-amende">Amende en € (facultatif)</label>
              <input id="disc-amende" style={champ} type="text" inputMode="decimal" value={formulaire.valeurs.amende} onChange={e => majV('amende', e.target.value)} />
            </div>
            <div>
              <label style={etiquette} htmlFor="disc-decision">Date de la décision</label>
              <input id="disc-decision" style={champ} type="date" value={formulaire.valeurs.dateDecision}
                onChange={e => { const v = e.target.value; setFormulaire(f => ({ ...f, valeurs: { ...f.valeurs, dateDecision: v, dateEffet: f.valeurs.dateEffet === f.valeurs.dateDecision ? v : f.valeurs.dateEffet } })) }} />
            </div>
            <div>
              <label style={etiquette} htmlFor="disc-effet">Les matchs comptent à partir du</label>
              <input id="disc-effet" style={champ} type="date" value={formulaire.valeurs.dateEffet} onChange={e => majV('dateEffet', e.target.value)} />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={etiquette} htmlFor="disc-precision">Précision interne (vue par le staff seulement, jamais par la famille)</label>
              <textarea id="disc-precision" style={{ ...champ, minHeight: '64px', resize: 'vertical' }} maxLength={500} value={formulaire.valeurs.precision} onChange={e => majV('precision', e.target.value)} />
            </div>
          </div>
          {erreur && <p role="alert" style={{ margin: '10px 0 0', fontSize: '12px', fontWeight: 700, color: colors.accent.red }}>{erreur}</p>}
          <div style={{ display: 'flex', gap: '8px', marginTop: '12px', flexWrap: 'wrap' }}>
            <button type="button" disabled={enCours} onClick={enregistrer} style={{ ...bouton(colors.accent.blue, true), opacity: enCours ? 0.6 : 1 }}>{enCours ? 'Enregistrement…' : 'Enregistrer'}</button>
            <button type="button" disabled={enCours} onClick={fermerTout} style={bouton(colors.text.faint)}>Annuler la saisie</button>
          </div>
        </div>
      )}

      {/* Historique */}
      {sanctions.length === 0 && !formulaire && (
        <p style={{ margin: 0, fontSize: '12px', color: colors.text.faint }}>Aucune sanction enregistrée pour ce joueur.</p>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {sanctions.map(s => {
          const pastille = statutPastille(s)
          const modifiable = s.statut === 'active'
          const avertissements = modifiable ? avertissementsDecompte(s) : []
          const duree = libelleDuree(s)
          const dureeInitiale = [
            s.nb_matchs_fermes ? `${s.nb_matchs_fermes} match${s.nb_matchs_fermes > 1 ? 's' : ''} ferme${s.nb_matchs_fermes > 1 ? 's' : ''}` : null,
            s.nb_matchs_sursis ? `dont ${s.nb_matchs_sursis} avec sursis` : null,
            s.date_fin ? `jusqu'au ${formaterDate(s.date_fin)}` : null,
          ].filter(Boolean).join(', ')
          const enCorrection = correction?.sanction.id === s.id
          const enAnnulation = annulation?.sanction.id === s.id
          return (
            <div key={s.id} style={carte}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'flex-start' }}>
                <p style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: colors.text.primary }}>{libelleMotif(s.motif)}</p>
                <span style={{ flexShrink: 0, fontSize: '10px', fontWeight: 800, textTransform: 'uppercase', color: pastille.couleur, border: `1px solid ${pastille.couleur}`, borderRadius: '999px', padding: '2px 8px' }}>{pastille.texte}</span>
              </div>
              <p style={{ margin: '4px 0 0', fontSize: '12px', color: colors.text.secondary }}>
                Décision du {new Date(`${s.date_decision}T12:00:00`).toLocaleDateString('fr-FR')} · {dureeInitiale}
                {s.amende_centimes != null ? ` · amende ${euros(s.amende_centimes)}` : ''}
              </p>
              {modifiable && (
                <p style={{ margin: '4px 0 0', fontSize: '12px', color: colors.text.faint }}>
                  {s.nb_matchs_fermes ? `${s.matchs_purges || 0} match${(s.matchs_purges || 0) > 1 ? 's' : ''} purgé${(s.matchs_purges || 0) > 1 ? 's' : ''}` : ''}
                  {s.nb_matchs_fermes && duree ? ' · ' : ''}{duree ? duree.charAt(0).toUpperCase() + duree.slice(1) : (s.statutAffiche === 'terminee' ? 'Suspension terminée' : '')}
                </p>
              )}
              {s.correction_matchs !== 0 && s.statut === 'active' && (
                <p style={{ margin: '4px 0 0', fontSize: '12px', color: colors.text.faint }}>Compteur corrigé de {s.correction_matchs > 0 ? '-' : '+'}{Math.abs(s.correction_matchs)} : {s.correction_motif}</p>
              )}
              {s.precision_interne && <p style={{ margin: '4px 0 0', fontSize: '12px', color: colors.text.faint }}>Précision interne : {s.precision_interne}</p>}
              {s.statut === 'annulee' && <p style={{ margin: '4px 0 0', fontSize: '12px', color: colors.text.faint }}>Annulée : {s.annulation_motif}</p>}
              {avertissements.map(a => <p key={a} style={{ margin: '4px 0 0', fontSize: '11px', color: colors.accent.amber }}>{a}. Si un de ces matchs doit compter, corrige le compteur.</p>)}

              {modifiable && !lectureSeule && !formulaire && !enCorrection && !enAnnulation && (
                <div style={{ display: 'flex', gap: '8px', marginTop: '10px', flexWrap: 'wrap' }}>
                  <button type="button" onClick={() => ouvrirModif(s)} style={bouton(colors.accent.blue)}>Modifier</button>
                  {s.nb_matchs_fermes ? (
                    <button type="button" onClick={() => { setErreur(''); setCorrection({ sanction: s, reste: String(s.matchs_restants ?? 0), motif: s.correction_motif || '' }) }} style={bouton(colors.text.secondary)}>Corriger le compteur</button>
                  ) : null}
                  <button type="button" onClick={() => { setErreur(''); setAnnulation({ sanction: s, motif: '' }) }} style={bouton(colors.accent.red)}>Annuler la sanction</button>
                </div>
              )}

              {enCorrection && (
                <div style={{ marginTop: '10px' }}>
                  <label style={etiquette} htmlFor="disc-reste">Combien de matchs reste-t-il à purger ?</label>
                  <input id="disc-reste" style={{ ...champ, maxWidth: '120px' }} type="number" min="0" inputMode="numeric" value={correction.reste} onChange={e => setCorrection(c => ({ ...c, reste: e.target.value }))} />
                  <label style={{ ...etiquette, marginTop: '8px' }} htmlFor="disc-corr-motif">Raison de la correction (courte)</label>
                  <input id="disc-corr-motif" style={champ} type="text" maxLength={300} value={correction.motif} onChange={e => setCorrection(c => ({ ...c, motif: e.target.value }))} />
                  {erreur && <p role="alert" style={{ margin: '8px 0 0', fontSize: '12px', fontWeight: 700, color: colors.accent.red }}>{erreur}</p>}
                  <div style={{ display: 'flex', gap: '8px', marginTop: '10px', flexWrap: 'wrap' }}>
                    <button type="button" disabled={enCours} onClick={corrigerCompteur} style={bouton(colors.accent.blue, true)}>Enregistrer la correction</button>
                    <button type="button" disabled={enCours} onClick={fermerTout} style={bouton(colors.text.faint)}>Fermer</button>
                  </div>
                </div>
              )}

              {enAnnulation && (
                <div style={{ marginTop: '10px' }}>
                  <label style={etiquette} htmlFor="disc-annul">Raison de l'annulation (la sanction reste visible, marquée annulée)</label>
                  <input id="disc-annul" style={champ} type="text" maxLength={300} value={annulation.motif} onChange={e => setAnnulation(a => ({ ...a, motif: e.target.value }))} />
                  {erreur && <p role="alert" style={{ margin: '8px 0 0', fontSize: '12px', fontWeight: 700, color: colors.accent.red }}>{erreur}</p>}
                  <div style={{ display: 'flex', gap: '8px', marginTop: '10px', flexWrap: 'wrap' }}>
                    <button type="button" disabled={enCours} onClick={annuler} style={bouton(colors.accent.red, true)}>Confirmer l'annulation</button>
                    <button type="button" disabled={enCours} onClick={fermerTout} style={bouton(colors.text.faint)}>Fermer</button>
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

// Cartons de la saison en cours : source principale = stats_match (booléens
// carton_jaune / carton_rouge), comme noté au bloc 2b.
async function chargerCartonsSaison(ficheId) {
  const { debut, fin } = bornesDatesSaison(saisonActuelle())
  const { data: lignes, error } = await supabase.from('stats_match')
    .select('match_id, carton_jaune, carton_rouge').eq('joueur_id', ficheId).or('carton_jaune.eq.true,carton_rouge.eq.true')
  if (error || !lignes?.length) return { jaunes: 0, rouges: 0 }
  const { data: matchs } = await supabase.from('matchs_equipe').select('id, competition').in('id', lignes.map(l => l.match_id)).gte('date', debut).lte('date', fin)
  const dansSaison = new Set((matchs || []).filter(m => cartonsCompteDansMatch(m.competition)).map(m => m.id))
  const retenues = lignes.filter(l => dansSaison.has(l.match_id))
  return { jaunes: retenues.filter(l => l.carton_jaune).length, rouges: retenues.filter(l => l.carton_rouge).length }
}
