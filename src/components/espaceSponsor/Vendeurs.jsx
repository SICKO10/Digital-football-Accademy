import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'
import { messageErreurSponsor } from '../../lib/secteursSponsor'
import { formatDate } from './formatSponsor'
import { Pastille } from './PetitsElements'


function texteInvitation(entreprise, lien, expireLe) {
  return `Bonjour,\n\n${entreprise} vous ouvre l'accès à la caisse Digital Football : vous pourrez scanner les cartes avantage des adhérents des clubs partenaires.\n\nPour commencer, ouvrez ce lien, créez votre compte vendeur avec cette adresse e-mail, puis acceptez l'invitation :\n${lien}\n\nLien valable jusqu'au ${formatDate(expireLe)}.`
}

// Gérant : inviter, suivre et retirer ses vendeurs (mode caisse seulement).
export default function Vendeurs({ entreprise }) {
  const colors = useColors()
  const carte = { background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '12px', padding: '14px 16px' }
  const btn = { background: colors.accent.green, color: colors.background.base, border: 'none', borderRadius: '8px', padding: '10px 14px', fontSize: '14px', fontWeight: 700, cursor: 'pointer', minHeight: '40px' }
  const btnDiscret = { background: 'transparent', color: colors.text.secondary, border: `1px solid ${colors.border.strong}`, borderRadius: '8px', padding: '10px 14px', fontSize: '14px', cursor: 'pointer', minHeight: '40px', textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }
  const btnDanger = { ...btnDiscret, color: colors.accent.red, borderColor: `${colors.accent.red}66` }
  const [lignes, setLignes] = useState([])
  const [etat, setEtat] = useState('chargement') // chargement | ok | erreur
  const [email, setEmail] = useState('')
  const [occupe, setOccupe] = useState(false)
  const [message, setMessage] = useState('')
  const [lien, setLien] = useState(null) // { url, email, expire_le } : affiché une seule fois, à la création

  const charger = useCallback(async () => {
    const { data, error } = await supabase.rpc('lister_vendeurs')
    if (error) { setMessage(messageErreurSponsor(error)); setEtat('erreur'); return }
    setLignes(data || [])
    setEtat('ok')
  }, [])

  useEffect(() => {
    let actif = true
    ;(async () => {
      const { data, error } = await supabase.rpc('lister_vendeurs')
      if (!actif) return
      if (error) { setMessage(messageErreurSponsor(error)); setEtat('erreur'); return }
      setLignes(data || [])
      setEtat('ok')
    })()
    return () => { actif = false }
  }, [])

  const inviter = async () => {
    if (occupe) return
    setMessage('')
    setOccupe(true)
    const { data, error } = await supabase.rpc('inviter_vendeur', { p_email: email })
    setOccupe(false)
    if (error) { setMessage(messageErreurSponsor(error)); return }
    const ligne = data?.[0]
    if (ligne) setLien({ url: `${window.location.origin}/sponsor/vendeur/${ligne.jeton}`, email: email.trim().toLowerCase(), expire_le: ligne.expire_le })
    setEmail('')
    charger()
  }

  const annuler = async (l) => {
    if (occupe) return
    if (!confirm(`Annuler l'invitation envoyée à ${l.vendeur_email} ? Le lien ne fonctionnera plus.`)) return
    setOccupe(true); setMessage('')
    const { error } = await supabase.rpc('annuler_invitation_vendeur', { p_invitation_id: l.ligne_id })
    setOccupe(false)
    if (error) { setMessage(messageErreurSponsor(error)); return }
    setLien(null)
    charger()
  }

  const retirer = async (l) => {
    if (occupe) return
    const qui = l.vendeur_nom || l.vendeur_email
    if (!confirm(`Retirer ${qui} ? Il ne pourra plus scanner de carte, tout de suite. Ses achats déjà saisis restent dans vos chiffres.`)) return
    setOccupe(true); setMessage('')
    const { error } = await supabase.rpc('retirer_vendeur', { p_membre_id: l.ligne_id })
    setOccupe(false)
    if (error) { setMessage(messageErreurSponsor(error)); return }
    charger()
  }

  const copier = async () => {
    try { await navigator.clipboard.writeText(lien.url); setMessage('Lien copié.') } catch { prompt('Copiez ce lien :', lien.url) }
  }

  const texte = lien ? texteInvitation(entreprise, lien.url, lien.expire_le) : ''
  const hrefMail = lien ? `mailto:${lien.email}?subject=${encodeURIComponent(`Votre accès caisse ${entreprise || ''}`.trim())}&body=${encodeURIComponent(texte)}` : null
  const hrefWhatsApp = lien ? `https://wa.me/?text=${encodeURIComponent(texte)}` : null

  const vendeurs = lignes.filter(l => l.nature === 'vendeur')
  const invitations = lignes.filter(l => l.nature === 'invitation')

  return (
    <div style={{ marginTop: '28px' }}>
      <h2 style={{ fontSize: '16px', margin: '0 0 6px' }}>Mes vendeurs</h2>
      <p style={{ color: colors.text.dim, fontSize: '13px', lineHeight: 1.5, margin: '0 0 12px' }}>
        Un vendeur scanne les cartes en caisse et saisit le montant. Il ne voit ni vos contrats, ni vos chiffres.
      </p>

      <div style={{ ...carte, marginBottom: '12px' }}>
        <label htmlFor="email-vendeur" style={{ fontSize: '13px', color: colors.text.secondary, display: 'block', marginBottom: '6px' }}>Adresse e-mail du vendeur</label>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <input id="email-vendeur" type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="off" placeholder="prenom@entreprise.fr"
            onKeyDown={e => { if (e.key === 'Enter' && email.trim()) inviter() }}
            style={{ flex: '1 1 200px', minWidth: 0, background: colors.background.raised, border: `1px solid ${colors.border.strong}`, borderRadius: '8px', padding: '10px 12px', color: colors.text.primary, fontSize: '14px', boxSizing: 'border-box' }} />
          <button onClick={inviter} disabled={occupe || !email.trim()} style={{ ...btn, opacity: occupe || !email.trim() ? 0.5 : 1, cursor: occupe || !email.trim() ? 'default' : 'pointer' }}>
            {occupe ? 'Un instant...' : 'Inviter'}
          </button>
        </div>
      </div>

      {message && <p role="status" style={{ color: message === 'Lien copié.' ? colors.accent.green : colors.accent.red, fontSize: '13px', lineHeight: 1.5, margin: '0 0 12px' }}>{message}</p>}

      {lien && (
        <div style={{ ...carte, marginBottom: '12px', borderColor: `${colors.accent.green}55` }}>
          <p style={{ margin: '0 0 8px', fontSize: '13px', color: colors.text.secondary, lineHeight: 1.5 }}>
            Invitation créée pour <strong style={{ color: colors.text.primary }}>{lien.email}</strong>, valable jusqu'au {formatDate(lien.expire_le)}. Envoyez-lui ce lien : il ne marche qu'avec cette adresse. Il n'est affiché qu'ici : pour en obtenir un autre, invitez de nouveau la même adresse.
          </p>
          <input readOnly value={lien.url} onFocus={e => e.target.select()} style={{ width: '100%', background: colors.background.raised, border: `1px solid ${colors.border.strong}`, borderRadius: '8px', padding: '10px 12px', color: colors.text.primary, fontSize: '12px', boxSizing: 'border-box', marginBottom: '8px' }} />
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button onClick={copier} style={btn}>Copier le lien</button>
            <a href={hrefMail} style={btnDiscret}>Envoyer par e-mail</a>
            <a href={hrefWhatsApp} target="_blank" rel="noopener noreferrer" style={btnDiscret}>Envoyer par WhatsApp</a>
          </div>
        </div>
      )}

      {etat === 'chargement' && <p style={{ color: colors.text.dim, fontSize: '14px' }}>Chargement...</p>}
      {etat === 'erreur' && (
        <button onClick={() => { setEtat('chargement'); setMessage(''); charger() }} style={btnDiscret}>Réessayer</button>
      )}

      {etat === 'ok' && vendeurs.length === 0 && invitations.length === 0 && (
        <div style={{ ...carte, fontSize: '14px', lineHeight: 1.6 }}>
          <p style={{ margin: '0 0 8px', fontWeight: 700 }}>Aucun vendeur pour l'instant</p>
          <p style={{ margin: '0 0 6px', color: colors.text.secondary }}>Invitez une personne de votre équipe : elle ouvrira la caisse sur son téléphone et scannera les cartes des adhérents.</p>
          <p style={{ margin: 0, color: colors.text.secondary }}>Un vendeur voit seulement la caisse et ses propres achats des dernières 24 heures. Il ne voit ni vos chiffres, ni vos clubs, ni votre compte. Vous pouvez aussi scanner vous-même depuis « Caisse » dans le menu.</p>
        </div>
      )}

      {vendeurs.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px' }}>
          {vendeurs.map(l => (
            <div key={l.ligne_id} style={{ ...carte, display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', justifyContent: 'space-between' }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: '14px', overflowWrap: 'anywhere' }}>{l.vendeur_nom || l.vendeur_email}</div>
                {l.vendeur_nom && <div style={{ color: colors.text.dim, fontSize: '12px', overflowWrap: 'anywhere' }}>{l.vendeur_email}</div>}
                <div style={{ color: colors.text.dim, fontSize: '12px' }}>Vendeur depuis le {formatDate(l.depuis)}</div>
              </div>
              <button onClick={() => retirer(l)} disabled={occupe} style={btnDanger}>Retirer</button>
            </div>
          ))}
        </div>
      )}

      {invitations.length > 0 && (
        <>
          <p style={{ fontSize: '12px', fontWeight: 700, color: colors.text.faint, textTransform: 'uppercase', letterSpacing: '1px', margin: '12px 0 8px' }}>Invitations en cours</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {invitations.map(l => (
              <div key={l.ligne_id} style={{ ...carte, display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', justifyContent: 'space-between' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '14px', overflowWrap: 'anywhere' }}>{l.vendeur_email}</div>
                  <div style={{ marginTop: '4px' }}>
                    {l.expiree
                      ? <Pastille texte={`Expirée le ${formatDate(l.expire_le)}`} couleur={colors.accent.amber} />
                      : <Pastille texte={`En attente jusqu'au ${formatDate(l.expire_le)}`} couleur={colors.accent.green} />}
                  </div>
                </div>
                <button onClick={() => annuler(l)} disabled={occupe} style={btnDanger}>Annuler</button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
