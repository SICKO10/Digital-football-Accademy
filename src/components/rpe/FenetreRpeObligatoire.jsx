import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'
import { t, LANGS } from '../../lib/translations'
import { lireHeure, lienWhatsapp, lienSms, assemblerMessage } from '../../lib/rpeAuto'
import NoteSeanceForm from '../NoteSeanceForm'

// Fenêtre plein écran, impossible à fermer, affichée au joueur tant qu'il lui
// reste une demande de ressenti (automatique ou manuelle) sans réponse
// (PLAN-rpe-automatique.md, lot 3). Les demandes viennent de rpc('rpe_mes_demandes').
// Le joueur répond P (présent : formulaire RPE), ou A / B / M (absent, blessé,
// malade : une ligne, aucun formulaire). Tout passe par rpe_declarer côté base.
// Après A / B / M (lot 4) : prévenir le coach par WhatsApp ou SMS si son numéro
// est visible (rpc telephone_coach), sinon par la messagerie interne. Jamais obligatoire.

const LOCALES = { fr: 'fr-FR', en: 'en-GB', pt: 'pt-PT', es: 'es-ES', it: 'it-IT', de: 'de-DE' }

const CHOIX = [
  { code: 'P', mot: 'rpe_fen_p', couleur: 'green' },
  { code: 'A', mot: 'rpe_fen_a', couleur: 'red' },
  { code: 'B', mot: 'rpe_fen_b', couleur: 'orange' },
  { code: 'M', mot: 'rpe_fen_m', couleur: 'purple' },
]

const MOTIFS = { A: 'rpe_msg_motif_a', B: 'rpe_msg_motif_b', M: 'rpe_msg_motif_m' }

// « Bonjour coach, je n'étais pas à la séance du lundi 4 janvier (blessé) : »
function messagePrevenance(d, code, lang) {
  const date = new Date(`${d.date_evenement}T12:00:00`).toLocaleDateString(LOCALES[lang] || 'fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  return assemblerMessage(t(d.type === 'match' ? 'rpe_msg_match' : 'rpe_msg_seance', lang), date, t(MOTIFS[code], lang))
}

function jourEtHeure(d, lang) {
  const jour = new Date(`${d.date_evenement}T12:00:00`).toLocaleDateString(LOCALES[lang] || 'fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  const h = lireHeure(d.heure)
  if (!h) return jour
  return `${jour} · ${String(h.h).padStart(2, '0')}:${String(h.mi).padStart(2, '0')}`
}

// Prévenir le coach après A / B / M : liens WhatsApp et SMS si son numéro est visible
// (`tel`), sinon messagerie interne. `tel` : texte, ou null s'il n'y a pas de numéro.
export function PrevenirCoach({ texte, tel, peutEcrire, msg, msgEtat, lang, onOuvrir, onChange, onEnvoyer }) {
  const colors = useColors()
  const styleLien = { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: '48px', borderRadius: '10px', boxSizing: 'border-box', textDecoration: 'none', fontSize: '15px', fontWeight: 700, fontFamily: 'Barlow, sans-serif', background: colors.background.surface, color: colors.text.primary, border: `1px solid ${colors.border.strong}` }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '16px' }}>
      {tel && (
        <>
          <a href={lienWhatsapp(tel, texte)} target="_blank" rel="noopener noreferrer" style={styleLien}>{t('rpe_fen_wa', lang)}</a>
          <a href={lienSms(tel, texte)} style={styleLien}>{t('rpe_fen_sms', lang)}</a>
        </>
      )}
      {!tel && peutEcrire && msgEtat === '' && !msg && (
        <button type="button" onClick={() => onOuvrir(texte)} style={{ ...styleLien, cursor: 'pointer' }}>{t('rpe_fen_msg_coach', lang)}</button>
      )}
      {!tel && msg && (
        <>
          <textarea value={msg.texte} onChange={e => onChange(e.target.value)} rows={4} aria-label={t('rpe_fen_msg_coach', lang)}
            style={{ width: '100%', boxSizing: 'border-box', borderRadius: '10px', padding: '10px 12px', fontSize: '16px', fontFamily: 'Barlow, sans-serif', background: colors.background.surface, color: colors.text.primary, border: `1px solid ${colors.border.strong}`, resize: 'vertical' }} />
          <button type="button" onClick={onEnvoyer} disabled={msgEtat === 'envoi' || !msg.texte.trim()}
            style={{ ...styleLien, cursor: 'pointer', opacity: msgEtat === 'envoi' || !msg.texte.trim() ? 0.6 : 1 }}>{t('rpe_fen_msg_envoyer', lang)}</button>
        </>
      )}
      {msgEtat === 'envoye' && <div role="status" style={{ color: colors.accent.green, fontSize: '14px', fontWeight: 700 }}>{t('rpe_fen_msg_parti', lang)}</div>}
      {msgEtat === 'echec' && <div role="status" style={{ color: colors.text.faint, fontSize: '13px' }}>{t('rpe_fen_msg_echec', lang)}</div>}
    </div>
  )
}

