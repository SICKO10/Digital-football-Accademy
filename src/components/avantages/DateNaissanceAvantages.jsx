import { useEffect, useState } from 'react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'

// Date de naissance d'un éducateur pour ses avantages partenaires
// (supabase_avantages_educateurs.sql). Déclarée une seule fois via
// declarer_date_naissance_avantages, puis verrouillée : affichée en lecture
// seule, une correction passe par le support.
// aDeclarer = true : l'âge est inconnu côté base, on montre le formulaire.
const MESSAGES = {
  FONCTION_FERMEE: 'Les avantages partenaires ne sont pas encore ouverts.',
  PAS_DE_CLUB: 'Tu dois être rattaché à un club pour obtenir ta carte.',
  DATE_DEJA_DECLAREE: 'Ta date de naissance est déjà enregistrée. Pour la corriger, contacte le support.',
  DATE_DEJA_CONNUE: 'Ton âge est déjà connu par ta fiche joueur.',
  DATE_INVALIDE: 'Cette date de naissance n\'est pas valable.',
}
const messageErreur = (e) => MESSAGES[e?.message] || e?.details || 'Une erreur est survenue. Réessaie dans un instant.'

export default function DateNaissanceAvantages({ aDeclarer = false, onDeclaree, style, className }) {
  const colors = useColors()
  const [ligne, setLigne] = useState(null)
  const [charge, setCharge] = useState(false)
  const [valeur, setValeur] = useState('')
  const [busy, setBusy] = useState(false)
  const [erreur, setErreur] = useState('')

  useEffect(() => {
    let annule = false
    supabase.from('avantages_dates_naissance').select('date_naissance').maybeSingle().then(({ data }) => {
      if (annule) return
      setLigne(data || null)
      setCharge(true)
    })
    return () => { annule = true }
  }, [])

  const enregistrer = async () => {
    if (!valeur || busy) return
    setBusy(true)
    setErreur('')
    const { data, error } = await supabase.rpc('declarer_date_naissance_avantages', { p_date: valeur })
    setBusy(false)
    if (error) { setErreur(messageErreur(error)); return }
    setLigne({ date_naissance: data?.[0]?.date_naissance || valeur })
    onDeclaree && onDeclaree()
  }

  if (!charge) return null
  // Âge déjà connu autrement (fiche joueur) et rien de déclaré ici : rien à montrer.
  if (!ligne && !aDeclarer) return null

  const carte = { background: colors.background.surface, border: `1px solid ${colors.border.subtle}`, borderLeft: `3px solid ${colors.accent.blue}`, borderRadius: 12, padding: 16, ...style }
  const titre = <p style={{ margin: '0 0 6px', fontWeight: 700, fontSize: 14, color: colors.text.primary }}>Date de naissance</p>
  const texte = { margin: '0 0 12px', fontSize: 13, color: colors.text.secondary, lineHeight: 1.5 }

  if (ligne) {
    return (
      <div className={className} style={carte}>
        {titre}
        <p style={{ margin: '0 0 4px', fontSize: 15, fontWeight: 700, color: colors.text.primary }}>{new Date(ligne.date_naissance + 'T12:00:00').toLocaleDateString('fr-FR')}</p>
        <p style={{ ...texte, margin: 0, fontSize: 12, color: colors.text.faint }}>Utilisée pour ta carte Avantages. Pour la corriger, contacte le support.</p>
      </div>
    )
  }

  const max = new Date()
  max.setFullYear(max.getFullYear() - 10)
  return (
    <div className={className} style={carte}>
      {titre}
      <p style={texte}>Elle est nécessaire pour obtenir ta carte Avantages chez les partenaires de ton club : certaines offres sont réservées aux 18 ans et plus. Une fois enregistrée, elle ne peut plus être modifiée.</p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <input type="date" value={valeur} max={max.toISOString().slice(0, 10)} onChange={e => { setValeur(e.target.value); setErreur('') }}
          aria-label="Date de naissance"
          style={{ minHeight: 44, padding: '8px 12px', borderRadius: 10, border: `1px solid ${colors.border.default}`, background: colors.background.base, color: colors.text.primary, fontSize: 14, fontFamily: 'inherit' }} />
        <button type="button" onClick={enregistrer} disabled={!valeur || busy}
          style={{ minHeight: 44, padding: '8px 16px', borderRadius: 10, fontSize: 14, fontWeight: 700, cursor: !valeur || busy ? 'default' : 'pointer', border: `1px solid ${colors.accent.blue}`, background: colors.accent.blue, color: '#fff', opacity: !valeur || busy ? 0.6 : 1 }}>
          {busy ? 'Enregistrement...' : 'Enregistrer'}
        </button>
      </div>
      {erreur && <p role="alert" style={{ margin: '8px 0 0', fontSize: 13, color: colors.accent.red || '#ef4444' }}>{erreur}</p>}
    </div>
  )
}
