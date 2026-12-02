import { useRef, useState } from 'react'
import { supabase } from '../supabase'
import { Icone } from './identite'
import { Camera, ClipboardPaste, Plus, History, Trash2, TriangleAlert, X, Pencil, Check } from 'lucide-react'
import { CLASSE_BOUTON_SECONDAIRE, CLASSE_CHAMP } from '../lib/identite'
import { lireClassementColle, reperer, champsDepuisClassement, trouverEquipe, differenceButs } from '../lib/classementPoule'

// Capture d'écran → JPEG réduit en base64 (une capture d'écran de Mac pèse plusieurs Mo).
const imageEnBase64 = (fichier, largeurMax = 1800) => new Promise((resolve, reject) => {
  const lecteur = new FileReader()
  lecteur.onerror = reject
  lecteur.onload = (ev) => {
    const img = new Image()
    img.onerror = reject
    img.onload = () => {
      const ratio = Math.min(1, largeurMax / img.width)
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * ratio)
      canvas.height = Math.round(img.height * ratio)
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
      resolve({ base64: canvas.toDataURL('image/jpeg', 0.88).split(',')[1], mimeType: 'image/jpeg' })
    }
    img.src = ev.target.result
  }
  lecteur.readAsDataURL(fichier)
})

const aujourdhui = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const dateFr = (iso) => (iso ? iso.split('-').reverse().join('/') : '')
const LIBELLE_SOURCE = { scan: 'capture d\'écran', colle: 'texte collé', manuel: 'saisie à la main' }

const COLONNES = [
  { cle: 'pts', titre: 'Pts' }, { cle: 'j', titre: 'J' }, { cle: 'g', titre: 'G' }, { cle: 'n', titre: 'N' },
  { cle: 'p', titre: 'P' }, { cle: 'bp', titre: 'BP' }, { cle: 'bc', titre: 'BC' },
]

/**
 * Tableau du classement de la poule, modifiable : capture d'écran lue par l'IA, texte collé, saisie à la main.
 * valeur : classement (forme de causeries.classement_poule) ou null.
 * onChange(classement) : le parent le garde dans la fiche. onChampsAuto(champs) : rang, points et buts des deux équipes.
 */