export default function FenetreRpeObligatoire({ demandes, joueurId, lang, setLang, onTraitee, onDeconnexion }) {
  const colors = useColors()
  const [etape, setEtape] = useState('choix') // choix | formulaire | note
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  const [traites, setTraites] = useState(0)
  const [code, setCode] = useState(null) // A, B ou M choisi pour la demande en cours
  const [tel, setTel] = useState(undefined) // undefined = en chargement, null = pas de numéro visible
  const [msg, setMsg] = useState(null) // null | { texte } (zone ouverte)
  const [msgEtat, setMsgEtat] = useState('') // '' | envoi | envoye | echec
  const titreRef = useRef(null)
  const demandeCourante = useRef(null)

  const d = demandes[0]
  useEffect(() => { demandeCourante.current = d.demande_id }, [d.demande_id])
  const total = traites + demandes.length
  const estMatch = d.type === 'match'

  // Le tableau de bord derrière ne doit pas défiler, et le focus va sur la fenêtre.
  useEffect(() => {
    const avant = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = avant }
  }, [])
  useEffect(() => { titreRef.current?.focus() }, [d.demande_id, etape])

  function suivante() {
    setTraites(n => n + 1)
    setEtape('choix'); setErreur(''); setEnvoi(false)
    setCode(null); setTel(undefined); setMsg(null); setMsgEtat('')
    onTraitee(d.demande_id)
  }

  async function declarer(code) {
    setEnvoi(true); setErreur('')
    const { error } = await supabase.rpc('rpe_declarer', { p_demande: d.demande_id, p_code: code })
    if (error) { console.error('rpe_declarer error:', error); setErreur(t('rpe_fen_erreur', lang)); setEnvoi(false); return }
    setEnvoi(false)
    setCode(code); setTel(undefined); setMsg(null); setMsgEtat('')
    setEtape('note')
    // Numéro du coach : rien n'est bloqué si la lecture échoue (on propose la messagerie).
    const demandeId = d.demande_id
    supabase.rpc('telephone_coach', { p_educateur: d.educateur_id }).then(({ data, error }) => {
      if (error) console.error('telephone_coach error:', error)
      if (demandeCourante.current === demandeId) setTel((!error && data) || null)
    })
  }

  async function envoyerMessage() {
    if (!msg?.texte.trim() || !d.educateur_id || msgEtat === 'envoi') return
    setMsgEtat('envoi')
    const { error } = await supabase.from('messages').insert({ sender_id: joueurId, receiver_id: d.educateur_id, content: msg.texte.trim(), created_at: new Date().toISOString() })
    if (error) { console.error('message coach error:', error); setMsgEtat('echec'); setMsg(null); return }
    setMsgEtat('envoye'); setMsg(null)
  }

  // Le formulaire a déjà écrit la réponse : l'erreur éventuelle de la déclaration « présent » est ignorée.
  async function apresFormulaire() {
    const { error } = await supabase.rpc('rpe_declarer', { p_demande: d.demande_id, p_code: 'P' })
    if (error) console.error('rpe_declarer P error:', error)
    suivante()
  }

  const question = d.question_presence
    ? t(estMatch ? 'rpe_fen_q_presence_match' : 'rpe_fen_q_presence_seance', lang)
    : t(estMatch ? 'rpe_fen_q_ressenti_match' : 'rpe_fen_q_ressenti_seance', lang)

  const demandeFormulaire = { id: d.demande_id, titre: d.titre, date_seance: d.date_evenement, match_id: d.match_id }

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="rpe-fen-titre"
      style={{ position: 'fixed', inset: 0, zIndex: 9999, background: colors.background.base, overflowY: 'auto', fontFamily: 'Barlow, sans-serif', color: colors.text.primary, paddingTop: 'env(safe-area-inset-top, 0px)' }}>
      <div style={{ maxWidth: '440px', margin: '0 auto', padding: '16px 20px 40px' }}>

        {/* Rangée du haut : compteur, langue, déconnexion. Rien d'autre n'est accessible. */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '20px' }}>
          <span style={{ color: colors.text.faint, fontSize: '13px', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{traites + 1} / {total}</span>
          <div style={{ display: 'flex', gap: '4px', marginLeft: 'auto' }}>
            {LANGS.map(l => (
              <button key={l.code} type="button" onClick={() => setLang(l.code)} aria-label={l.label} aria-pressed={lang === l.code}
                style={{ width: '36px', height: '36px', borderRadius: '8px', cursor: 'pointer', fontSize: '16px', lineHeight: 1, background: lang === l.code ? colors.background.raised : 'transparent', border: `1px solid ${lang === l.code ? colors.border.strong : colors.border.subtle}` }}>
                {l.flag}
              </button>
            ))}
          </div>
          <button type="button" onClick={onDeconnexion}
            style={{ height: '36px', padding: '0 12px', borderRadius: '8px', cursor: 'pointer', fontSize: '12px', fontWeight: 600, fontFamily: 'Barlow, sans-serif', background: 'transparent', color: colors.text.faint, border: `1px solid ${colors.border.strong}` }}>
            {t('btn_deconnexion', lang)}
          </button>
        </div>

        <p style={{ margin: '0 0 4px', color: colors.text.faint, fontSize: '12px', lineHeight: 1.4 }}>{t('rpe_fen_aide', lang)}</p>
        <h1 id="rpe-fen-titre" ref={titreRef} tabIndex={-1}
          style={{ margin: '0 0 16px', fontSize: '22px', fontWeight: 800, lineHeight: 1.2, outline: 'none' }}>
          {t('rpe_fen_titre', lang)}
        </h1>

        {/* Quelle séance ou quel match */}
        <div style={{ background: colors.background.surface, border: `1px solid ${colors.border.subtle}`, borderRadius: '14px', padding: '14px 16px', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
            <span style={{ fontSize: '11px', fontWeight: 800, letterSpacing: '1px', textTransform: 'uppercase', color: colors.black, background: estMatch ? colors.accent.amber : colors.accent.blue, borderRadius: '6px', padding: '3px 8px' }}>
              {t(estMatch ? 'rpe_fen_type_match' : 'rpe_fen_type_seance', lang)}
            </span>
            {d.equipe_nom && <span style={{ color: colors.text.secondary, fontSize: '12px', fontWeight: 700 }}>{d.equipe_nom}</span>}
          </div>
          {d.titre && <div style={{ fontSize: '15px', fontWeight: 700, marginBottom: '2px' }}>{d.titre}</div>}
          <div style={{ color: colors.text.faint, fontSize: '13px', textTransform: 'capitalize' }}>{jourEtHeure(d, lang)}</div>
        </div>

        {etape === 'choix' && (
          <>
            <p style={{ margin: '0 0 12px', fontSize: '16px', fontWeight: 700 }}>{question}</p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              {CHOIX.map(c => {
                const coul = colors.accent[c.couleur]
                return (
                  <button key={c.code} type="button" disabled={envoi}
                    onClick={() => (c.code === 'P' ? (setErreur(''), setEtape('formulaire')) : declarer(c.code))}
                    style={{ minHeight: '72px', borderRadius: '12px', cursor: envoi ? 'default' : 'pointer', display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', textAlign: 'left', fontFamily: 'Barlow, sans-serif', background: colors.background.surface, border: `2px solid ${coul}`, color: colors.text.primary, opacity: envoi ? 0.6 : 1 }}>
                    <span aria-hidden="true" style={{ width: '36px', height: '36px', borderRadius: '8px', background: coul, color: colors.black, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', fontWeight: 800, flexShrink: 0 }}>{c.code}</span>
                    <span style={{ fontSize: '15px', fontWeight: 700, minWidth: 0 }}>{t(c.mot, lang)}</span>
                  </button>
                )
              })}
            </div>
            {erreur && <div role="alert" style={{ color: colors.accent.red, fontSize: '13px', marginTop: '12px' }}>{erreur}</div>}
          </>
        )}

        {etape === 'formulaire' && (
          <>
            <NoteSeanceForm demande={demandeFormulaire} joueurId={joueurId} lang={lang}
              masquerEntete masquerAbsence onSubmit={apresFormulaire} />
            <button type="button" onClick={() => setEtape('choix')}
              style={{ width: '100%', minHeight: '44px', background: 'none', border: 'none', color: colors.text.faint, fontSize: '13px', fontWeight: 600, cursor: 'pointer', fontFamily: 'Barlow, sans-serif', textDecoration: 'underline' }}>
              {t('rpe_fen_retour', lang)}
            </button>
          </>
        )}

        {etape === 'note' && (
          <div>
            <p style={{ margin: '0 0 4px', fontSize: '20px', fontWeight: 800 }}>{t('rpe_fen_note', lang)}</p>
            <p style={{ margin: '0 0 20px', color: colors.text.faint, fontSize: '14px' }}>{t('rpe_fen_note_aide', lang)}</p>
            {code && tel !== undefined && (
              <PrevenirCoach texte={messagePrevenance(d, code, lang)} tel={tel} peutEcrire={!!d.educateur_id} msg={msg} msgEtat={msgEtat} lang={lang}
                onOuvrir={texte => setMsg({ texte })} onChange={texte => setMsg({ texte })} onEnvoyer={envoyerMessage} />
            )}
            <button type="button" onClick={suivante}
              style={{ width: '100%', minHeight: '48px', borderRadius: '10px', border: 'none', background: colors.accent.green, color: colors.black, fontSize: '15px', fontWeight: 800, cursor: 'pointer', fontFamily: 'Barlow, sans-serif' }}>
              {t('rpe_fen_continuer', lang)}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