export default function ClassementPouleSaisie({ valeur, onChange, nomNous, nomAdversaire, champsActuels, onChampsAuto, userId, equipeActiveId, ficheId, colors, label, inp, couleurNous, couleurAdversaire = '#60a5fa' }) {
  const [message, setMessage] = useState(null) // { type: 'info' | 'alerte' | 'erreur', texte }
  const [occupe, setOccupe] = useState(null) // 'scan' | 'dernier'
  const [collerOuvert, setCollerOuvert] = useState(false)
  const [texteColle, setTexteColle] = useState('')
  const [edition, setEdition] = useState(false) // false : tableau lisible ; true : cases modifiables
  const fichierRef = useRef(null)

  const lignes = valeur?.lignes || []
  const compact = lignes.length > 0
  const bordure = '1px solid rgba(128,128,128,0.28)'
  const cellule = { padding: '4px 4px', borderBottom: bordure, verticalAlign: 'middle' }
  const champCellule = { ...inp, width: '100%', minWidth: 0, padding: '6px 4px', fontSize: '14px', textAlign: 'center' }
  const entier = { type: 'text', inputMode: 'numeric', pattern: '[0-9]*' }
  const note = (type, texte) => setMessage({ type, texte })

  // Met à jour le tableau et remplit les champs de la fiche (rang, points, buts) depuis les deux lignes repérées.
  const maj = (cl, { confirmer = false } = {}) => {
    onChange(cl)
    if (!cl) return
    const champs = champsDepuisClassement(cl)
    if (!Object.keys(champs).length) return
    if (confirmer) {
      const conflit = Object.entries(champs).some(([k, v]) => champsActuels?.[k] !== '' && champsActuels?.[k] != null && String(champsActuels[k]) !== v)
      if (conflit && !window.confirm('Des chiffres de classement sont déjà saisis pour ces équipes (place, points, buts). Les remplacer par ceux du tableau ?')) return
    }
    onChampsAuto(champs)
  }

  // Tableau fraîchement lu (capture, texte ou dernière causerie) : repérage de nos deux équipes puis message clair.
  const adopter = (nouvelles, source, majDate = aujourdhui()) => {
    const { nous, adversaire } = reperer(nouvelles, nomNous, nomAdversaire)
    const cl = { maj: majDate, source, nous, adversaire, lignes: nouvelles }
    if (valeur?.lignes?.length && !window.confirm('Un classement est déjà dans la fiche. Le remplacer par celui-ci ?')) return false
    maj(cl, { confirmer: true })
    const douteuses = nouvelles.filter(l => l.incertain).length
    const morceaux = [`${nouvelles.length} équipes lues.`]
    if (nous == null || adversaire == null) morceaux.push(`${nous == null && adversaire == null ? 'Nos deux équipes ne sont pas reconnues' : nous == null ? 'Notre équipe n\'est pas reconnue' : 'L\'adversaire n\'est pas reconnu'} : choisis-les dans le tableau avec les boutons « Nous » et « Adv. ».`)
    if (douteuses) morceaux.push(`${douteuses} ligne${douteuses > 1 ? 's' : ''} surlignée${douteuses > 1 ? 's' : ''} en orange à relire.`)
    if (douteuses) setEdition(true)
    note(nous == null || adversaire == null || douteuses ? 'alerte' : 'info', morceaux.join(' '))
    return true
  }

  const scanner = async (fichiers) => {
    if (!fichiers.length) return
    setOccupe('scan'); setMessage(null)
    try {
      const images = await Promise.all(fichiers.map(f => imageEnBase64(f)))
      const { data, error } = await supabase.functions.invoke('scan-classement', { body: { images } })
      if (error) {
        let detail = error.message
        if ([546, 504].includes(error.context?.status)) detail = 'La lecture a pris trop de temps. Réessaie dans une minute.'
        try { const corps = await error.context?.json(); if (corps?.error) detail = corps.error } catch { /* corps illisible */ }
        throw new Error(detail)
      }
      if (data?.error) throw new Error(data.error)
      const lues = (data?.lignes || []).map((l, i) => ({
        rang: l.rang ?? i + 1, equipe: String(l.equipe || '').trim(),
        pts: l.pts ?? null, j: l.j ?? null, g: l.g ?? null, n: l.n ?? null, p: l.p ?? null, bp: l.bp ?? null, bc: l.bc ?? null,
        // Une ligne dont les chiffres ne s'additionnent pas est à relire, même si l'IA n'a pas de doute.
        incertain: !!l.incertain || (l.j != null && l.g != null && l.n != null && l.p != null && l.j < l.g + l.n + l.p),
      }))
      if (!lues.length) { note('erreur', 'Aucune équipe lue sur la capture. Prends le tableau entier, bien net, ou colle le texte.'); return }
      adopter(lues, 'scan')
    } catch (e) {
      note('erreur', 'Lecture impossible : ' + e.message + ' Tu peux coller le texte du classement ou le saisir à la main.')
    } finally {
      setOccupe(null)
      if (fichierRef.current) fichierRef.current.value = ''
    }
  }

  const lireTexte = () => {
    const { lignes: lues, avertissement } = lireClassementColle(texteColle)
    if (!lues.length) { note('erreur', avertissement); return }
    if (adopter(lues, 'colle')) {
      if (avertissement) note('alerte', avertissement)
      setTexteColle(''); setCollerOuvert(false)
    }
  }

  const reprendreDernier = async () => {
    setOccupe('dernier'); setMessage(null)
    let q = supabase.from('causeries').select('id, date_match, classement_poule').eq('educateur_id', userId).not('classement_poule', 'is', null).order('date_match', { ascending: false }).limit(1)
    if (equipeActiveId) q = q.eq('club_categorie_id', equipeActiveId)
    if (ficheId) q = q.neq('id', ficheId)
    const { data, error } = await q
    setOccupe(null)
    if (error) { note('erreur', 'Recherche impossible : ' + error.message); return }
    const cl = data?.[0]?.classement_poule
    const anciennes = Array.isArray(cl?.lignes) ? cl.lignes : []
    if (!anciennes.length) { note('info', 'Aucune causerie précédente avec un classement complet. Scanne ou colle le classement actuel.'); return }
    const reprises = anciennes.map((l, i) => ({
      rang: l.rang ?? i + 1, equipe: String(l.equipe || ''), pts: l.pts ?? null, j: l.j ?? null, g: l.g ?? null,
      n: l.n ?? null, p: l.p ?? null, bp: l.bp ?? null, bc: l.bc ?? null, incertain: false,
    }))
    if (adopter(reprises, cl.source || 'manuel', cl.maj || data[0].date_match)) {
      note('alerte', `Classement repris de la causerie du ${dateFr(data[0].date_match)} (photo du ${dateFr(cl.maj || data[0].date_match)}). Il peut avoir changé depuis : scanne ou colle le classement actuel si besoin.`)
    }
  }

  // ─── Édition du tableau ───
  const modifierLigne = (i, cle, v) => {
    const nouvelles = lignes.map((l, k) => (k === i ? { ...l, [cle]: v, incertain: false } : l))
    const { nous, adversaire } = valeur
    const cl = { ...valeur, lignes: nouvelles }
    // Le nom d'une équipe peut changer le repérage (seulement si rien n'était repéré).
    if (cle === 'equipe') {
      if (nous == null) cl.nous = trouverEquipe(nouvelles, nomNous)
      if (adversaire == null) { const a = trouverEquipe(nouvelles, nomAdversaire); cl.adversaire = a === cl.nous ? null : a }
    }
    maj(cl)
  }
  const num = (s) => { if (s === '') return null; const n = parseInt(s, 10); return Number.isFinite(n) ? n : null }

  const ajouterLigne = () => {
    setEdition(true)
    const base = valeur || { maj: aujourdhui(), source: 'manuel', nous: null, adversaire: null, lignes: [] }
    maj({ ...base, lignes: [...base.lignes, { rang: base.lignes.length + 1, equipe: '', pts: null, j: null, g: null, n: null, p: null, bp: null, bc: null, incertain: false }] })
  }

  const supprimerLigne = (i) => {
    const decale = (idx) => (idx == null || idx === i ? null : idx > i ? idx - 1 : idx)
    const nouvelles = lignes.filter((_, k) => k !== i).map((l, k) => ({ ...l, rang: k + 1 }))
    maj(nouvelles.length ? { ...valeur, nous: decale(valeur.nous), adversaire: decale(valeur.adversaire), lignes: nouvelles } : null)
  }

  const cliquerMethode = (cle) => {
    if (cle === 'scan') fichierRef.current?.click()
    else if (cle === 'colle') setCollerOuvert(o => !o)
    else ajouterLigne()
  }

  const choisir = (role, i) => {
    const autre = role === 'nous' ? 'adversaire' : 'nous'
    const cl = { ...valeur, [role]: valeur[role] === i ? null : i }
    if (cl[autre] === i) cl[autre] = null
    maj(cl)
  }

  const viderTout = () => {
    if (!window.confirm('Vider tout le tableau du classement ? Les chiffres déjà copiés dans la fiche (place, points, buts) restent.')) return
    maj(null); setMessage(null)
  }

  const couleurMessage = message?.type === 'erreur' ? '#f87171' : message?.type === 'alerte' ? '#f59e0b' : colors.text.faint

  return (
    <div style={{ marginBottom: '18px' }}>
      <p style={{ ...label, marginBottom: '8px' }}>Classement de la poule</p>
      <p style={{ margin: '0 0 14px', fontSize: '13px', color: colors.text.faint, lineHeight: 1.5 }}>
        Il apparaît en entier dans la présentation, avec vos deux équipes surlignées. Choisis la façon la plus simple de le remplir, puis relis-le.
      </p>

      <input ref={fichierRef} type="file" accept="image/*" multiple style={{ display: 'none' }} onChange={e => scanner([...e.target.files])} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '10px', marginBottom: '10px' }}>
        {[
          { cle: 'scan', Ic: Camera, titre: "Capture d'écran", texte: "L'IA lit le tableau pour toi", actif: occupe === 'scan', off: !!occupe },
          { cle: 'colle', Ic: ClipboardPaste, titre: 'Copier-coller', texte: 'Le texte du site de la poule', actif: collerOuvert, off: false },
          { cle: 'main', Ic: Plus, titre: 'À la main', texte: 'Ajouter les équipes une à une', actif: false, off: false },
        ].map(m => (
          <button key={m.cle} type="button" className="df-cliquable" disabled={m.off} aria-pressed={m.actif} onClick={() => cliquerMethode(m.cle)}
            style={{
              display: 'flex', alignItems: 'center', gap: '12px', textAlign: 'left', cursor: m.off ? 'default' : 'pointer', opacity: m.off && !m.actif ? 0.55 : 1,
              padding: compact ? '10px 12px' : '14px', borderRadius: '12px', fontFamily: 'inherit',
              color: colors.text.primary, background: m.actif ? `${colors.accent.brand}18` : colors.background.sunken,
              border: `1px solid ${m.actif ? colors.accent.brand : colors.border.strong}`,
            }}>
            <span aria-hidden="true" style={{ flex: 'none', width: compact ? '32px' : '40px', height: compact ? '32px' : '40px', borderRadius: '10px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: `${colors.accent.brand}22`, color: colors.accent.brand }}>
              <Icone icone={m.Ic} taille={compact ? 17 : 20} />
            </span>
            <span style={{ minWidth: 0 }}>
              <span style={{ display: 'block', fontWeight: 700, fontSize: '15px' }}>{m.actif && m.cle === 'scan' ? 'Lecture en cours…' : m.titre}</span>
              {!compact && <span style={{ display: 'block', marginTop: '2px', fontSize: '13px', color: colors.text.faint, lineHeight: 1.35 }}>{m.texte}</span>}
            </span>
          </button>
        ))}
      </div>
      <button type="button" disabled={!!occupe} onClick={reprendreDernier}
        style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', margin: '0 0 14px', padding: '4px 0', background: 'none', border: 'none', cursor: occupe ? 'default' : 'pointer', fontFamily: 'inherit', fontSize: '13px', fontWeight: 600, color: colors.text.secondary, textDecoration: 'underline', textUnderlineOffset: '3px' }}>
        <Icone icone={History} taille={14} />{occupe === 'dernier' ? 'Recherche…' : 'Reprendre le classement de la dernière causerie'}
      </button>

      {collerOuvert && (
        <div style={{ marginBottom: '12px' }}>
          <p style={{ margin: '0 0 6px', fontSize: '13px', color: colors.text.faint }}>Sur la page du classement, sélectionne le tableau, copie, puis colle ici.</p>
          <textarea className={CLASSE_CHAMP} style={{ ...inp, minHeight: '120px', resize: 'vertical', fontSize: '13px', fontFamily: 'monospace' }} placeholder="Pr.  Equipe  Pts  J.  G.  N.  P. …" value={texteColle} onChange={e => setTexteColle(e.target.value)} />
          <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
            <button type="button" className={CLASSE_BOUTON_SECONDAIRE} disabled={!texteColle.trim()} onClick={lireTexte}>Lire ce texte</button>
            <button type="button" className={CLASSE_BOUTON_SECONDAIRE} onClick={() => { setCollerOuvert(false); setTexteColle('') }}>Annuler</button>
          </div>
        </div>
      )}

      {occupe === 'scan' && (
        <div role="status" aria-live="polite" style={{ display: 'flex', alignItems: 'center', gap: '12px', margin: '0 0 12px', padding: '12px 14px', borderRadius: '10px', border: `1px solid ${couleurNous}66`, background: `${couleurNous}14` }}>
          <style>{'@keyframes classementTourne { to { transform: rotate(360deg) } } @keyframes classementPulse { 0%,100% { opacity: .5 } 50% { opacity: 1 } }'}</style>
          <span aria-hidden="true" style={{ width: '18px', height: '18px', flex: 'none', borderRadius: '50%', border: `3px solid ${couleurNous}44`, borderTopColor: couleurNous, animation: 'classementTourne 0.9s linear infinite' }} />
          <span style={{ fontSize: '14px', lineHeight: 1.45, color: colors.text.primary }}>
            <strong style={{ animation: 'classementPulse 1.6s ease-in-out infinite' }}>L'IA est en train d'extraire le classement…</strong>
            <br /><span style={{ color: colors.text.faint, fontSize: '13px' }}>Cela peut prendre une vingtaine de secondes. Ne ferme pas la page.</span>
          </span>
        </div>
      )}

      {message && (
        <p role="status" style={{ margin: '0 0 12px', fontSize: '13px', lineHeight: 1.5, color: couleurMessage }}>
          {message.type !== 'info' && <Icone icone={TriangleAlert} taille={14} style={{ display: 'inline', marginRight: '6px', verticalAlign: '-2px' }} />}{message.texte}
        </p>
      )}

      {lignes.length > 0 && (
        <>
          {edition ? (
          <div style={{ overflowX: 'auto', border: bordure, borderRadius: '8px' }}>
            <table style={{ width: '100%', minWidth: '700px', borderCollapse: 'collapse', fontSize: '14px' }}>
              <thead>
                <tr style={{ color: colors.text.faint, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  <th style={{ ...cellule, width: '56px' }}>Rang</th>
                  <th style={{ ...cellule, textAlign: 'left' }}>Équipe</th>
                  {COLONNES.map(c => <th key={c.cle} style={{ ...cellule, width: '52px' }}>{c.titre}</th>)}
                  <th style={{ ...cellule, width: '120px' }}>Repère</th>
                  <th style={{ ...cellule, width: '36px' }} />
                </tr>
              </thead>
              <tbody>
                {lignes.map((l, i) => {
                  const estNous = valeur.nous === i, estAdv = valeur.adversaire === i
                  const fond = l.incertain ? 'rgba(245,158,11,0.16)' : estNous ? `${couleurNous}26` : estAdv ? `${couleurAdversaire}26` : 'transparent'
                  return (
                    <tr key={i} style={{ background: fond, boxShadow: estNous ? `inset 3px 0 0 ${couleurNous}` : estAdv ? `inset 3px 0 0 ${couleurAdversaire}` : 'none' }}>
                      <td style={{ ...cellule, textAlign: 'center' }}>
                        <input aria-label={`Rang ligne ${i + 1}`} {...entier} className={CLASSE_CHAMP} style={{ ...champCellule, fontWeight: 700 }} value={l.rang ?? ''} onChange={e => modifierLigne(i, 'rang', num(e.target.value))} />
                      </td>
                      <td style={cellule}>
                        <input aria-label={`Équipe ligne ${i + 1}`} className={CLASSE_CHAMP} style={{ ...champCellule, textAlign: 'left', fontWeight: estNous || estAdv ? 700 : 400 }} value={l.equipe} placeholder="Nom de l'équipe" onChange={e => modifierLigne(i, 'equipe', e.target.value)} />
                      </td>
                      {COLONNES.map(c => (
                        <td key={c.cle} style={cellule}>
                          <input aria-label={`${c.titre} ligne ${i + 1}`} {...entier} className={CLASSE_CHAMP} style={champCellule} value={l[c.cle] ?? ''} onChange={e => modifierLigne(i, c.cle, num(e.target.value))} />
                        </td>
                      ))}
                      <td style={{ ...cellule, textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <button type="button" aria-pressed={estNous} className={CLASSE_BOUTON_SECONDAIRE} style={{ padding: '4px 8px', fontSize: '12px', marginRight: '4px', ...(estNous ? { background: couleurNous, color: '#fff' } : {}) }} onClick={() => choisir('nous', i)}>Nous</button>
                        <button type="button" aria-pressed={estAdv} className={CLASSE_BOUTON_SECONDAIRE} style={{ padding: '4px 8px', fontSize: '12px', ...(estAdv ? { background: couleurAdversaire, color: '#fff' } : {}) }} onClick={() => choisir('adversaire', i)}>Adv.</button>
                      </td>
                      <td style={{ ...cellule, textAlign: 'center' }}>
                        <button type="button" aria-label={`Supprimer la ligne ${i + 1}`} className={CLASSE_BOUTON_SECONDAIRE} style={{ padding: '4px 6px' }} onClick={() => supprimerLigne(i)}><Icone icone={X} taille={14} /></button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          ) : (
          <div style={{ border: bordure, borderRadius: '12px', padding: '8px 10px', overflowX: 'auto' }}>
            <table style={{ width: '100%', minWidth: '560px', borderCollapse: 'separate', borderSpacing: '0 2px', fontSize: '14px' }}>
              <thead>
                <tr style={{ color: colors.text.faint, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  <th style={{ padding: '4px 8px', textAlign: 'center', fontWeight: 700 }}>#</th>
                  <th style={{ padding: '4px 8px', textAlign: 'left', fontWeight: 700 }}>Équipe</th>
                  {COLONNES.map(c => <th key={c.cle} style={{ padding: '4px 8px', textAlign: 'right', fontWeight: 700 }}>{c.titre}</th>)}
                  <th style={{ padding: '4px 8px', textAlign: 'right', fontWeight: 700 }}>+/-</th>
                  <th style={{ padding: '4px 8px', textAlign: 'right', fontWeight: 700 }}>Repère</th>
                </tr>
              </thead>
              <tbody>
                {lignes.map((l, i) => {
                  const estNous = valeur.nous === i, estAdv = valeur.adversaire === i
                  const couleur = estNous ? couleurNous : estAdv ? couleurAdversaire : null
                  const fond = l.incertain ? { background: 'rgba(245,158,11,0.16)' } : couleur ? { background: `${couleur}26` } : {}
                  const d = differenceButs(l)
                  const num = { padding: '7px 8px', textAlign: 'right', fontVariantNumeric: 'tabular-nums', ...fond }
                  return (
                    <tr key={i} style={{ color: couleur ? colors.text.primary : colors.text.faint, opacity: couleur || l.incertain ? 1 : 0.8 }}>
                      <td style={{ ...num, textAlign: 'center', fontWeight: 800, borderRadius: '8px 0 0 8px', boxShadow: couleur ? `inset 3px 0 0 ${couleur}` : 'none' }}>{l.rang}</td>
                      <td style={{ padding: '7px 8px', fontWeight: couleur ? 800 : 500, whiteSpace: 'nowrap', ...fond }}>{l.equipe || '—'}</td>
                      {COLONNES.map(c => <td key={c.cle} style={{ ...num, fontWeight: c.cle === 'pts' ? 800 : 500 }}>{l[c.cle] ?? ''}</td>)}
                      <td style={num}>{d == null ? '' : `${d > 0 ? '+' : ''}${d}`}</td>
                      <td style={{ ...num, borderRadius: '0 8px 8px 0', whiteSpace: 'nowrap' }}>
                        <button type="button" aria-pressed={estNous} className={CLASSE_BOUTON_SECONDAIRE} style={{ padding: '2px 8px', fontSize: '12px', marginRight: '4px', ...(estNous ? { background: couleurNous, color: '#fff' } : {}) }} onClick={() => choisir('nous', i)}>Nous</button>
                        <button type="button" aria-pressed={estAdv} className={CLASSE_BOUTON_SECONDAIRE} style={{ padding: '2px 8px', fontSize: '12px', ...(estAdv ? { background: couleurAdversaire, color: '#fff' } : {}) }} onClick={() => choisir('adversaire', i)}>Adv.</button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', alignItems: 'center', marginTop: '8px', fontSize: '12px', color: colors.text.faint }}>
            <span>{lignes.length} équipes · {valeur.maj ? `photo du ${dateFr(valeur.maj)}` : ''}{valeur.source ? ` · ${LIBELLE_SOURCE[valeur.source] || valeur.source}` : ''}</span>
            <span style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className={CLASSE_BOUTON_SECONDAIRE} style={{ padding: '4px 10px', fontSize: '12px' }} onClick={() => setEdition(e => !e)}>
              <Icone icone={edition ? Check : Pencil} taille={13} style={{ display: 'inline', marginRight: '5px', verticalAlign: '-2px' }} />{edition ? 'Terminer' : 'Corriger les chiffres'}
            </button>
            <button type="button" className={CLASSE_BOUTON_SECONDAIRE} style={{ padding: '4px 10px', fontSize: '12px' }} onClick={viderTout}>
              <Icone icone={Trash2} taille={13} style={{ display: 'inline', marginRight: '5px', verticalAlign: '-2px' }} />Vider le tableau
            </button>
            </span>
          </div>
          {(valeur.nous == null || valeur.adversaire == null) && (
            <p style={{ margin: '8px 0 0', fontSize: '13px', color: '#f59e0b' }}>
              <Icone icone={TriangleAlert} taille={14} style={{ display: 'inline', marginRight: '6px', verticalAlign: '-2px' }} />
              {valeur.nous == null && valeur.adversaire == null ? 'Choisis nos deux équipes' : valeur.nous == null ? 'Choisis notre équipe' : "Choisis l'adversaire"} avec les boutons « Nous » et « Adv. » pour qu'elles soient surlignées.
            </p>
          )}
        </>
      )}
    </div>
  )
}
